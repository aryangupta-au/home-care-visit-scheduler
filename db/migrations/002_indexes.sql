-- 002_indexes.sql — indexes for roster, alert and reporting queries.
CREATE INDEX idx_visits_worker_start ON visits (worker_id, scheduled_start);
CREATE INDEX idx_visits_client_start ON visits (client_id, scheduled_start);
CREATE INDEX idx_visits_status_start ON visits (status, scheduled_start);
CREATE INDEX idx_schedules_client ON schedules (client_id) WHERE status = 'active';
CREATE INDEX idx_care_plans_review ON care_plans (review_due_date) WHERE status = 'active';
CREATE INDEX idx_incidents_status_severity ON incidents (status, severity);
CREATE INDEX idx_audit_entity ON audit_log (entity_type, entity_id, created_at);
CREATE INDEX idx_worker_quals_expiry ON worker_qualifications (expires_at);
CREATE INDEX idx_worker_checks_expiry ON worker_checks (expires_at);
