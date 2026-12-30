'use strict';
// In-memory store for the runnable demo. The PostgreSQL schema in db/ mirrors
// these collections for a production deployment; services only talk to this
// interface, so swapping in a database adapter does not change domain rules.
function createStore(options = {}) {
  const counters = {};
  const store = {
    now: options.now || (() => new Date()),
    users: new Map(), sessions: new Map(), clients: new Map(), carePlans: new Map(),
    workers: new Map(), schedules: new Map(), visits: new Map(), incidents: new Map(),
    auditLog: [], notifications: [],
    nextId(prefix) { counters[prefix] = (counters[prefix] || 0) + 1; return `${prefix}_${counters[prefix]}`; },
    insert(collection, record) { store[collection].set(record.id, record); return record; },
    get(collection, id) { return store[collection].get(id) || null; },
    all(collection) { return [...store[collection].values()]; },
  };
  return store;
}
module.exports = { createStore };
