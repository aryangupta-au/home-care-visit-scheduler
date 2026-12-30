'use strict';
const { requireFields, parseDate } = require('./validation');
const { notFound, badRequest } = require('./errors');
const { recordAudit } = require('./audit');
const { getClient } = require('./clients');
const SERVICE_TYPES = ['personal_care', 'domestic_assistance', 'nursing', 'allied_health',
  'social_support', 'meal_preparation', 'transport', 'respite'];
// Which qualification a service demands from the assigned worker.
const SERVICE_QUALIFICATIONS = {
  personal_care: 'cert3_individual_support', domestic_assistance: 'cert3_individual_support',
  nursing: 'registered_nurse', allied_health: 'allied_health_practitioner',
  social_support: 'cert3_individual_support', meal_preparation: 'food_safety',
  transport: 'full_drivers_licence', respite: 'cert3_individual_support',
};
function createCarePlan(store, actor, input) {
  requireFields(input, ['clientId', 'title', 'startDate']);
  getClient(store, input.clientId);
  const start = parseDate(input.startDate, 'startDate');
  const end = input.endDate ? parseDate(input.endDate, 'endDate') : null;
  if (end && end < start) throw badRequest('endDate cannot be before startDate');
  const services = (input.services || []).map((s) => {
    if (!SERVICE_TYPES.includes(s.type)) throw badRequest(`Unknown service type: ${s.type}`);
    return {
      type: s.type, frequencyPerWeek: s.frequencyPerWeek || 1,
      durationMins: s.durationMins || 60,
      requiredQualification: s.requiredQualification || SERVICE_QUALIFICATIONS[s.type],
    };
  });
  const plan = store.insert('carePlans', {
    id: store.nextId('plan'), clientId: input.clientId, title: input.title,
    goals: input.goals || [], services, status: 'active',
    startDate: start.toISOString().slice(0, 10),
    endDate: end ? end.toISOString().slice(0, 10) : null,
    reviewDueDate: input.reviewDueDate || null,
    createdAt: store.now().toISOString(),
  });
  recordAudit(store, actor, 'care_plan.created', 'care_plan', plan.id, { clientId: plan.clientId });
  return plan;
}
function getCarePlan(store, id) {
  const plan = store.get('carePlans', id);
  if (!plan) throw notFound('Care plan');
  return plan;
}
function listCarePlans(store, filter = {}) {
  return store.all('carePlans').filter((p) =>
    (!filter.clientId || p.clientId === filter.clientId) && (!filter.status || p.status === filter.status));
}
function plansDueForReview(store, withinDays = 30) {
  const horizon = new Date(store.now().getTime() + withinDays * 86400000);
  return store.all('carePlans').filter((p) => p.status === 'active' && p.reviewDueDate && new Date(p.reviewDueDate) <= horizon);
}
module.exports = { SERVICE_TYPES, SERVICE_QUALIFICATIONS, createCarePlan, getCarePlan, listCarePlans, plansDueForReview };
