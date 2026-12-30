import { useEffect, useState } from 'react';
import type { Suggestion, Visit } from '../types';
import { api } from '../api/client';

export function VisitDetail({ visit, onChanged }: { visit: Visit; onChanged: () => void }) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (visit.status === 'scheduled') api.suggestedWorkers(visit.id).then(setSuggestions).catch(() => setSuggestions([]));
  }, [visit.id, visit.status]);
  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); setError(''); onChanged(); } catch (e) { setError(e instanceof Error ? e.message : 'Action failed'); }
  };
  return (
    <section aria-label="Visit detail">
      <h2>Visit detail</h2>
      <p>{visit.serviceType.replaceAll('_', ' ')} · {new Date(visit.scheduledStart).toLocaleString('en-AU')} · {visit.status}</p>
      {error && <p role="alert" className="error">{error}</p>}
      {visit.status === 'scheduled' && (
        <ul className="suggestions">
          {suggestions.map((s) => (
            <li key={s.workerId}>
              <strong>{s.workerName}</strong>{' '}
              {s.eligible ? `score ${s.score} · ${s.continuityVisits} past visits · ${s.weeklyHours}h this week` : s.conflicts.map((c) => c.message).join('; ')}
              {s.eligible && <button onClick={() => act(() => api.assign(visit.id, s.workerId))}>Assign</button>}
            </li>
          ))}
        </ul>
      )}
      {visit.status === 'assigned' && <button onClick={() => act(() => api.checkIn(visit.id))}>Check in</button>}
      {visit.status === 'in_progress' && (
        <div>
          <label>Visit note <textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button onClick={() => act(() => api.checkOut(visit.id, note))}>Check out</button>
        </div>
      )}
      <ul>{visit.notes.map((n) => <li key={n.id}>{new Date(n.at).toLocaleString('en-AU')} — {n.text}</li>)}</ul>
    </section>
  );
}
