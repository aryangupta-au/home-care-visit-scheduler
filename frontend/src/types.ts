export type Role = 'coordinator' | 'worker' | 'client' | 'family';
export type VisitStatus = 'scheduled' | 'assigned' | 'en_route' | 'in_progress' | 'completed' | 'cancelled' | 'missed' | 'no_show';

export interface Client {
  id: string; fullName: string; suburb: string; postcode: string;
  fundingType: string; packageLevel?: number | null; status: string;
}
export interface Worker {
  id: string; fullName: string; homeSuburb: string; languages: string[];
  qualifications: { code: string; expiresAt?: string }[];
  checks: { type: string; expiresAt?: string }[];
}
export interface Visit {
  id: string; clientId: string; workerId: string | null; serviceType: string;
  scheduledStart: string; scheduledEnd: string; status: VisitStatus;
  checkInAt: string | null; checkOutAt: string | null; lateCheckIn: boolean;
  notes: { id: string; at: string; text: string }[];
}
export interface Alert {
  type: string; severity: 'warning' | 'critical'; message: string;
  visitId?: string; workerId?: string | null; clientId?: string;
}
export interface Incident {
  id: string; clientId: string; category: string; severity: string;
  description: string; status: string; createdAt: string;
}
export interface Suggestion {
  workerId: string; workerName: string; eligible: boolean; score: number | null;
  continuityVisits: number; weeklyHours: number; travelMinsFromHome: number;
  conflicts: { type: string; message: string }[];
}
export interface PortalView {
  client: { id: string; fullName: string; suburb: string; fundingType: string };
  carePlans: { id: string; title: string; goals: string[]; reviewDueDate: string | null }[];
  upcomingVisits: { id: string; serviceType: string; scheduledStart: string; status: string; workerFirstName: string | null }[];
  recentVisits: { id: string; serviceType: string; scheduledStart: string; status: string; workerFirstName: string | null }[];
}
