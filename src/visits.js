'use strict';
const config = require('./config');
const { requireFields, parseDate, cleanString } = require('./validation');
const { notFound, badRequest, conflict, unprocessable } = require('./errors');
const { recordAudit } = require('./audit');
const { getClient } = require('./clients');
const { getWorker } = require('./workers');
const { SERVICE_TYPES, SERVICE_QUALIFICATIONS } = require('./carePlans');
const { expandSchedule, getSchedule } = require('./recurrence');
const { findConflicts } = require('./scheduling');
const { addMinutes, diffMinutes } = require('./time');
const { notify } = require('./notifications');
// Visit state machine. Terminal states have no outgoing transitions.
const TRANSITIONS = {
  scheduled: ['assigned', 'cancelled'],
  assigned: ['en_route', 'in_progress', 'cancelled', 'missed', 'scheduled'],
  en_route: ['in_progress', 'cancelled', 'missed'],
  in_progress: ['completed'],
  completed: [], cancelled: [], missed: [], no_show: [],
};
function assertTransition(visit, next) {
  if (!(TRANSITIONS[visit.status] || []).includes(next)) {
    throw unprocessable(`Visit cannot move from ${visit.status} to ${next}`);
  }
}
function createVisit(store, actor, input) {
  requireFields(input, ['clientId', 'serviceType', 'scheduledStart', 'scheduledEnd']);
  getClient(store, input.clientId);
  if (!SERVICE_TYPES.includes(input.serviceType)) throw badRequest(`Unknown service type: ${input.serviceType}`);
  const start = parseDate(input.scheduledStart, 'scheduledStart');
  const end = parseDate(input.scheduledEnd, 'scheduledEnd');
  if (end <= start) throw badRequest('scheduledEnd must be after scheduledStart');
  const visit = store.insert('visits', {
    id: store.nextId('visit'), clientId: input.clientId, scheduleId: input.scheduleId || null,
    carePlanId: input.carePlanId || null, workerId: null, serviceType: input.serviceType,
    requiredQualification: input.requiredQualification || SERVICE_QUALIFICATIONS[input.serviceType],
    scheduledStart: start.toISOString(), scheduledEnd: end.toISOString(),
    status: 'scheduled', checkInAt: null, checkOutAt: null, lateCheckIn: false,
    notes: [], tasks: input.tasks || [], createdAt: store.now().toISOString(),
  });
  recordAudit(store, actor, 'visit.created', 'visit', visit.id, { clientId: visit.clientId });
  if (input.workerId) assignVisit(store, actor, visit.id, input.workerId);
  return visit;
}
function getVisit(store, id) {
  const visit = store.get('visits', id);
  if (!visit) throw notFound('Visit');
  return visit;
}
function listVisits(store, filter = {}) {
  return store.all('visits')
    .filter((v) => (!filter.clientId || v.clientId === filter.clientId) &&
      (!filter.workerId || v.workerId === filter.workerId) &&
      (!filter.status || v.status === filter.status) &&
      (!filter.from || new Date(v.scheduledStart) >= new Date(filter.from)) &&
      (!filter.to || new Date(v.scheduledStart) <= new Date(filter.to)))
    .sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
}
// Materialise recurring schedule occurrences into visits (idempotent).
function generateVisitsFromSchedule(store, actor, scheduleId, fromDate, toDate) {
  const schedule = getSchedule(store, scheduleId);
  const created = []; const skipped = [];
  for (const occ of expandSchedule(schedule, fromDate, toDate)) {
    const exists = store.all('visits').some((v) => v.scheduleId === schedule.id && v.scheduledStart === occ.scheduledStart);
    if (exists) { skipped.push(occ.scheduledStart); continue; }
    created.push(createVisit(store, actor, {
      clientId: schedule.clientId, scheduleId: schedule.id, carePlanId: schedule.carePlanId,
      serviceType: schedule.serviceType, requiredQualification: schedule.requiredQualification,
      scheduledStart: occ.scheduledStart, scheduledEnd: occ.scheduledEnd,
    }));
  }
  recordAudit(store, actor, 'schedule.expanded', 'schedule', schedule.id, { created: created.length, skipped: skipped.length });
  return { created, skipped };
}
function assignVisit(store, actor, visitId, workerId) {
  const visit = getVisit(store, visitId);
  const worker = getWorker(store, workerId);
  if (!['scheduled', 'assigned'].includes(visit.status)) {
    throw unprocessable(`Cannot assign a visit in status ${visit.status}`);
  }
  const conflicts = findConflicts(store, worker, visit);
  if (conflicts.length) {
    throw conflict('Worker cannot be assigned to this visit', { conflicts });
  }
  visit.workerId = workerId; visit.status = 'assigned';
  recordAudit(store, actor, 'visit.assigned', 'visit', visit.id, { workerId });
  notify(store, `worker:${workerId}`, 'visit_assigned', `New ${visit.serviceType} visit at ${visit.scheduledStart}`, { visitId: visit.id });
  return visit;
}
function unassignVisit(store, actor, visitId) {
  const visit = getVisit(store, visitId);
  assertTransition(visit, 'scheduled');
  visit.workerId = null; visit.status = 'scheduled';
  recordAudit(store, actor, 'visit.unassigned', 'visit', visit.id);
  return visit;
}
function markEnRoute(store, actor, visitId) {
  const visit = getVisit(store, visitId);
  assertTransition(visit, 'en_route');
  visit.status = 'en_route';
  recordAudit(store, actor, 'visit.en_route', 'visit', visit.id);
  notify(store, `client:${visit.clientId}`, 'worker_en_route', 'Your support worker is on the way', { visitId: visit.id });
  return visit;
}
function checkIn(store, actor, visitId, at) {
  const visit = getVisit(store, visitId);
  assertTransition(visit, 'in_progress');
  const when = at ? parseDate(at, 'at') : store.now();
  const earliest = addMinutes(visit.scheduledStart, -config.earlyCheckInMins);
  if (when < earliest) throw unprocessable(`Check-in opens ${config.earlyCheckInMins} minutes before the scheduled start`);
  visit.checkInAt = when.toISOString();
  visit.lateCheckIn = diffMinutes(when, visit.scheduledStart) > config.lateThresholdMins;
  visit.status = 'in_progress';
  recordAudit(store, actor, 'visit.checked_in', 'visit', visit.id, { late: visit.lateCheckIn });
  if (visit.lateCheckIn) notify(store, 'coordinators', 'late_check_in', `Late check-in for visit ${visit.id}`, { visitId: visit.id });
  return visit;
}
function checkOut(store, actor, visitId, input = {}) {
  const visit = getVisit(store, visitId);
  assertTransition(visit, 'completed');
  const when = input.at ? parseDate(input.at, 'at') : store.now();
  if (when <= new Date(visit.checkInAt)) throw unprocessable('Check-out must be after check-in');
  visit.checkOutAt = when.toISOString();
  visit.status = 'completed';
  if (input.note) addNote(store, actor, visitId, input.note);
  if (input.tasksCompleted) visit.tasksCompleted = input.tasksCompleted;
  recordAudit(store, actor, 'visit.checked_out', 'visit', visit.id, { actualMinutes: actualMinutes(visit) });
  return visit;
}
function cancelVisit(store, actor, visitId, reason) {
  const visit = getVisit(store, visitId);
  assertTransition(visit, 'cancelled');
  visit.status = 'cancelled'; visit.cancellationReason = cleanString(reason, 300);
  recordAudit(store, actor, 'visit.cancelled', 'visit', visit.id, { reason: visit.cancellationReason });
  if (visit.workerId) notify(store, `worker:${visit.workerId}`, 'visit_cancelled', `Visit ${visit.id} was cancelled`, { visitId: visit.id });
  return visit;
}
function addNote(store, actor, visitId, text) {
  const visit = getVisit(store, visitId);
  const note = { id: store.nextId('note'), at: store.now().toISOString(), authorId: actor ? actor.id : 'system', text: cleanString(text, 2000) };
  if (!note.text) throw badRequest('Note text is required');
  visit.notes.push(note);
  recordAudit(store, actor, 'visit.note_added', 'visit', visit.id);
  return note;
}
function actualMinutes(visit) {
  if (!visit.checkInAt || !visit.checkOutAt) return null;
  return diffMinutes(visit.checkOutAt, visit.checkInAt);
}
function scheduledMinutes(visit) { return diffMinutes(visit.scheduledEnd, visit.scheduledStart); }
module.exports = {
  TRANSITIONS, assertTransition, createVisit, getVisit, listVisits, generateVisitsFromSchedule,
  assignVisit, unassignVisit, markEnRoute, checkIn, checkOut, cancelVisit, addNote,
  actualMinutes, scheduledMinutes,
};
