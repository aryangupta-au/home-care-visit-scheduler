import type { Alert, Visit } from '../types';

export function Dashboard({ visits, alerts }: { visits: Visit[]; alerts: Alert[] }) {
  const byStatus = visits.reduce<Record<string, number>>((acc, v) => {
    acc[v.status] = (acc[v.status] ?? 0) + 1; return acc;
  }, {});
  return (
    <section aria-label="Coordinator dashboard">
      <h2>Today at a glance</h2>
      <div className="cards">
        {Object.entries(byStatus).map(([status, count]) => (
          <div className="card" key={status}><strong>{count}</strong><span>{status.replace('_', ' ')}</span></div>
        ))}
        <div className="card alert"><strong>{alerts.length}</strong><span>active alerts</span></div>
      </div>
    </section>
  );
}
