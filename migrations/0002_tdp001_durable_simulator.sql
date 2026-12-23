-- TDP-001 Phase 2.1: durable simulator state and leased outbox fields.
BEGIN;

ALTER TABLE outbox_events
    ADD COLUMN IF NOT EXISTS available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS lock_token UUID,
    ADD COLUMN IF NOT EXISTS dead_lettered_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_error VARCHAR(2000);

CREATE INDEX IF NOT EXISTS ix_outbox_lease_dispatch
    ON outbox_events (available_at, created_at)
    WHERE published_at IS NULL;

CREATE TABLE IF NOT EXISTS simulated_broker_orders (
    broker_order_id VARCHAR(128) PRIMARY KEY,
    client_order_id UUID NOT NULL UNIQUE,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL CHECK (environment = 'DEMO'),
    instrument VARCHAR(64) NOT NULL,
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('BUY', 'SELL')),
    quantity NUMERIC(28, 12) NOT NULL CHECK (quantity > 0),
    accepted SMALLINT NOT NULL CHECK (accepted IN (0, 1)),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
