'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld, FUTURE } = require('./helpers');
const visits = require('../src/visits');
const alerts = require('../src/alerts');
const { suggestWorkers } = require('../src/matching');
const workers = require('../src/workers');

function assigned(store, actor, client, worker, start = '2026-12-28T09:00:00.000Z', end = '2026-12-28T10:00:00.000Z') {
  const v = visits.createVisit(store, actor, { clientId: client.id, serviceType: 'personal_care', scheduledStart: start, scheduledEnd: end });
  return visits.assignVisit(store, actor, v.id, worker.id);
}
test('late alert fires after threshold with no check-in (fixed clock)', () => {
  const { store, actor, client, worker } = makeWorld();
  assigned(store, actor, client, worker);
  const list = alerts.visitAlerts(store, new Date('2026-12-28T09:20:00.000Z'));
  assert.equal(list.length, 1); assert.equal(list[0].type, 'late_visit');
});
test('no alert before the late threshold', () => {
  const { store, actor, client, worker } = makeWorld();
  assigned(store, actor, client, worker);
  assert.equal(alerts.visitAlerts(store, new Date('2026-12-28T09:10:00.000Z')).length, 0);
});
test('missed alert fires after end plus grace, sweep marks missed', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assigned(store, actor, client, worker);
  const now = new Date('2026-12-28T10:45:00.000Z');
  assert.equal(alerts.visitAlerts(store, now)[0].type, 'missed_visit');
  const changed = alerts.markMissedVisits(store, now);
  assert.equal(changed.length, 1);
  assert.equal(visits.getVisit(store, v.id).status, 'missed');
});
test('checked-in visits do not raise late or missed alerts', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assigned(store, actor, client, worker);
  visits.checkIn(store, actor, v.id, '2026-12-28T09:05:00.000Z');
  const list = alerts.visitAlerts(store, new Date('2026-12-28T10:20:00.000Z'));
  assert.equal(list.filter((a) => a.type !== 'overdue_checkout').length, 0);
});
test('unassigned visit starting within 24 hours alerts', () => {
  const { store, actor, client } = makeWorld();
  visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T14:00:00.000Z', scheduledEnd: '2026-12-28T15:00:00.000Z',
  });
  const list = alerts.visitAlerts(store, new Date('2026-12-28T08:00:00.000Z'));
  assert.equal(list[0].type, 'unassigned_visit');
});
test('matching ranks preferred, language-matching, nearby worker first', () => {
  const { store, actor, client, worker, checks } = makeWorld();
  const other = workers.createWorker(store, actor, {
    fullName: 'Distant Worker', email: 'distant@example.org', homeSuburb: 'Frankston',
    location: { lat: -38.143, lng: 145.122 }, languages: ['English'],
    qualifications: [{ code: 'cert3_individual_support', expiresAt: FUTURE }], checks,
  });
  const v = visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  const suggestions = suggestWorkers(store, v.id);
  assert.equal(suggestions[0].workerId, worker.id);
  assert.ok(suggestions[0].score > suggestions.find((s) => s.workerId === other.id).score);
});
test('matching excludes ineligible workers with reasons', () => {
  const { store, actor, client, worker } = makeWorld();
  worker.qualifications[0].expiresAt = '2026-12-01';
  const v = visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  const suggestion = suggestWorkers(store, v.id).find((s) => s.workerId === worker.id);
  assert.equal(suggestion.eligible, false);
  assert.equal(suggestion.score, null);
  assert.ok(suggestion.conflicts.length > 0);
});
