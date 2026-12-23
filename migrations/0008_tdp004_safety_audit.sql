-- TDP-004: immutable authenticated operator audit history.
BEGIN;
CREATE TABLE IF NOT EXISTS risk_safety_audit_events (
 event_id UUID PRIMARY KEY,
 sequence_no BIGINT NOT NULL,
 account_id VARCHAR(128) NOT NULL,
 environment VARCHAR(16) NOT NULL,
 action VARCHAR(64) NOT NULL,
 active VARCHAR(5) NOT NULL CHECK(active IN ('true','false')),
 reason VARCHAR(1000) NOT NULL,
 actor_subject VARCHAR(256) NOT NULL,
 actor_issuer VARCHAR(256) NOT NULL,
 session_id VARCHAR(256) NOT NULL,
 occurred_at TIMESTAMPTZ NOT NULL,
 previous_hash CHAR(64) NOT NULL,
 event_hash CHAR(64) NOT NULL UNIQUE,
 CONSTRAINT uq_safety_audit_scope_sequence UNIQUE(account_id,environment,sequence_no)
);
CREATE OR REPLACE FUNCTION airbase_reject_safety_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'risk_safety_audit_events is append-only';
END;
$$;
DROP TRIGGER IF EXISTS trg_safety_audit_no_update ON risk_safety_audit_events;
CREATE TRIGGER trg_safety_audit_no_update
 BEFORE UPDATE OR DELETE ON risk_safety_audit_events
 FOR EACH ROW EXECUTE FUNCTION airbase_reject_safety_audit_mutation();

DROP TRIGGER IF EXISTS trg_safety_audit_no_truncate ON risk_safety_audit_events;
CREATE TRIGGER trg_safety_audit_no_truncate
 BEFORE TRUNCATE ON risk_safety_audit_events
 FOR EACH STATEMENT EXECUTE FUNCTION airbase_reject_safety_audit_mutation();
COMMIT;
