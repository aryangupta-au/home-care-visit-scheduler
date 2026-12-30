'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld } = require('./helpers');
const visits = require('../src/visits');

function assignedVisit(store, actor, client, worker) {
  const v = visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  return visits.assignVisit(store, actor, v.id, worker.id);
}
test('visit creation rejects end before start', () => {
  const { store, actor, client } = makeWorld();
  assert.throws(() => visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T10:00:00.000Z', scheduledEnd: '2026-12-28T09:00:00.000Z',
  }), /after scheduledStart/);
});
test('happy path: assigned -> en route -> check-in -> check-out', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  visits.markEnRoute(store, actor, v.id);
  visits.checkIn(store, actor, v.id, '2026-12-28T09:02:00.000Z');
  const done = visits.checkOut(store, actor, v.id, { at: '2026-12-28T10:05:00.000Z', note: 'Shower and breakfast done.' });
  assert.equal(done.status, 'completed');
  assert.equal(visits.actualMinutes(done), 63);
  assert.equal(done.notes.length, 1);
  assert.equal(done.lateCheckIn, false);
});
test('late check-in is flagged and notifies coordinators', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  const checked = visits.checkIn(store, actor, v.id, '2026-12-28T09:25:00.000Z');
  assert.equal(checked.lateCheckIn, true);
  assert.ok(store.notifications.some((n) => n.type === 'late_check_in'));
});
test('check-in too early is rejected', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  assert.throws(() => visits.checkIn(store, actor, v.id, '2026-12-28T07:00:00.000Z'), /Check-in opens/);
});
test('state machine rejects illegal transitions', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  assert.throws(() => visits.checkOut(store, actor, v.id, {}), /cannot move from assigned to completed/);
  visits.checkIn(store, actor, v.id, '2026-12-28T09:00:00.000Z');
  visits.checkOut(store, actor, v.id, { at: '2026-12-28T10:00:00.000Z' });
  assert.throws(() => visits.cancelVisit(store, actor, v.id, 'too late'), /cannot move from completed/);
});
test('check-out must be after check-in', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  visits.checkIn(store, actor, v.id, '2026-12-28T09:30:00.000Z');
  assert.throws(() => visits.checkOut(store, actor, v.id, { at: '2026-12-28T09:15:00.000Z' }), /after check-in/);
});
test('unassign returns a visit to scheduled', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  const result = visits.unassignVisit(store, actor, v.id);
  assert.equal(result.status, 'scheduled'); assert.equal(result.workerId, null);
});
test('notes require text and are timestamped', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = assignedVisit(store, actor, client, worker);
  assert.throws(() => visits.addNote(store, actor, v.id, '   '), /Note text/);
  const note = visits.addNote(store, actor, v.id, 'Client in good spirits.');
  assert.ok(note.at);
});
test('visit listing filters by worker and status', () => {
  const { store, actor, client, worker } = makeWorld();
  assignedVisit(store, actor, client, worker);
  visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'domestic_assistance',
    scheduledStart: '2026-12-29T09:00:00.000Z', scheduledEnd: '2026-12-29T10:00:00.000Z',
  });
  assert.equal(visits.listVisits(store, { workerId: worker.id }).length, 1);
  assert.equal(visits.listVisits(store, { status: 'scheduled' }).length, 1);
});
