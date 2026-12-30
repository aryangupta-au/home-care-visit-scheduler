'use strict';
const { badRequest } = require('./errors');
function requireFields(obj, fields) {
  const missing = fields.filter((f) => obj[f] === undefined || obj[f] === null || obj[f] === '');
  if (missing.length) throw badRequest(`Missing required field(s): ${missing.join(', ')}`, { missing });
}
function isEmail(v) { return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function assertEmail(v) { if (!isEmail(v)) throw badRequest('A valid email address is required'); }
function assertEnum(v, allowed, field) {
  if (!allowed.includes(v)) throw badRequest(`${field} must be one of: ${allowed.join(', ')}`);
}
function assertPostcode(v) {
  if (!/^\d{4}$/.test(String(v))) throw badRequest('Postcode must be four digits');
}
function parseDate(v, field) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw badRequest(`${field} must be a valid ISO date/time`);
  return d;
}
function assertTimeOfDay(v, field = 'startTime') {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))) throw badRequest(`${field} must be HH:MM (24-hour)`);
}
function paginate(items, query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize, 10) || 20));
  const total = items.length;
  const start = (page - 1) * pageSize;
  return { data: items.slice(start, start + pageSize), page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
function cleanString(v, max = 500) { return String(v == null ? '' : v).trim().slice(0, max); }
module.exports = { requireFields, isEmail, assertEmail, assertEnum, assertPostcode, parseDate, assertTimeOfDay, paginate, cleanString };
