-- Airbase OS TDP-001 Phase 2
-- PostgreSQL 15+ target schema. Apply through a controlled migration runner.
BEGIN;

CREATE TABLE IF NOT EXISTS orders (
    order_id UUID PRIMARY KEY,
    idempotency_key UUID NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL CHECK (environment IN ('DEMO', 'LIVE')),
    instrument VARCHAR(64) NOT NULL,
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('BUY', 'SELL')),
    quantity NUMERIC(28, 12) NOT NULL CHECK (quantity > 0),
    status VARCHAR(32) NOT NULL CHECK (status IN
        ('SUBMISSION_PENDING', 'ACCEPTED', 'SUBMISSION_UNKNOWN')),
    broker_order_id VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_orders_account_environment_idempotency
        UNIQUE (account_id, environment, idempotency_key)
);

CREATE INDEX IF NOT EXISTS ix_orders_reconciliation
    ON orders (status, created_at)
    WHERE status IN ('SUBMISSION_PENDING', 'SUBMISSION_UNKNOWN');

CREATE TABLE IF NOT EXISTS outbox_events (
    event_id UUID PRIMARY KEY,
    aggregate_id UUID NOT NULL REFERENCES orders(order_id),
    event_type VARCHAR(128) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_until TIMESTAMPTZ,
    lock_token UUID
);

CREATE INDEX IF NOT EXISTS ix_outbox_dispatch
    ON outbox_events (available_at, created_at)
    WHERE published_at IS NULL;

COMMIT;
