'use strict';
const { requireFields, assertTimeOfDay, parseDate } = require('./validation');
const { badRequest, notFound } = require('./errors');
const { recordAudit } = require('./audit');
const { getClient } = require('./clients');
const { SERVICE_TYPES, SERVICE_QUALIFICATIONS } = require('./carePlans');
const { addMinutes } = require('./time');
// A recurring schedule: e.g. personal care every Mon/Wed/Fri at 09:00 for 60
// minutes between two dates. Expansion turns it into concrete visits.
function createSchedule(store, actor, input) {
  requireFields(input, ['clientId', 'serviceType', 'weekdays', 'startTime', 'durationMins', 'startDate']);
  getClient(store, input.clientId);
  if (!SERVICE_TYPES.includes(input.serviceType)) throw badRequest(`Unknown service type: ${input.serviceType}`);
  assertTimeOfDay(input.startTime);
  if (!Array.isArray(input.weekdays) || !input.weekdays.length || input.weekdays.some((d) => d < 0 || d > 6)) {
    throw badRequest('weekdays must be a non-empty array of 0 (Sunday) to 6 (Saturday)');
  }
  if (!(input.durationMins > 0) || input.durationMins > 12 * 60) throw badRequest('durationMins must be between 1 and 720');
  const schedule = store.insert('schedules', {
    id: store.nextId('schedule'), clientId: input.clientId, carePlanId: input.carePlanId || null,
    serviceType: input.serviceType,
    requiredQualification: input.requiredQualification || SERVICE_QUALIFICATIONS[input.serviceType],
    weekdays: [...new Set(input.weekdays)].sort(), startTime: input.startTime,
    durationMins: input.durationMins,
    startDate: parseDate(input.startDate, 'startDate').toISOString().slice(0, 10),
    endDate: input.endDate ? parseDate(input.endDate, 'endDate').toISOString().slice(0, 10) : null,
    preferredWorkerId: input.preferredWorkerId || null, status: 'active',
    createdAt: store.now().toISOString(),
  });
  recordAudit(store, actor, 'schedule.created', 'schedule', schedule.id, { clientId: schedule.clientId });
  return schedule;
}
function getSchedule(store, id) {
  const s = store.get('schedules', id);
  if (!s) throw notFound('Schedule');
  return s;
}
// Pure expansion: returns [{ scheduledStart, scheduledEnd }] for a window.
// Existing visits for the same schedule/start are skipped by the caller.
function expandSchedule(schedule, fromDate, toDate) {
  const from = new Date(`${fromDate}T00:00:00.000Z`);
  const to = new Date(`${toDate}T23:59:59.999Z`);
  const [hh, mm] = schedule.startTime.split(':').map(Number);
  const occurrences = [];
  for (let d = new Date(from); d <= to; d = addMinutes(d, 24 * 60)) {
    const dateStr = d.toISOString().slice(0, 10);
    if (dateStr < schedule.startDate) continue;
    if (schedule.endDate && dateStr > schedule.endDate) continue;
    if (!schedule.weekdays.includes(d.getUTCDay())) continue;
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh, mm));
    occurrences.push({ scheduledStart: start.toISOString(), scheduledEnd: addMinutes(start, schedule.durationMins).toISOString() });
  }
  return occurrences;
}
module.exports = { createSchedule, getSchedule, expandSchedule };
