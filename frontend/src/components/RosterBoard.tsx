import type { Client, Visit, Worker } from '../types';

const fmt = (iso: string) => new Date(iso).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });

export function RosterBoard({ visits, clients, workers, onSelect }: {
  visits: Visit[]; clients: Client[]; workers: Worker[]; onSelect: (v: Visit) => void;
}) {
  const clientName = (id: string) => clients.find((c) => c.id === id)?.fullName ?? id;
  const workerName = (id: string | null) => workers.find((w) => w.id === id)?.fullName ?? 'Unassigned';
  return (
    <section aria-label="Roster board">
      <h2>Roster</h2>
      <table>
        <thead><tr><th>When</th><th>Client</th><th>Service</th><th>Worker</th><th>Status</th><th /></tr></thead>
        <tbody>
          {visits.map((v) => (
            <tr key={v.id} className={v.workerId ? '' : 'unassigned'}>
              <td>{fmt(v.scheduledStart)}</td><td>{clientName(v.clientId)}</td>
              <td>{v.serviceType.replaceAll('_', ' ')}</td><td>{workerName(v.workerId)}</td>
              <td><span className={`badge ${v.status}`}>{v.status.replace('_', ' ')}</span>{v.lateCheckIn ? ' (late)' : ''}</td>
              <td><button onClick={() => onSelect(v)}>Open</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
