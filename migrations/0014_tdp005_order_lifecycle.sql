-- TDP-005 versioned OMS lifecycle journal. Apply after migrations 0001-0013.
BEGIN;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN (
'SUBMISSION_PENDING','ACCEPTED','SUBMISSION_UNKNOWN','SUBMISSION_BLOCKED',
'PROTECTIVE_EXIT_PENDING','PROTECTIVE_EXIT_UNKNOWN','PROTECTIVE_EXIT_BLOCKED',
'REJECTED_RISK','REJECTED_BROKER','PARTIALLY_FILLED','FILLED','CANCEL_PENDING',
'CANCELLED','CANCELLED_PARTIAL','EXPIRED','MANUAL_RECONCILIATION'));
CREATE TABLE IF NOT EXISTS order_lifecycle_heads (
 order_id UUID PRIMARY KEY REFERENCES orders(order_id),
 aggregate_version INTEGER NOT NULL CHECK (aggregate_version >= 1),
 status VARCHAR(40) NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS order_lifecycle_events (
 event_id UUID PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(order_id),
 aggregate_version INTEGER NOT NULL CHECK (aggregate_version >= 1),
 event_type VARCHAR(96) NOT NULL, from_status VARCHAR(40), to_status VARCHAR(40) NOT NULL,
 source VARCHAR(48) NOT NULL, actor VARCHAR(128) NOT NULL,
 correlation_id VARCHAR(128), causation_id VARCHAR(128),
 payload JSONB NOT NULL DEFAULT '{}'::jsonb, occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CONSTRAINT uq_order_lifecycle_order_version UNIQUE(order_id, aggregate_version));
CREATE INDEX IF NOT EXISTS ix_order_lifecycle_events_order_time ON order_lifecycle_events(order_id, occurred_at);
CREATE OR REPLACE FUNCTION airbase_reject_order_lifecycle_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'order lifecycle events are append-only'; END; $$;
DROP TRIGGER IF EXISTS trg_order_lifecycle_events_immutable ON order_lifecycle_events;
CREATE TRIGGER trg_order_lifecycle_events_immutable BEFORE UPDATE OR DELETE ON order_lifecycle_events
FOR EACH ROW EXECUTE FUNCTION airbase_reject_order_lifecycle_mutation();
COMMIT;
