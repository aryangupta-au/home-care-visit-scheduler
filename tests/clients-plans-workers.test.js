'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld } = require('./helpers');
const clients = require('../src/clients');
const carePlans = require('../src/carePlans');
const workers = require('../src/workers');
const quals = require('../src/qualifications');

test('client creation validates postcode', () => {
  const { store, actor } = makeWorld();
  assert.throws(() => clients.createClient(store, actor, { fullName: 'X', suburb: 'Brunswick', postcode: '305' }), /four digits/);
});
test('client creation validates funding type', () => {
  const { store, actor } = makeWorld();
  assert.throws(() => clients.createClient(store, actor, { fullName: 'X', suburb: 'Brunswick', postcode: '3056', fundingType: 'lottery' }), /fundingType/);
});
test('clients can be filtered by suburb', () => {
  const { store } = makeWorld();
  assert.equal(clients.listClients(store, { suburb: 'brunswick' }).length, 1);
});
test('care plan derives required qualification from service type', () => {
  const { store, actor, client } = makeWorld();
  const plan = carePlans.createCarePlan(store, actor, {
    clientId: client.id, title: 'Plan', startDate: '2026-12-01',
    services: [{ type: 'nursing', frequencyPerWeek: 2, durationMins: 45 }],
  });
  assert.equal(plan.services[0].requiredQualification, 'registered_nurse');
});
test('care plan rejects unknown service and reversed dates', () => {
  const { store, actor, client } = makeWorld();
  assert.throws(() => carePlans.createCarePlan(store, actor, { clientId: client.id, title: 'P', startDate: '2026-12-01', services: [{ type: 'gardening_magic' }] }), /Unknown service/);
  assert.throws(() => carePlans.createCarePlan(store, actor, { clientId: client.id, title: 'P', startDate: '2026-12-10', endDate: '2026-12-01' }), /before startDate/);
});
test('plans due for review surface within the window', () => {
  const { store, actor, client } = makeWorld();
  carePlans.createCarePlan(store, actor, { clientId: client.id, title: 'Soon', startDate: '2026-12-01', reviewDueDate: '2027-01-10' });
  carePlans.createCarePlan(store, actor, { clientId: client.id, title: 'Later', startDate: '2026-12-01', reviewDueDate: '2027-06-01' });
  const due = carePlans.plansDueForReview(store, 30);
  assert.equal(due.length, 1); assert.equal(due[0].title, 'Soon');
});
test('worker creation validates email', () => {
  const { store, actor } = makeWorld();
  assert.throws(() => workers.createWorker(store, actor, { fullName: 'X', email: 'not-an-email' }), /valid email/);
});
test('expired qualification makes a worker ineligible', () => {
  const { worker } = makeWorld();
  worker.qualifications[0].expiresAt = '2026-12-01';
  const result = quals.eligibility(worker, 'cert3_individual_support', '2026-12-28T09:00:00.000Z');
  assert.equal(result.eligible, false);
  assert.match(result.problems[0], /expired/);
});
test('missing mandatory check makes a worker ineligible', () => {
  const { worker } = makeWorld();
  worker.checks = worker.checks.filter((c) => c.type !== 'police_check');
  const result = quals.eligibility(worker, 'cert3_individual_support', '2026-12-28T09:00:00.000Z');
  assert.equal(result.eligible, false);
  assert.match(result.problems.join(' '), /police_check/);
});
test('expiring credentials are listed with expired flags', () => {
  const { store, worker } = makeWorld();
  worker.checks[0].expiresAt = '2027-01-15';
  worker.qualifications[0].expiresAt = '2026-12-01';
  const list = quals.expiringSoon(store, 45);
  assert.equal(list.length, 2);
  assert.equal(list[0].expired, true);
});
