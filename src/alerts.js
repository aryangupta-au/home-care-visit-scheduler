'use strict';
const config = require('./config');
const { addMinutes, diffMinutes } = require('./time');
const { expiringSoon } = require('./qualifications');
// Operational alerts computed against an explicit clock, so tests use fixed
// times instead of depending on when they run.
function visitAlerts(store, now = store.now()) {
  const alerts = [];
  for (const visit of store.all('visits')) {
    if (['assigned', 'en_route'].includes(visit.status) && !visit.checkInAt) {
      const lateBy = diffMinutes(now, visit.scheduledStart);
      const missedAt = addMinutes(visit.scheduledEnd, config.missedGraceMins);
      if (now > missedAt) {
        alerts.push({ type: 'missed_visit', severity: 'critical', visitId: visit.id, clientId: visit.clientId, workerId: visit.workerId, message: `No check-in ${diffMinutes(now, visit.scheduledEnd)} minutes after scheduled end` });
      } else if (lateBy > config.lateThresholdMins) {
        alerts.push({ type: 'late_visit', severity: 'warning', visitId: visit.id, clientId: visit.clientId, workerId: visit.workerId, message: `Worker is ${lateBy} minutes past scheduled start with no check-in` });
      }
    }
    if (visit.status === 'scheduled' && new Date(visit.scheduledStart) <= addMinutes(now, 24 * 60) && new Date(visit.scheduledStart) >= now) {
      alerts.push({ type: 'unassigned_visit', severity: 'warning', visitId: visit.id, clientId: visit.clientId, workerId: null, message: 'Visit starts within 24 hours and has no worker assigned' });
    }
    if (visit.status === 'in_progress' && diffMinutes(now, visit.scheduledEnd) > 60) {
      alerts.push({ type: 'overdue_checkout', severity: 'warning', visitId: visit.id, clientId: visit.clientId, workerId: visit.workerId, message: 'Visit still in progress more than 60 minutes past scheduled end' });
    }
  }
  return alerts;
}
// Sweep: mark visits that are definitively missed so rosters and invoicing
// stop treating them as upcoming. Returns the visits changed.
function markMissedVisits(store, now = store.now()) {
  const changed = [];
  for (const visit of store.all('visits')) {
    if (['assigned', 'en_route'].includes(visit.status) && !visit.checkInAt &&
        now > addMinutes(visit.scheduledEnd, config.missedGraceMins)) {
      visit.status = 'missed'; changed.push(visit);
    }
  }
  return changed;
}
function allAlerts(store, now = store.now()) {
  const credentialAlerts = expiringSoon(store).map((e) => ({
    type: e.expired ? 'credential_expired' : 'credential_expiring',
    severity: e.expired ? 'critical' : 'warning',
    workerId: e.workerId, message: `${e.workerName}: ${e.kind} ${e.code} ${e.expired ? 'expired' : 'expires'} ${e.expiresAt}`,
  }));
  return [...visitAlerts(store, now), ...credentialAlerts];
}
module.exports = { visitAlerts, markMissedVisits, allAlerts };
