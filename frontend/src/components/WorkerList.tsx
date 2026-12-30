import type { Worker } from '../types';

export function WorkerList({ workers }: { workers: Worker[] }) {
  const soon = (iso?: string) => iso && new Date(iso).getTime() - Date.now() < 45 * 86400000;
  return (
    <section aria-label="Support workers">
      <h2>Support workers</h2>
      <ul className="plain">
        {workers.map((w) => (
          <li key={w.id}>
            <strong>{w.fullName}</strong> — {w.homeSuburb} · {w.languages.join(', ')}
            <div className="muted">
              {w.qualifications.map((q) => <span key={q.code} className={soon(q.expiresAt) ? 'expiring' : ''}>{q.code.replaceAll('_', ' ')}{q.expiresAt ? ` (to ${q.expiresAt})` : ''} </span>)}
              {w.checks.map((c) => <span key={c.type} className={soon(c.expiresAt) ? 'expiring' : ''}>{c.type.replaceAll('_', ' ')}{c.expiresAt ? ` (to ${c.expiresAt})` : ''} </span>)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
