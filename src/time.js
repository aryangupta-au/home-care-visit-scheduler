'use strict';
// All instants are stored as ISO strings in UTC. Recurring schedules use a
// local wall-clock time ("09:00") expanded in UTC for this portfolio demo;
// a production build would expand in the provider timezone (Australia/Melbourne)
// with a proper tz database. See docs/architecture.md.
const MIN = 60 * 1000;
function addMinutes(date, mins) { return new Date(new Date(date).getTime() + mins * MIN); }
function diffMinutes(a, b) { return Math.round((new Date(a) - new Date(b)) / MIN); }
function overlaps(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);
}
function sameUtcDay(a, b) {
  const x = new Date(a); const y = new Date(b);
  return x.getUTCFullYear() === y.getUTCFullYear() && x.getUTCMonth() === y.getUTCMonth() && x.getUTCDate() === y.getUTCDate();
}
function dateOnly(v) { return new Date(v).toISOString().slice(0, 10); }
function startOfUtcWeek(v) {
  const d = new Date(v); const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday;
}
function haversineKm(a, b) {
  if (!a || !b) return 0;
  const R = 6371; const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat); const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
module.exports = { MIN, addMinutes, diffMinutes, overlaps, sameUtcDay, dateOnly, startOfUtcWeek, haversineKm };
