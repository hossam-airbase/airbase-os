-- One-time deployment-only first operator bootstrap marker.
BEGIN;
CREATE TABLE IF NOT EXISTS identity_bootstrap_state (
    singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
    issuer VARCHAR(256) NOT NULL,
    subject VARCHAR(256) NOT NULL,
    consumed_at TIMESTAMPTZ NOT NULL
);
CREATE OR REPLACE FUNCTION airbase_reject_identity_bootstrap_mutation()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
    RAISE EXCEPTION 'identity_bootstrap_state is immutable';
END;
$;

DROP TRIGGER IF EXISTS trg_identity_bootstrap_no_update ON identity_bootstrap_state;
CREATE TRIGGER trg_identity_bootstrap_no_update
    BEFORE UPDATE OR DELETE ON identity_bootstrap_state
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_identity_bootstrap_mutation();

DROP TRIGGER IF EXISTS trg_identity_bootstrap_no_truncate ON identity_bootstrap_state;
CREATE TRIGGER trg_identity_bootstrap_no_truncate
    BEFORE TRUNCATE ON identity_bootstrap_state
    FOR EACH STATEMENT EXECUTE FUNCTION airbase_reject_identity_bootstrap_mutation();
COMMIT;
