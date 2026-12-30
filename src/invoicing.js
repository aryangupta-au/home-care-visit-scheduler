'use strict';
const config = require('./config');
const { actualMinutes } = require('./visits');
// Invoicing-ready summaries from completed visits. Billable time is actual
// time rounded up to the nearest 15 minutes (a common home-care convention),
// priced at synthetic service rates. No real claims are generated.
function billableMinutes(visit) {
  const actual = actualMinutes(visit);
  if (actual === null) return 0;
  return Math.ceil(actual / 15) * 15;
}
function visitChargeCents(visit) {
  const rate = config.serviceRatesCentsPerHour[visit.serviceType] || 0;
  return Math.round((billableMinutes(visit) / 60) * rate);
}
function invoiceSummary(store, filter = {}) {
  const visits = store.all('visits').filter((v) => v.status === 'completed' &&
    (!filter.clientId || v.clientId === filter.clientId) &&
    (!filter.from || new Date(v.scheduledStart) >= new Date(filter.from)) &&
    (!filter.to || new Date(v.scheduledStart) <= new Date(filter.to)));
  const byClient = new Map();
  for (const visit of visits) {
    if (!byClient.has(visit.clientId)) {
      byClient.set(visit.clientId, { clientId: visit.clientId, visitCount: 0, billableMinutes: 0, totalCents: 0, lines: [] });
    }
    const group = byClient.get(visit.clientId);
    const charge = visitChargeCents(visit);
    group.visitCount += 1; group.billableMinutes += billableMinutes(visit); group.totalCents += charge;
    group.lines.push({
      visitId: visit.id, serviceType: visit.serviceType, date: visit.scheduledStart.slice(0, 10),
      actualMinutes: actualMinutes(visit), billableMinutes: billableMinutes(visit), chargeCents: charge,
    });
  }
  const clients = [...byClient.values()];
  return {
    generatedAt: store.now().toISOString(), currency: 'AUD',
    note: 'Synthetic rates for portfolio demonstration. Not a tax invoice or funding claim.',
    clients, grandTotalCents: clients.reduce((s, c) => s + c.totalCents, 0),
  };
}
function formatAud(cents) { return `A$${(cents / 100).toFixed(2)}`; }
module.exports = { billableMinutes, visitChargeCents, invoiceSummary, formatAud };
