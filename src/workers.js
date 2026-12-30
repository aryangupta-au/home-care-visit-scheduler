'use strict';
const { requireFields, assertEmail, cleanString } = require('./validation');
const { notFound } = require('./errors');
const { recordAudit } = require('./audit');
function createWorker(store, actor, input) {
  requireFields(input, ['fullName', 'email']);
  assertEmail(input.email);
  const worker = store.insert('workers', {
    id: store.nextId('worker'), fullName: cleanString(input.fullName, 120),
    email: String(input.email).toLowerCase(), phone: cleanString(input.phone, 30),
    homeSuburb: cleanString(input.homeSuburb, 80), location: input.location || null,
    employmentType: input.employmentType || 'casual',
    maxWeeklyHours: input.maxWeeklyHours || 38,
    languages: input.languages || ['English'],
    qualifications: input.qualifications || [], // [{ code, expiresAt }]
    checks: input.checks || [],                 // [{ type, expiresAt }]
    unavailable: input.unavailable || [],       // [{ start, end, reason }]
    status: 'active', createdAt: store.now().toISOString(),
  });
  recordAudit(store, actor, 'worker.created', 'worker', worker.id);
  return worker;
}
function getWorker(store, id) {
  const worker = store.get('workers', id);
  if (!worker) throw notFound('Worker');
  return worker;
}
function listWorkers(store, filter = {}) {
  return store.all('workers').filter((w) => !filter.status || w.status === filter.status);
}
function addUnavailability(store, actor, workerId, block) {
  const worker = getWorker(store, workerId);
  requireFields(block, ['start', 'end']);
  worker.unavailable.push({ start: new Date(block.start).toISOString(), end: new Date(block.end).toISOString(), reason: block.reason || 'unavailable' });
  recordAudit(store, actor, 'worker.unavailability_added', 'worker', workerId);
  return worker;
}
module.exports = { createWorker, getWorker, listWorkers, addUnavailability };
