'use strict';
const { createStore } = require('../src/store');
const { createUser } = require('../src/auth');
const { createClient } = require('../src/clients');
const { createWorker } = require('../src/workers');
const FUTURE = '2027-12-31';
// Fixed clock: Monday 2026-12-28 08:00 UTC, so time-based rules are stable.
function makeWorld(nowIso = '2026-12-28T08:00:00.000Z') {
  const store = createStore({ now: () => new Date(nowIso) });
  const coordUser = createUser(store, { name: 'Coordinator', email: 'coord@example.org', password: 'demo-password-123', role: 'coordinator' });
  const actor = store.get('users', coordUser.id);
  const client = createClient(store, actor, {
    fullName: 'Margaret Example', suburb: 'Brunswick', postcode: '3056',
    location: { lat: -37.767, lng: 144.963 }, preferences: { language: 'Greek' },
  });
  const farClient = createClient(store, actor, {
    fullName: 'Far Example', suburb: 'Frankston', postcode: '3199',
    location: { lat: -38.143, lng: 145.122 },
  });
  const checks = [{ type: 'police_check', expiresAt: FUTURE }, { type: 'first_aid_cpr', expiresAt: FUTURE }];
  const worker = createWorker(store, actor, {
    fullName: 'Sofia Worker', email: 'sofia@example.org', homeSuburb: 'Brunswick East',
    location: { lat: -37.762, lng: 144.977 }, languages: ['English', 'Greek'],
    qualifications: [{ code: 'cert3_individual_support', expiresAt: FUTURE }], checks,
  });
  return { store, actor, client, farClient, worker, checks, FUTURE };
}
module.exports = { makeWorld, FUTURE };
