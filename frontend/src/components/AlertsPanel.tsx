import type { Alert } from '../types';

export function AlertsPanel({ alerts }: { alerts: Alert[] }) {
  return (
    <section aria-label="Alerts">
      <h2>Alerts</h2>
      {alerts.length === 0 ? <p>No active alerts. Every visit is on track.</p> : (
        <ul className="alerts">
          {alerts.map((a, i) => (
            <li key={i} className={a.severity}><strong>{a.type.replaceAll('_', ' ')}</strong> — {a.message}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
