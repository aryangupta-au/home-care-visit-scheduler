'use strict';
const { getClient } = require('./clients');
const { listCarePlans } = require('./carePlans');
const { listVisits } = require('./visits');
// Family/client portal view: deliberately narrower than the coordinator view.
// It shows who is coming and when, completed-visit summaries and care goals —
// never worker contact details, other clients, or internal incident notes.
function portalView(store, clientId) {
  const client = getClient(store, clientId);
  const now = store.now();
  const visits = listVisits(store, { clientId });
  const workerName = (id) => { const w = id && store.get('workers', id); return w ? w.fullName.split(' ')[0] : null; };
  const shape = (v) => ({
    id: v.id, serviceType: v.serviceType, scheduledStart: v.scheduledStart, scheduledEnd: v.scheduledEnd,
    status: v.status, workerFirstName: workerName(v.workerId),
    checkInAt: v.checkInAt, checkOutAt: v.checkOutAt,
  });
  return {
    client: { id: client.id, fullName: client.fullName, suburb: client.suburb, fundingType: client.fundingType },
    carePlans: listCarePlans(store, { clientId, status: 'active' }).map((p) => ({ id: p.id, title: p.title, goals: p.goals, reviewDueDate: p.reviewDueDate })),
    upcomingVisits: visits.filter((v) => new Date(v.scheduledStart) >= now && ['scheduled', 'assigned', 'en_route'].includes(v.status)).map(shape),
    recentVisits: visits.filter((v) => v.status === 'completed').slice(-10).reverse().map(shape),
  };
}
function coordinatorDashboard(store) {
  const visits = store.all('visits');
  const { allAlerts } = require('./alerts');
  return {
    clients: store.all('clients').filter((c) => c.status === 'active').length,
    workers: store.all('workers').filter((w) => w.status === 'active').length,
    visitsByStatus: visits.reduce((acc, v) => { acc[v.status] = (acc[v.status] || 0) + 1; return acc; }, {}),
    openIncidents: store.all('incidents').filter((i) => i.status !== 'closed').length,
    alerts: allAlerts(store),
  };
}
module.exports = { portalView, coordinatorDashboard };
