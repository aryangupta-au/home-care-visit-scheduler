'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeWorld } = require('./helpers');
const incidents = require('../src/incidents');
const visits = require('../src/visits');
const { portalView, coordinatorDashboard } = require('../src/portal');
const invoicing = require('../src/invoicing');

test('high-severity incidents escalate to coordinators', () => {
  const { store, actor, client } = makeWorld();
  const incident = incidents.reportIncident(store, actor, {
    clientId: client.id, category: 'fall', severity: 'high', description: 'Synthetic fall, no injury.',
  });
  assert.equal(incident.status, 'open');
  assert.ok(store.notifications.some((n) => n.type === 'incident_escalation'));
});
test('incident validation rejects unknown category/severity', () => {
  const { store, actor, client } = makeWorld();
  assert.throws(() => incidents.reportIncident(store, actor, { clientId: client.id, category: 'alien', severity: 'low', description: 'x' }), /category/);
  assert.throws(() => incidents.reportIncident(store, actor, { clientId: client.id, category: 'fall', severity: 'huge', description: 'x' }), /severity/);
});
test('incident lifecycle: follow-up, close, cannot reopen', () => {
  const { store, actor, client } = makeWorld();
  const incident = incidents.reportIncident(store, actor, { clientId: client.id, category: 'environment', severity: 'low', description: 'Loose rug.' });
  incidents.updateIncident(store, actor, incident.id, { status: 'under_review', followUpNote: 'Rug removed.' });
  const closed = incidents.updateIncident(store, actor, incident.id, { status: 'closed' });
  assert.ok(closed.closedAt); assert.equal(closed.followUp.length, 1);
  assert.throws(() => incidents.updateIncident(store, actor, incident.id, { status: 'open' }), /cannot be reopened/);
});
function completedVisit(store, actor, client, worker, checkIn, checkOut) {
  const v = visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  visits.assignVisit(store, actor, v.id, worker.id);
  visits.checkIn(store, actor, v.id, checkIn);
  return visits.checkOut(store, actor, v.id, { at: checkOut });
}
test('portal view hides worker contact details and other clients', () => {
  const { store, actor, client, worker } = makeWorld();
  completedVisit(store, actor, client, worker, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  const view = portalView(store, client.id);
  const serialised = JSON.stringify(view);
  assert.ok(!serialised.includes('sofia@example.org'));
  assert.equal(view.recentVisits[0].workerFirstName, 'Sofia');
});
test('billable minutes round up to nearest 15', () => {
  const { store, actor, client, worker } = makeWorld();
  const v = completedVisit(store, actor, client, worker, '2026-12-28T09:00:00.000Z', '2026-12-28T09:52:00.000Z');
  assert.equal(invoicing.billableMinutes(v), 60);
  assert.equal(invoicing.visitChargeCents(v), 6500);
});
test('invoice summary groups completed visits by client with totals', () => {
  const { store, actor, client, worker } = makeWorld();
  completedVisit(store, actor, client, worker, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  const summary = invoicing.invoiceSummary(store, { clientId: client.id });
  assert.equal(summary.clients.length, 1);
  assert.equal(summary.grandTotalCents, 6500);
  assert.match(summary.note, /Synthetic/);
  assert.equal(invoicing.formatAud(6500), 'A$65.00');
});
test('cancelled and scheduled visits are not invoiced', () => {
  const { store, actor, client } = makeWorld();
  visits.createVisit(store, actor, {
    clientId: client.id, serviceType: 'personal_care',
    scheduledStart: '2026-12-28T09:00:00.000Z', scheduledEnd: '2026-12-28T10:00:00.000Z',
  });
  assert.equal(invoicing.invoiceSummary(store).grandTotalCents, 0);
});
test('dashboard counts and audit trail record activity', () => {
  const { store, actor, client, worker } = makeWorld();
  completedVisit(store, actor, client, worker, '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z');
  const dash = coordinatorDashboard(store);
  assert.equal(dash.visitsByStatus.completed, 1);
  assert.ok(store.auditLog.some((e) => e.action === 'visit.checked_out'));
  assert.ok(!JSON.stringify(store.auditLog).includes('demo-password'));
});
