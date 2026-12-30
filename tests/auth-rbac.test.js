'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld } = require('./helpers');
const auth = require('../src/auth');
const rbac = require('../src/rbac');

test('passwords are hashed, never stored in plain text', () => {
  const { store } = makeWorld();
  const user = store.all('users')[0];
  assert.notEqual(user.passwordHash, 'demo-password-123');
  assert.ok(!JSON.stringify(auth.publicUser(user)).includes('passwordHash'));
});
test('login succeeds with correct password and issues a token', () => {
  const { store } = makeWorld();
  const result = auth.login(store, 'coord@example.org', 'demo-password-123');
  assert.ok(result.token.length >= 32);
  assert.equal(auth.authenticate(store, result.token).role, 'coordinator');
});
test('login fails with wrong password', () => {
  const { store } = makeWorld();
  assert.throws(() => auth.login(store, 'coord@example.org', 'wrong-password'), /incorrect/);
});
test('duplicate email is rejected', () => {
  const { store } = makeWorld();
  assert.throws(() => auth.createUser(store, { name: 'X', email: 'coord@example.org', password: 'demo-password-123', role: 'worker' }), /already exists/);
});
test('short passwords are rejected', () => {
  const { store } = makeWorld();
  assert.throws(() => auth.createUser(store, { name: 'X', email: 'x@example.org', password: 'short', role: 'worker' }), /at least 10/);
});
test('expired sessions are rejected', () => {
  let now = new Date('2026-12-28T08:00:00.000Z');
  const { createStore } = require('../src/store');
  const store = createStore({ now: () => now });
  auth.createUser(store, { name: 'C', email: 'c@example.org', password: 'demo-password-123', role: 'coordinator' });
  const { token } = auth.login(store, 'c@example.org', 'demo-password-123');
  now = new Date(now.getTime() + 9 * 3600000);
  assert.throws(() => auth.authenticate(store, token), /expired/);
});
test('family users can only view their linked client', () => {
  const { store, client, farClient } = makeWorld();
  const fam = auth.createUser(store, { name: 'Fam', email: 'fam@example.org', password: 'demo-password-123', role: 'family', clientId: client.id });
  const user = store.get('users', fam.id);
  assert.equal(rbac.canViewClient(user, client.id), true);
  assert.equal(rbac.canViewClient(user, farClient.id), false);
  assert.throws(() => rbac.assertCanViewClient(user, farClient.id), /only view your own/);
});
test('workers only see their own visits', () => {
  const { store, worker, client } = makeWorld();
  const wu = auth.createUser(store, { name: 'S', email: 's@example.org', password: 'demo-password-123', role: 'worker', workerId: worker.id });
  const user = store.get('users', wu.id);
  assert.equal(rbac.canViewVisit(user, { workerId: worker.id, clientId: client.id }), true);
  assert.equal(rbac.canViewVisit(user, { workerId: 'worker_999', clientId: client.id }), false);
});
test('requireRole blocks non-coordinators', () => {
  assert.throws(() => rbac.requireRole({ role: 'family' }, ['coordinator']), /requires role/);
});
