'use strict';
const { forbidden } = require('./errors');
// Role-based access. Coordinators run operations; workers see only their own
// roster; clients and nominated family see only their own portal view.
function requireRole(user, roles) {
  if (!roles.includes(user.role)) throw forbidden(`This action requires role: ${roles.join(' or ')}`);
}
function canViewClient(user, clientId) {
  return user.role === 'coordinator' || ((user.role === 'client' || user.role === 'family') && user.clientId === clientId);
}
function assertCanViewClient(user, clientId) {
  if (!canViewClient(user, clientId)) throw forbidden('You can only view your own care information');
}
function canViewVisit(user, visit) {
  if (user.role === 'coordinator') return true;
  if (user.role === 'worker') return visit.workerId === user.workerId;
  return canViewClient(user, visit.clientId);
}
function assertCanViewVisit(user, visit) {
  if (!canViewVisit(user, visit)) throw forbidden('You cannot view this visit');
}
function visibleVisits(user, visits) { return visits.filter((v) => canViewVisit(user, v)); }
module.exports = { requireRole, canViewClient, assertCanViewClient, canViewVisit, assertCanViewVisit, visibleVisits };
