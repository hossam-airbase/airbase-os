-- One-time deployment-only first operator bootstrap marker.
BEGIN;
CREATE TABLE IF NOT EXISTS identity_bootstrap_state (
    singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
    issuer VARCHAR(256) NOT NULL,
    subject VARCHAR(256) NOT NULL,
    consumed_at TIMESTAMPTZ NOT NULL
);
COMMIT;
