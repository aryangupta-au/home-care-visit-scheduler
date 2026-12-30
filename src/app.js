'use strict';
const http = require('node:http');
const { AppError, badRequest, notFound } = require('./errors');
const { paginate } = require('./validation');
const auth = require('./auth');
const { requireRole, assertCanViewClient, assertCanViewVisit, visibleVisits } = require('./rbac');
const clients = require('./clients');
const carePlans = require('./carePlans');
const workers = require('./workers');
const { createSchedule, getSchedule } = require('./recurrence');
const visits = require('./visits');
const { suggestWorkers } = require('./matching');
const { allAlerts, markMissedVisits } = require('./alerts');
const incidents = require('./incidents');
const { portalView, coordinatorDashboard } = require('./portal');
const { invoiceSummary } = require('./invoicing');
const { listAudit } = require('./audit');
const { listNotifications } = require('./notifications');
const { expiringSoon } = require('./qualifications');

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) });
  res.end(payload);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; if (data.length > 1_000_000) reject(badRequest('Request body too large')); });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch { reject(badRequest('Request body must be valid JSON')); }
    });
    req.on('error', reject);
  });
}
function createApp(store) {
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const regex = new RegExp(`^${pattern.replace(/:[^/]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; })}$`);
    routes.push({ method, regex, keys, handler });
  };
  const coord = (user) => requireRole(user, ['coordinator']);

  route('GET', '/health', () => ({ status: 'ok', service: 'home-care-visit-scheduler' }));
  route('POST', '/auth/login', (ctx) => auth.login(store, ctx.body.email, ctx.body.password));
  route('POST', '/auth/logout', (ctx) => { auth.logout(store, ctx.token); return { loggedOut: true }; });
  route('GET', '/me', (ctx) => auth.publicUser(ctx.user));

  route('GET', '/clients', (ctx) => { coord(ctx.user); return paginate(clients.listClients(store, ctx.query), ctx.query); });
  route('POST', '/clients', (ctx) => { coord(ctx.user); return clients.createClient(store, ctx.user, ctx.body); });
  route('GET', '/clients/:id', (ctx) => { assertCanViewClient(ctx.user, ctx.params.id); return clients.getClient(store, ctx.params.id); });
  route('PATCH', '/clients/:id', (ctx) => { coord(ctx.user); return clients.updateClient(store, ctx.user, ctx.params.id, ctx.body); });

  route('GET', '/care-plans', (ctx) => { coord(ctx.user); return paginate(carePlans.listCarePlans(store, ctx.query), ctx.query); });
  route('POST', '/care-plans', (ctx) => { coord(ctx.user); return carePlans.createCarePlan(store, ctx.user, ctx.body); });
  route('GET', '/care-plans/reviews-due', (ctx) => { coord(ctx.user); return carePlans.plansDueForReview(store, Number(ctx.query.withinDays) || 30); });

  route('GET', '/workers', (ctx) => { coord(ctx.user); return paginate(workers.listWorkers(store, ctx.query), ctx.query); });
  route('POST', '/workers', (ctx) => { coord(ctx.user); return workers.createWorker(store, ctx.user, ctx.body); });
  route('GET', '/workers/credentials/expiring', (ctx) => { coord(ctx.user); return expiringSoon(store, Number(ctx.query.withinDays) || 45); });
  route('POST', '/workers/:id/unavailability', (ctx) => { coord(ctx.user); return workers.addUnavailability(store, ctx.user, ctx.params.id, ctx.body); });

  route('POST', '/schedules', (ctx) => { coord(ctx.user); return createSchedule(store, ctx.user, ctx.body); });
  route('GET', '/schedules/:id', (ctx) => { coord(ctx.user); return getSchedule(store, ctx.params.id); });
  route('POST', '/schedules/:id/generate-visits', (ctx) => {
    coord(ctx.user);
    const result = visits.generateVisitsFromSchedule(store, ctx.user, ctx.params.id, ctx.body.fromDate, ctx.body.toDate);
    return { createdCount: result.created.length, skippedCount: result.skipped.length, created: result.created };
  });

  route('GET', '/visits', (ctx) => paginate(visibleVisits(ctx.user, visits.listVisits(store, ctx.query)), ctx.query));
  route('POST', '/visits', (ctx) => { coord(ctx.user); return visits.createVisit(store, ctx.user, ctx.body); });
  route('GET', '/visits/:id', (ctx) => { const v = visits.getVisit(store, ctx.params.id); assertCanViewVisit(ctx.user, v); return v; });
  route('GET', '/visits/:id/suggested-workers', (ctx) => { coord(ctx.user); return suggestWorkers(store, ctx.params.id); });
  route('POST', '/visits/:id/assign', (ctx) => { coord(ctx.user); return visits.assignVisit(store, ctx.user, ctx.params.id, ctx.body.workerId); });
  route('POST', '/visits/:id/unassign', (ctx) => { coord(ctx.user); return visits.unassignVisit(store, ctx.user, ctx.params.id); });
  route('POST', '/visits/:id/en-route', (ctx) => { requireRole(ctx.user, ['coordinator', 'worker']); return visits.markEnRoute(store, ctx.user, ctx.params.id); });
  route('POST', '/visits/:id/check-in', (ctx) => { requireRole(ctx.user, ['coordinator', 'worker']); return visits.checkIn(store, ctx.user, ctx.params.id, ctx.body.at); });
  route('POST', '/visits/:id/check-out', (ctx) => { requireRole(ctx.user, ['coordinator', 'worker']); return visits.checkOut(store, ctx.user, ctx.params.id, ctx.body); });
  route('POST', '/visits/:id/cancel', (ctx) => { coord(ctx.user); return visits.cancelVisit(store, ctx.user, ctx.params.id, ctx.body.reason); });
  route('POST', '/visits/:id/notes', (ctx) => { requireRole(ctx.user, ['coordinator', 'worker']); return visits.addNote(store, ctx.user, ctx.params.id, ctx.body.text); });

  route('GET', '/alerts', (ctx) => { coord(ctx.user); return allAlerts(store); });
  route('POST', '/alerts/sweep-missed', (ctx) => { coord(ctx.user); return { markedMissed: markMissedVisits(store).map((v) => v.id) }; });

  route('GET', '/incidents', (ctx) => { coord(ctx.user); return paginate(incidents.listIncidents(store, ctx.query), ctx.query); });
  route('POST', '/incidents', (ctx) => { requireRole(ctx.user, ['coordinator', 'worker']); return incidents.reportIncident(store, ctx.user, ctx.body); });
  route('PATCH', '/incidents/:id', (ctx) => { coord(ctx.user); return incidents.updateIncident(store, ctx.user, ctx.params.id, ctx.body); });

  route('GET', '/portal/:clientId', (ctx) => { assertCanViewClient(ctx.user, ctx.params.clientId); return portalView(store, ctx.params.clientId); });
  route('GET', '/dashboard', (ctx) => { coord(ctx.user); return coordinatorDashboard(store); });
  route('GET', '/invoices/summary', (ctx) => { coord(ctx.user); return invoiceSummary(store, ctx.query); });
  route('GET', '/audit-log', (ctx) => { coord(ctx.user); return paginate(listAudit(store, ctx.query), ctx.query); });
  route('GET', '/notifications', (ctx) => { coord(ctx.user); return listNotifications(store, ctx.query); });

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const query = Object.fromEntries(url.searchParams.entries());
      const matched = routes.find((r) => r.method === req.method && r.regex.test(url.pathname));
      if (!matched) throw notFound('Route');
      const params = {};
      matched.regex.exec(url.pathname).slice(1).forEach((value, i) => { params[matched.keys[i]] = decodeURIComponent(value); });
      const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
      const isPublic = url.pathname === '/health' || url.pathname === '/auth/login';
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null;
      const user = isPublic ? null : auth.authenticate(store, token);
      const result = await matched.handler({ params, query, body, user, token });
      send(res, req.method === 'POST' ? 201 : 200, result);
    } catch (err) {
      if (err instanceof AppError) send(res, err.status, { error: { code: err.code, message: err.message, details: err.details } });
      else send(res, 500, { error: { code: 'INTERNAL', message: 'Unexpected server error' } });
    }
  });
}
module.exports = { createApp };
