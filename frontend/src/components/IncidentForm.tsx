import { useState } from 'react';
import type { Client } from '../types';
import { api } from '../api/client';

export function IncidentForm({ clients, onSubmitted }: { clients: Client[]; onSubmitted: () => void }) {
  const [clientId, setClientId] = useState('');
  const [category, setCategory] = useState('fall');
  const [severity, setSeverity] = useState('low');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const submit = async () => {
    try {
      await api.reportIncident({ clientId: clientId || clients[0]?.id, category, severity, description });
      setDescription(''); setError(''); onSubmitted();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not report incident'); }
  };
  return (
    <section aria-label="Report an incident">
      <h2>Report an incident</h2>
      {error && <p role="alert" className="error">{error}</p>}
      <label>Client
        <select value={clientId} onChange={(e) => setClientId(e.target.value)}>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
        </select>
      </label>
      <label>Category
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {['fall', 'medication', 'behaviour', 'environment', 'worker_safety', 'client_absent', 'other'].map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label>Severity
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          {['low', 'medium', 'high', 'critical'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>What happened? <textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <button onClick={submit} disabled={!description.trim()}>Submit report</button>
    </section>
  );
}
