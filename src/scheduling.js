'use strict';
const config = require('./config');
const { overlaps, haversineKm, addMinutes } = require('./time');
const { eligibility } = require('./qualifications');
const ACTIVE_STATUSES = ['assigned', 'en_route', 'in_progress', 'completed'];
// Travel time between two client locations (suburb-level synthetic coords).
function travelMinutes(fromLocation, toLocation) {
  if (!fromLocation || !toLocation) return config.travelBufferMins;
  const km = haversineKm(fromLocation, toLocation);
  if (km < 0.5) return 0; // same household / same street block
  return Math.ceil((km / config.averageTravelSpeedKmh) * 60) + config.travelBufferMins;
}
function workerVisits(store, workerId, excludeVisitId) {
  return store.all('visits')
    .filter((v) => v.workerId === workerId && ACTIVE_STATUSES.includes(v.status) && v.id !== excludeVisitId)
    .sort((a, b) => new Date(a.scheduledStart) - new Date(b.scheduledStart));
}
// Full conflict check for assigning `worker` to `visit`: qualification/check
// currency, unavailability blocks, double-booking, and travel-time buffers
// against the visits immediately before and after.
function findConflicts(store, worker, visit) {
  const conflicts = [];
  const elig = eligibility(worker, visit.requiredQualification, visit.scheduledStart);
  for (const p of elig.problems) conflicts.push({ type: 'eligibility', message: p });
  for (const block of worker.unavailable || []) {
    if (overlaps(visit.scheduledStart, visit.scheduledEnd, block.start, block.end)) {
      conflicts.push({ type: 'unavailable', message: `Worker unavailable (${block.reason}) ${block.start} to ${block.end}` });
    }
  }
  const client = store.get('clients', visit.clientId);
  for (const other of workerVisits(store, worker.id, visit.id)) {
    if (overlaps(visit.scheduledStart, visit.scheduledEnd, other.scheduledStart, other.scheduledEnd)) {
      conflicts.push({ type: 'double_booking', message: `Overlaps visit ${other.id} (${other.scheduledStart}–${other.scheduledEnd})`, visitId: other.id });
      continue;
    }
    const otherClient = store.get('clients', other.clientId);
    if (new Date(other.scheduledEnd) <= new Date(visit.scheduledStart)) {
      const travel = travelMinutes(otherClient && otherClient.location, client && client.location);
      const earliestArrival = addMinutes(other.scheduledEnd, travel);
      if (earliestArrival > new Date(visit.scheduledStart)) {
        conflicts.push({ type: 'travel_time', message: `Needs ${travel} min travel after visit ${other.id}; earliest arrival ${earliestArrival.toISOString()} is after start ${visit.scheduledStart}`, visitId: other.id, travelMins: travel });
      }
    } else if (new Date(visit.scheduledEnd) <= new Date(other.scheduledStart)) {
      const travel = travelMinutes(client && client.location, otherClient && otherClient.location);
      const earliestArrival = addMinutes(visit.scheduledEnd, travel);
      if (earliestArrival > new Date(other.scheduledStart)) {
        conflicts.push({ type: 'travel_time', message: `Needs ${travel} min travel to visit ${other.id}; earliest arrival ${earliestArrival.toISOString()} is after its start ${other.scheduledStart}`, visitId: other.id, travelMins: travel });
      }
    }
  }
  return conflicts;
}
function weeklyHours(store, workerId, anyDateInWeek) {
  const { startOfUtcWeek, addMinutes: add } = require('./time');
  const weekStart = startOfUtcWeek(anyDateInWeek);
  const weekEnd = add(weekStart, 7 * 24 * 60);
  const mins = workerVisits(store, workerId)
    .filter((v) => new Date(v.scheduledStart) >= weekStart && new Date(v.scheduledStart) < weekEnd)
    .reduce((sum, v) => sum + (new Date(v.scheduledEnd) - new Date(v.scheduledStart)) / 60000, 0);
  return Math.round((mins / 60) * 100) / 100;
}
module.exports = { ACTIVE_STATUSES, travelMinutes, workerVisits, findConflicts, weeklyHours };
