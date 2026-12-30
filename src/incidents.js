'use strict';
const { requireFields, assertEnum, cleanString } = require('./validation');
const { notFound, unprocessable } = require('./errors');
const { recordAudit } = require('./audit');
const { getClient } = require('./clients');
const { notify } = require('./notifications');
const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const CATEGORIES = ['fall', 'medication', 'behaviour', 'environment', 'worker_safety', 'client_absent', 'other'];
const STATUSES = ['open', 'under_review', 'closed'];
function reportIncident(store, actor, input) {
  requireFields(input, ['clientId', 'category', 'severity', 'description']);
  getClient(store, input.clientId);
  assertEnum(input.category, CATEGORIES, 'category');
  assertEnum(input.severity, SEVERITIES, 'severity');
  const incident = store.insert('incidents', {
    id: store.nextId('incident'), clientId: input.clientId, visitId: input.visitId || null,
    workerId: input.workerId || (actor && actor.workerId) || null,
    category: input.category, severity: input.severity,
    description: cleanString(input.description, 4000), status: 'open',
    reportedBy: actor ? actor.id : 'system', createdAt: store.now().toISOString(),
    followUp: [], closedAt: null,
  });
  recordAudit(store, actor, 'incident.reported', 'incident', incident.id, { severity: incident.severity, category: incident.category });
  if (['high', 'critical'].includes(incident.severity)) {
    notify(store, 'coordinators', 'incident_escalation', `${incident.severity} incident reported for client ${incident.clientId}`, { incidentId: incident.id });
  }
  return incident;
}
function getIncident(store, id) {
  const incident = store.get('incidents', id);
  if (!incident) throw notFound('Incident');
  return incident;
}
function updateIncident(store, actor, id, patch) {
  const incident = getIncident(store, id);
  if (patch.status) {
    assertEnum(patch.status, STATUSES, 'status');
    if (incident.status === 'closed' && patch.status !== 'closed') throw unprocessable('Closed incidents cannot be reopened in this demo');
    incident.status = patch.status;
    if (patch.status === 'closed') incident.closedAt = store.now().toISOString();
  }
  if (patch.followUpNote) {
    incident.followUp.push({ at: store.now().toISOString(), authorId: actor ? actor.id : 'system', note: cleanString(patch.followUpNote, 2000) });
  }
  recordAudit(store, actor, 'incident.updated', 'incident', id, { status: incident.status });
  return incident;
}
function listIncidents(store, filter = {}) {
  return store.all('incidents')
    .filter((i) => (!filter.clientId || i.clientId === filter.clientId) &&
      (!filter.status || i.status === filter.status) && (!filter.severity || i.severity === filter.severity))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
module.exports = { SEVERITIES, CATEGORIES, STATUSES, reportIncident, getIncident, updateIncident, listIncidents };
