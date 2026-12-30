import type { Client } from '../types';

export function ClientList({ clients }: { clients: Client[] }) {
  return (
    <section aria-label="Clients">
      <h2>Clients (synthetic)</h2>
      <ul className="plain">
        {clients.map((c) => (
          <li key={c.id}><strong>{c.fullName}</strong> — {c.suburb} {c.postcode} · {c.fundingType.replaceAll('_', ' ')}{c.packageLevel ? ` level ${c.packageLevel}` : ''}</li>
        ))}
      </ul>
    </section>
  );
}
