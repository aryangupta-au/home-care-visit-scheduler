'use strict';
const { findConflicts, weeklyHours, travelMinutes } = require('./scheduling');
const { getVisit } = require('./visits');
// Rank workers for an unassigned visit. Hard conflicts exclude a worker;
// soft signals (continuity, preference, distance, workload) score the rest.
function suggestWorkers(store, visitId) {
  const visit = getVisit(store, visitId);
  const client = store.get('clients', visit.clientId);
  const schedule = visit.scheduleId ? store.get('schedules', visit.scheduleId) : null;
  const suggestions = [];
  for (const worker of store.all('workers')) {
    const conflicts = findConflicts(store, worker, visit);
    const continuity = store.all('visits').filter((v) => v.clientId === visit.clientId && v.workerId === worker.id && v.status === 'completed').length;
    const hours = weeklyHours(store, worker.id, visit.scheduledStart);
    const travel = travelMinutes(worker.location, client && client.location);
    let score = 100 - travel - Math.max(0, hours - 30);
    score += Math.min(continuity * 5, 25);
    if (schedule && schedule.preferredWorkerId === worker.id) score += 20;
    if (client && client.preferences && client.preferences.language && (worker.languages || []).includes(client.preferences.language)) score += 10;
    suggestions.push({
      workerId: worker.id, workerName: worker.fullName, eligible: conflicts.length === 0,
      conflicts, score: conflicts.length ? null : Math.round(score),
      continuityVisits: continuity, weeklyHours: hours, travelMinsFromHome: travel,
      overWeeklyLimit: hours + (new Date(visit.scheduledEnd) - new Date(visit.scheduledStart)) / 3600000 > worker.maxWeeklyHours,
    });
  }
  return suggestions.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
}
module.exports = { suggestWorkers };
