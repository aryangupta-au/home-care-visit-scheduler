'use strict';
// Synthetic seed data only — invented people in Melbourne suburbs. No real
// client, worker or health information is used anywhere in this project.
const { createUser } = require('./auth');
const { createClient } = require('./clients');
const { createCarePlan } = require('./carePlans');
const { createWorker } = require('./workers');
const { createSchedule } = require('./recurrence');
const { generateVisitsFromSchedule, assignVisit } = require('./visits');
const FUTURE = '2027-12-31';
function seedDemo(store) {
  const coordinator = createUser(store, { name: 'Demo Coordinator', email: 'coordinator@example.org', password: 'demo-password-123', role: 'coordinator' });
  const actor = store.get('users', coordinator.id);
  const margaret = createClient(store, actor, {
    fullName: 'Margaret Example', suburb: 'Brunswick', postcode: '3056',
    location: { lat: -37.767, lng: 144.963 }, fundingType: 'home_care_package', packageLevel: 3,
    preferences: { language: 'Greek' },
    emergencyContact: { name: 'Family Example', relationship: 'daughter', phone: '0400 000 000' },
  });
  const bill = createClient(store, actor, {
    fullName: 'Bill Sample', suburb: 'Coburg', postcode: '3058',
    location: { lat: -37.743, lng: 144.965 }, fundingType: 'chsp', preferences: { language: 'English' },
  });
  const plan = createCarePlan(store, actor, {
    clientId: margaret.id, title: 'Stay independent at home', startDate: '2026-12-01',
    goals: ['Shower safely each morning', 'Keep the house tidy', 'Weekly social outing'],
    services: [
      { type: 'personal_care', frequencyPerWeek: 3, durationMins: 60 },
      { type: 'domestic_assistance', frequencyPerWeek: 1, durationMins: 90 },
    ],
    reviewDueDate: '2027-03-01',
  });
  createCarePlan(store, actor, {
    clientId: bill.id, title: 'Domestic support', startDate: '2026-12-01',
    goals: ['Clean, safe living space'], services: [{ type: 'domestic_assistance', frequencyPerWeek: 1, durationMins: 120 }],
  });
  const checks = [{ type: 'police_check', expiresAt: FUTURE }, { type: 'first_aid_cpr', expiresAt: FUTURE }];
  const sofia = createWorker(store, actor, {
    fullName: 'Sofia Worker', email: 'sofia@example.org', homeSuburb: 'Brunswick East',
    location: { lat: -37.762, lng: 144.977 }, languages: ['English', 'Greek'],
    qualifications: [{ code: 'cert3_individual_support', expiresAt: FUTURE }, { code: 'food_safety', expiresAt: FUTURE }],
    checks,
  });
  const nurse = createWorker(store, actor, {
    fullName: 'Priya Nurse', email: 'priya@example.org', homeSuburb: 'Preston',
    location: { lat: -37.74, lng: 145.0 }, languages: ['English', 'Hindi'],
    qualifications: [{ code: 'registered_nurse', expiresAt: FUTURE }, { code: 'cert3_individual_support', expiresAt: FUTURE }],
    checks,
  });
  createUser(store, { name: 'Sofia Worker', email: 'sofia.login@example.org', password: 'demo-password-123', role: 'worker', workerId: sofia.id });
  createUser(store, { name: 'Family Example', email: 'family@example.org', password: 'demo-password-123', role: 'family', clientId: margaret.id });
  const schedule = createSchedule(store, actor, {
    clientId: margaret.id, carePlanId: plan.id, serviceType: 'personal_care',
    weekdays: [1, 3, 5], startTime: '09:00', durationMins: 60, startDate: '2026-12-28',
    preferredWorkerId: sofia.id,
  });
  const { created } = generateVisitsFromSchedule(store, actor, schedule.id, '2026-12-28', '2027-01-10');
  for (const visit of created.slice(0, 3)) assignVisit(store, actor, visit.id, sofia.id);
  return { coordinator, clients: [margaret, bill], workers: [sofia, nurse], schedule, visits: created };
}
module.exports = { seedDemo };
