-- PostgreSQL schema for the Home Care Visit Scheduler (production shape).
-- The runnable demo uses an in-memory store with the same domain rules;
-- these tables mirror the service-layer collections.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('coordinator', 'worker', 'client', 'family')),
  worker_id UUID,
  client_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  suburb TEXT NOT NULL,
  postcode TEXT NOT NULL CHECK (postcode ~ '^\d{4}$'),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  phone TEXT,
  funding_type TEXT NOT NULL DEFAULT 'home_care_package'
    CHECK (funding_type IN ('home_care_package', 'chsp', 'private', 'ndis')),
  package_level INT CHECK (package_level BETWEEN 1 AND 4),
  emergency_contact JSONB,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'exited')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE care_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id),
  title TEXT NOT NULL,
  goals JSONB NOT NULL DEFAULT '[]'::jsonb,
  services JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'closed')),
  start_date DATE NOT NULL,
  end_date DATE,
  review_due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE workers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  home_suburb TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  employment_type TEXT NOT NULL DEFAULT 'casual',
  max_weekly_hours NUMERIC(5,2) NOT NULL DEFAULT 38,
  languages TEXT[] NOT NULL DEFAULT ARRAY['English'],
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_leave', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE worker_qualifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  expires_at DATE,
  UNIQUE (worker_id, code)
);

CREATE TABLE worker_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  check_type TEXT NOT NULL CHECK (check_type IN ('police_check', 'first_aid_cpr', 'wwcc', 'ndis_screening')),
  expires_at DATE,
  UNIQUE (worker_id, check_type)
);

CREATE TABLE worker_unavailability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason TEXT,
  CHECK (ends_at > starts_at)
);

CREATE TABLE schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id),
  care_plan_id UUID REFERENCES care_plans(id),
  service_type TEXT NOT NULL,
  required_qualification TEXT NOT NULL,
  weekdays INT[] NOT NULL,
  start_time TIME NOT NULL,
  duration_mins INT NOT NULL CHECK (duration_mins BETWEEN 1 AND 720),
  start_date DATE NOT NULL,
  end_date DATE,
  preferred_worker_id UUID REFERENCES workers(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id),
  schedule_id UUID REFERENCES schedules(id),
  care_plan_id UUID REFERENCES care_plans(id),
  worker_id UUID REFERENCES workers(id),
  service_type TEXT NOT NULL,
  required_qualification TEXT NOT NULL,
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'assigned', 'en_route', 'in_progress', 'completed', 'cancelled', 'missed', 'no_show')),
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  late_check_in BOOLEAN NOT NULL DEFAULT FALSE,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (scheduled_end > scheduled_start),
  CHECK (check_out_at IS NULL OR check_in_at IS NULL OR check_out_at > check_in_at),
  UNIQUE (schedule_id, scheduled_start)
);

CREATE TABLE visit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id),
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id),
  visit_id UUID REFERENCES visits(id),
  worker_id UUID REFERENCES workers(id),
  reported_by UUID REFERENCES users(id),
  category TEXT NOT NULL CHECK (category IN ('fall', 'medication', 'behaviour', 'environment', 'worker_safety', 'client_absent', 'other')),
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ
);

CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  audience TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  message TEXT NOT NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
