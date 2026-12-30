import { useCallback, useEffect, useState } from 'react';
import { api, setToken } from './api/client';
import type { Alert, Client, Visit, Worker } from './types';
import { Dashboard } from './components/Dashboard';
import { RosterBoard } from './components/RosterBoard';
import { VisitDetail } from './components/VisitDetail';
import { AlertsPanel } from './components/AlertsPanel';
import { ClientList } from './components/ClientList';
import { WorkerList } from './components/WorkerList';
import { IncidentForm } from './components/IncidentForm';
import { PortalView } from './components/PortalView';

export default function App() {
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [email, setEmail] = useState('coordinator@example.org');
  const [password, setPassword] = useState('demo-password-123');
  const [clients, setClients] = useState<Client[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selected, setSelected] = useState<Visit | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const [c, w, v, a] = await Promise.all([api.clients(), api.workers(), api.visits(), api.alerts()]);
    setClients(c.data); setWorkers(w.data); setVisits(v.data); setAlerts(a);
    setSelected((prev) => v.data.find((x) => x.id === prev?.id) ?? null);
  }, []);

  useEffect(() => { if (user?.role === 'coordinator') refresh().catch((e) => setError(String(e))); }, [user, refresh]);

  const login = async () => {
    try {
      const result = await api.login(email, password);
      setToken(result.token); setUser(result.user); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Login failed'); }
  };

  if (!user) {
    return (
      <main className="login">
        <h1>Home Care Visit Scheduler</h1>
        <p>Portfolio demo with synthetic data only. Sign in with the seeded coordinator account.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <label>Email <input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button onClick={login}>Sign in</button>
      </main>
    );
  }
  return (
    <main>
      <header>
        <h1>Home Care Visit Scheduler</h1>
        <p>Signed in as {user.name} ({user.role}) · synthetic demo data</p>
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {user.role === 'coordinator' ? (
        <>
          <Dashboard visits={visits} alerts={alerts} />
          <AlertsPanel alerts={alerts} />
          <RosterBoard visits={visits} clients={clients} workers={workers} onSelect={setSelected} />
          {selected && <VisitDetail visit={selected} onChanged={refresh} />}
          <div className="columns">
            <ClientList clients={clients} />
            <WorkerList workers={workers} />
          </div>
          <IncidentForm clients={clients} onSubmitted={refresh} />
          {clients[0] && <PortalView clientId={clients[0].id} />}
        </>
      ) : (
        <p>Your role sees a tailored view through the API (worker roster or family portal).</p>
      )}
    </main>
  );
}
