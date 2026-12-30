'use strict';
// Append-only audit trail: who did what to which record, and when. Sensitive
// values (passwords, full notes) are never written to the log.
function recordAudit(store, actor, action, entityType, entityId, detail = {}) {
  const entry = {
    id: store.nextId('audit'), at: store.now().toISOString(),
    actorId: actor ? actor.id : 'system', actorRole: actor ? actor.role : 'system',
    action, entityType, entityId, detail,
  };
  store.auditLog.push(entry);
  return entry;
}
function listAudit(store, filter = {}) {
  return store.auditLog.filter((e) =>
    (!filter.entityType || e.entityType === filter.entityType) &&
    (!filter.entityId || e.entityId === filter.entityId) &&
    (!filter.actorId || e.actorId === filter.actorId));
}
module.exports = { recordAudit, listAudit };
