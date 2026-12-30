import { useEffect, useState } from 'react';
import type { PortalView as PortalData } from '../types';
import { api } from '../api/client';

// Family/client portal: who is coming and when, care goals, recent visits.
// Deliberately narrower than the coordinator screens.
export function PortalView({ clientId }: { clientId: string }) {
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.portal(clientId).then(setData).catch((e) => setError(e instanceof Error ? e.message : 'Could not load portal'));
  }, [clientId]);
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p>Loading your care visits…</p>;
  return (
    <section aria-label="Family portal">
      <h2>{data.client.fullName} — upcoming visits</h2>
      {data.carePlans.map((p) => (
        <div key={p.id}><h3>{p.title}</h3><ul>{p.goals.map((g) => <li key={g}>{g}</li>)}</ul></div>
      ))}
      <ul className="plain">
        {data.upcomingVisits.map((v) => (
          <li key={v.id}>{new Date(v.scheduledStart).toLocaleString('en-AU')} — {v.serviceType.replaceAll('_', ' ')} with {v.workerFirstName ?? 'a support worker (to be confirmed)'}</li>
        ))}
      </ul>
      <h3>Recent visits</h3>
      <ul className="plain">
        {data.recentVisits.map((v) => (
          <li key={v.id}>{new Date(v.scheduledStart).toLocaleDateString('en-AU')} — {v.serviceType.replaceAll('_', ' ')} ({v.status})</li>
        ))}
      </ul>
    </section>
  );
}
