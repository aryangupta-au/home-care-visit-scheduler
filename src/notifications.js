'use strict';
// Notification outbox. A production build would hand these to SMS/email/push
// providers; here they are recorded so flows can be tested end to end.
function notify(store, audience, type, message, meta = {}) {
  const entry = { id: store.nextId('notification'), at: store.now().toISOString(), audience, type, message, meta, status: 'queued' };
  store.notifications.push(entry);
  return entry;
}
function listNotifications(store, filter = {}) {
  return store.notifications.filter((n) => !filter.audience || n.audience === filter.audience);
}
module.exports = { notify, listNotifications };
