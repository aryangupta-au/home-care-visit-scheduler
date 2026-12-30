'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld, FUTURE } = require('./helpers');
const visits = require('../src/visits');
const scheduling = require('../src/scheduling');
const workers = require('../src/workers');

function visitAt(store, actor, client, start, end, extra = {}) {
  return visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: start, scheduledEnd: end, ...extra,
  });
}
test('travel time is zero for the same household and grows with distance', () => {
  const brunswick = { lat: -37.767, lng: 144.963 };
  const frankston = { lat: -38.143, lng: 145.122 };
  assert.equal(scheduling.travelMinutes(brunswick, brunswick), 0);
  assert.ok(scheduling.travelMinutes(brunswick, frankston) > 60);
});
test('double-booking the same worker is blocked', () => {
  const { store, actor, client, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  const b = visitAt(store, actor, client, '2026-12-28T09:30:00.000Z', '2026-12-28T10:30:00.000Z');
  assert.throws(() => visits.assignVisit(store, actor, b.id, worker.id), (err) => {
    assert.equal(err.status, 409);
    assert.equal(err.details.conflicts[0].type, 'double_booking');
    return true;
  });
});
test('insufficient travel time between distant clients is blocked', () => {
  const { store, actor, client, farClient, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  // Frankston is ~45 km away: 30 minutes is not enough travel time.
  const b = visitAt(store, actor, farClient, '2026-12-28T10:30:00.000Z', '2026-12-28T11:30:00.000Z');
  assert.throws(() => visits.assignVisit(store, actor, b.id, worker.id), (err) => {
    assert.ok(err.details.conflicts.some((c) => c.type === 'travel_time'));
    return true;
  });
});
test('enough travel time between distant clients is allowed', () => {
  const { store, actor, client, farClient, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  const b = visitAt(store, actor, farClient, '2026-12-28T12:00:00.000Z', '2026-12-28T13:00:00.000Z');
  assert.equal(visits.assignVisit(store, actor, b.id, worker.id).status, 'assigned');
});
test('expired qualification blocks assignment', () => {
  const { store, actor, client, worker } = makeWorld();
  worker.qualifications[0].expiresAt = '2026-12-01';
  const v = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  assert.throws(() => visits.assignVisit(store, actor, v.id, worker.id), /cannot be assigned/);
});
test('expired police check blocks assignment', () => {
  const { store, actor, client, worker } = makeWorld();
  worker.checks[0].expiresAt = '2026-12-01';
  const v = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  assert.throws(() => visits.assignVisit(store, actor, v.id, worker.id), (err) =>
    err.details.conflicts.some((c) => /police_check/.test(c.message)));
});
test('nursing visit cannot go to a worker without nursing qualification', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'nursing',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  assert.throws(() => visits.assignVisit(store, actor, v.id, worker.id), /cannot be assigned/);
});
test('unavailability blocks assignment', () => {
  const { store, actor, client, worker } = makeWorld();
  workers.addUnavailability(store, actor, worker.id, { start: '2026-12-28T00:00:00.000Z', end: '2026-12-29T00:00:00.000Z', reason: 'annual leave' });
  const v = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  assert.throws(() => visits.assignVisit(store, actor, v.id, worker.id), (err) =>
    err.details.conflicts.some((c) => c.type === 'unavailable'));
});
test('back-to-back visits for the same client are allowed', () => {
  const { store, actor, client, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  const b = visitAt(store, actor, client, '2026-12-28T10:00:00.000Z', '2026-12-28T11:00:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  assert.equal(visits.assignVisit(store, actor, b.id, worker.id).status, 'assigned');
});
test('weekly hours sum assigned visits in the week', () => {
  const { store, actor, client, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T11:00:00.000Z');
  const b = visitAt(store, actor, client, '2026-12-30T09:00:00.000Z', '2026-12-30T10:30:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  visits.assignVisit(store, actor, b.id, worker.id);
  assert.equal(scheduling.weeklyHours(store, worker.id, '2026-12-28T09:00:00.000Z'), 3.5);
});
test('cancelled visits free the worker for reassignment', () => {
  const { store, actor, client, worker } = makeWorld();
  const a = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  visits.assignVisit(store, actor, a.id, worker.id);
  visits.cancelVisit(store, actor, a.id, 'Client in hospital (synthetic)');
  const b = visitAt(store, actor, client, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  assert.equal(visits.assignVisit(store, actor, b.id, worker.id).status, 'assigned');
  assert.equal(FUTURE, '2027-12-31');
});
