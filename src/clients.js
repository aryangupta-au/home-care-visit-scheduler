'use strict';
const { requireFields, assertPostcode, assertEnum, cleanString } = require('./validation');
const { notFound } = require('./errors');
const { recordAudit } = require('./audit');
const FUNDING_TYPES = ['home_care_package', 'chsp', 'private', 'ndis'];
function createClient(store, actor, input) {
  requireFields(input, ['fullName', 'suburb', 'postcode']);
  assertPostcode(input.postcode);
  const fundingType = input.fundingType || 'home_care_package';
  assertEnum(fundingType, FUNDING_TYPES, 'fundingType');
  const client = store.insert('clients', {
    id: store.nextId('client'), fullName: cleanString(input.fullName, 120),
    suburb: cleanString(input.suburb, 80), postcode: String(input.postcode),
    location: input.location || null, // synthetic suburb-level coordinates only
    phone: cleanString(input.phone, 30), fundingType,
    packageLevel: input.packageLevel || null,
    emergencyContact: input.emergencyContact || null,
    preferences: input.preferences || {}, // e.g. { language, workerGenderPreference }
    status: 'active', createdAt: store.now().toISOString(),
  });
  recordAudit(store, actor, 'client.created', 'client', client.id);
  return client;
}
function getClient(store, id) {
  const client = store.get('clients', id);
  if (!client) throw notFound('Client');
  return client;
}
function listClients(store, filter = {}) {
  return store.all('clients').filter((c) =>
    (!filter.status || c.status === filter.status) &&
    (!filter.suburb || c.suburb.toLowerCase() === String(filter.suburb).toLowerCase()) &&
    (!filter.fundingType || c.fundingType === filter.fundingType));
}
function updateClient(store, actor, id, patch) {
  const client = getClient(store, id);
  const allowed = ['phone', 'suburb', 'postcode', 'emergencyContact', 'preferences', 'status', 'packageLevel'];
  for (const key of allowed) if (patch[key] !== undefined) client[key] = patch[key];
  if (patch.postcode !== undefined) assertPostcode(patch.postcode);
  recordAudit(store, actor, 'client.updated', 'client', id, { fields: Object.keys(patch) });
  return client;
}
module.exports = { FUNDING_TYPES, createClient, getClient, listClients, updateClient };
