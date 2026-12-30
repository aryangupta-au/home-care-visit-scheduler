'use strict';
// Qualification and screening-check currency. A worker cannot be assigned to a
// visit that starts on or after the expiry of a required qualification or of
// a mandatory check (police check, first aid). Expiry warnings surface early
// so coordinators can chase renewals before rosters break.
const MANDATORY_CHECKS = ['police_check', 'first_aid_cpr'];
function isCurrent(entry, at) {
  if (!entry) return false;
  if (!entry.expiresAt) return true;
  return new Date(entry.expiresAt) > new Date(at);
}
function qualificationStatus(worker, code, at) {
  const entry = (worker.qualifications || []).find((q) => q.code === code);
  if (!entry) return { ok: false, reason: `missing qualification: ${code}` };
  if (!isCurrent(entry, at)) return { ok: false, reason: `qualification expired: ${code} (expired ${entry.expiresAt})` };
  return { ok: true };
}
function checkStatus(worker, at) {
  const problems = [];
  for (const type of MANDATORY_CHECKS) {
    const entry = (worker.checks || []).find((c) => c.type === type);
    if (!entry) problems.push(`missing check: ${type}`);
    else if (!isCurrent(entry, at)) problems.push(`check expired: ${type} (expired ${entry.expiresAt})`);
  }
  return { ok: problems.length === 0, problems };
}
function eligibility(worker, requiredQualification, at) {
  const problems = [];
  if (worker.status !== 'active') problems.push(`worker status is ${worker.status}`);
  if (requiredQualification) {
    const q = qualificationStatus(worker, requiredQualification, at);
    if (!q.ok) problems.push(q.reason);
  }
  problems.push(...checkStatus(worker, at).problems);
  return { eligible: problems.length === 0, problems };
}
function expiringSoon(store, withinDays = 45) {
  const now = store.now();
  const horizon = new Date(now.getTime() + withinDays * 86400000);
  const results = [];
  for (const worker of store.all('workers')) {
    for (const q of worker.qualifications || []) {
      if (q.expiresAt && new Date(q.expiresAt) <= horizon) {
        results.push({ workerId: worker.id, workerName: worker.fullName, kind: 'qualification', code: q.code, expiresAt: q.expiresAt, expired: new Date(q.expiresAt) <= now });
      }
    }
    for (const c of worker.checks || []) {
      if (c.expiresAt && new Date(c.expiresAt) <= horizon) {
        results.push({ workerId: worker.id, workerName: worker.fullName, kind: 'check', code: c.type, expiresAt: c.expiresAt, expired: new Date(c.expiresAt) <= now });
      }
    }
  }
  return results.sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));
}
module.exports = { MANDATORY_CHECKS, isCurrent, qualificationStatus, checkStatus, eligibility, expiringSoon };
