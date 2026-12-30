import type { Alert, Client, Incident, PortalView, Suggestion, Visit, Worker } from '../types';

const BASE = import.meta.env.VITE_API_BASE ?? '';
let token: string | null = null;
export function setToken(value: string | null) { token = value; }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message ?? `Request failed (${res.status})`);
  return json as T;
}
const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  login: (email: string, password: string) => post<{ token: string; user: { name: string; role: string } }>('/auth/login', { email, password }),
  clients: () => request<{ data: Client[] }>('/clients?pageSize=100'),
  workers: () => request<{ data: Worker[] }>('/workers?pageSize=100'),
  visits: () => request<{ data: Visit[] }>('/visits?pageSize=100'),
  alerts: () => request<Alert[]>('/alerts'),
  incidents: () => request<{ data: Incident[] }>('/incidents?pageSize=50'),
  suggestedWorkers: (visitId: string) => request<Suggestion[]>(`/visits/${visitId}/suggested-workers`),
  assign: (visitId: string, workerId: string) => post<Visit>(`/visits/${visitId}/assign`, { workerId }),
  checkIn: (visitId: string) => post<Visit>(`/visits/${visitId}/check-in`, {}),
  checkOut: (visitId: string, note: string) => post<Visit>(`/visits/${visitId}/check-out`, { note }),
  reportIncident: (body: unknown) => post<Incident>('/incidents', body),
  portal: (clientId: string) => request<PortalView>(`/portal/${clientId}`),
};
