'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/store');
const { seedDemo } = require('../src/seed');
const { createApp } = require('../src/app');

async function withServer(fn) {
  const store = createStore({ now: () => new Date('2026-12-28T08:00:00.000Z') });
  const seeded = seedDemo(store);
  const server = createApp(store);
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base, seeded); } finally { server.close(); }
}
async function call(base, method, path, body, token) {
  const res = await fetch(`${base}${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}
test('health endpoint is public', async () => {
  await withServer(async (base) => {
    const { status, json } = await call(base, 'GET', '/health');
    assert.equal(status, 200); assert.equal(json.status, 'ok');
  });
});
test('protected endpoints require authentication', async () => {
  await withServer(async (base) => {
    const { status } = await call(base, 'GET', '/clients');
    assert.equal(status, 401);
  });
});
test('coordinator can log in and list clients with pagination', async () => {
  await withServer(async (base) => {
    const login = await call(base, 'POST', '/auth/login', { email: 'coordinator@example.org', password: 'demo-password-123' });
    assert.equal(login.status, 201);
    const clients = await call(base, 'GET', '/clients?page=1&pageSize=1', null, login.json.token);
    assert.equal(clients.json.total, 2);
    assert.equal(clients.json.data.length, 1);
    assert.equal(clients.json.totalPages, 2);
  });
});
test('family login can read own portal but not coordinator lists', async () => {
  await withServer(async (base, seeded) => {
    const login = await call(base, 'POST', '/auth/login', { email: 'family@example.org', password: 'demo-password-123' });
    const portal = await call(base, 'GET', `/portal/${seeded.clients[0].id}`, null, login.json.token);
    assert.equal(portal.status, 200);
    assert.ok(portal.json.upcomingVisits.length > 0);
    const forbidden = await call(base, 'GET', '/clients', null, login.json.token);
    assert.equal(forbidden.status, 403);
    const otherPortal = await call(base, 'GET', `/portal/${seeded.clients[1].id}`, null, login.json.token);
    assert.equal(otherPortal.status, 403);
  });
});
test('full visit flow over HTTP: create, assign, check in and out', async () => {
  await withServer(async (base, seeded) => {
    const login = await call(base, 'POST', '/auth/login', { email: 'coordinator@example.org', password: 'demo-password-123' });
    const token = login.json.token;
    const created = await call(base, 'POST', '/visits', {
      clientId: seeded.clients[1].id, serviceType: 'domestic_assistance',
      scheduledStart: '2026-12-29T09:00:00.000Z', scheduledEnd: '2026-12-29T10:00:00.000Z',
    }, token);
    assert.equal(created.status, 201);
    const suggestions = await call(base, 'GET', `/visits/${created.json.id}/suggested-workers`, null, token);
    assert.equal(suggestions.status, 200);
    const assigned = await call(base, 'POST', `/visits/${created.json.id}/assign`, { workerId: seeded.workers[0].id }, token);
    assert.equal(assigned.json.status, 'assigned');
    const checkedIn = await call(base, 'POST', `/visits/${created.json.id}/check-in`, { at: '2026-12-29T09:01:00.000Z' }, token);
    assert.equal(checkedIn.json.status, 'in_progress');
    const checkedOut = await call(base, 'POST', `/visits/${created.json.id}/check-out`, { at: '2026-12-29T10:02:00.000Z', note: 'Done.' }, token);
    assert.equal(checkedOut.json.status, 'completed');
    const summary = await call(base, 'GET', '/invoices/summary', null, token);
    assert.ok(summary.json.grandTotalCents > 0);
  });
});
test('conflicting assignment returns 409 with conflict details', async () => {
  await withServer(async (base, seeded) => {
    const login = await call(base, 'POST', '/auth/login', { email: 'coordinator@example.org', password: 'demo-password-123' });
    const token = login.json.token;
    // Seeded visits already occupy Sofia Mon 2026-12-28 09:00-10:00.
    const created = await call(base, 'POST', '/visits', {
      clientId: seeded.clients[0].id, serviceType: 'personal_care',
      scheduledStart: '2026-12-28T09:30:00.000Z', scheduledEnd: '2026-12-28T10:30:00.000Z',
    }, token);
    const result = await call(base, 'POST', `/visits/${created.json.id}/assign`, { workerId: seeded.workers[0].id }, token);
    assert.equal(result.status, 409);
    assert.equal(result.json.error.details.conflicts[0].type, 'double_booking');
  });
});
test('unknown routes return 404 JSON errors', async () => {
  await withServer(async (base) => {
    const login = await call(base, 'POST', '/auth/login', { email: 'coordinator@example.org', password: 'demo-password-123' });
    const { status, json } = await call(base, 'GET', '/nope', null, login.json.token);
    assert.equal(status, 404); assert.equal(json.error.code, 'NOT_FOUND');
  });
});
test('seed data is synthetic and complete', () => {
  const store = createStore();
  const seeded = seedDemo(store);
  assert.equal(seeded.clients.length, 2);
  assert.ok(seeded.visits.length >= 6);
  assert.ok(seeded.visits.slice(0, 3).every((v) => v.status === 'assigned'));
});
