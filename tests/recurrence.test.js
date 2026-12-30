'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld } = require('./helpers');
const recurrence = require('../src/recurrence');
const visits = require('../src/visits');

function makeSchedule(store, actor, client, extra = {}) {
  return recurrence.createSchedule(store, actor, {
    clientId: client.id, serviceType: 'personal_care', weekdays: [1, 3, 5],
    startTime: '09:00', durationMins: 60, startDate: '2026-12-28', ...extra,
  });
}
test('schedule validation rejects bad weekdays and times', () => {
  const { store, actor, client } = makeWorld();
  assert.throws(() => makeSchedule(store, actor, client, { weekdays: [7] }), /weekdays/);
  assert.throws(() => makeSchedule(store, actor, client, { startTime: '9am' }), /HH:MM/);
  assert.throws(() => makeSchedule(store, actor, client, { durationMins: 0 }), /durationMins/);
});
test('Mon/Wed/Fri schedule expands to the right days', () => {
  const { store, actor, client } = makeWorld();
  const schedule = makeSchedule(store, actor, client);
  // 2026-12-28 is a Monday; two weeks => 6 occurrences.
  const occ = recurrence.expandSchedule(schedule, '2026-12-28', '2027-01-10');
  assert.equal(occ.length, 6);
  assert.equal(occ[0].scheduledStart, '2026-12-28T09:00:00.000Z');
  assert.equal(occ[0].scheduledEnd, '2026-12-28T10:00:00.000Z');
});
test('expansion respects schedule start and end dates', () => {
  const { store, actor, client } = makeWorld();
  const schedule = makeSchedule(store, actor, client, { startDate: '2026-12-30', endDate: '2027-01-01' });
  const occ = recurrence.expandSchedule(schedule, '2026-12-28', '2027-01-10');
  assert.deepEqual(occ.map((o) => o.scheduledStart.slice(0, 10)), ['2026-12-30', '2027-01-01']);
});
test('generating visits from a schedule is idempotent', () => {
  const { store, actor, client } = makeWorld();
  const schedule = makeSchedule(store, actor, client);
  const first = visits.generateVisitsFromSchedule(store, actor, schedule.id, '2026-12-28', '2027-01-03');
  const second = visits.generateVisitsFromSchedule(store, actor, schedule.id, '2026-12-28', '2027-01-03');
  assert.equal(first.created.length, 3);
  assert.equal(second.created.length, 0);
  assert.equal(second.skipped.length, 3);
});
test('generated visits inherit service and qualification', () => {
  const { store, actor, client } = makeWorld();
  const schedule = makeSchedule(store, actor, client, { serviceType: 'nursing' });
  const { created } = visits.generateVisitsFromSchedule(store, actor, schedule.id, '2026-12-28', '2026-12-28');
  assert.equal(created[0].requiredQualification, 'registered_nurse');
  assert.equal(created[0].status, 'scheduled');
});
