-- TDP-003: append-only fills, position projections and reconciliation records.
-- Apply after 0001 and 0002 using the controlled migration runner.
BEGIN;

CREATE TABLE IF NOT EXISTS fills (
    fill_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL CHECK (environment IN ('DEMO', 'LIVE')),
    instrument VARCHAR(64) NOT NULL,
    order_id UUID,
    broker_fill_id VARCHAR(160) NOT NULL,
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('BUY', 'SELL')),
    quantity NUMERIC(28,12) NOT NULL CHECK (quantity > 0),
    price NUMERIC(28,12) NOT NULL CHECK (price > 0),
    commission NUMERIC(28,12) NOT NULL DEFAULT 0,
    currency VARCHAR(12) NOT NULL,
    executed_at TIMESTAMPTZ NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_fills_broker_reference UNIQUE (account_id, environment, broker_fill_id)
);

CREATE TABLE IF NOT EXISTS position_events (
    event_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    instrument VARCHAR(64) NOT NULL,
    source_event_key VARCHAR(200) NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    payload JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_position_event_source UNIQUE (account_id, environment, source_event_key)
);

CREATE TABLE IF NOT EXISTS positions (
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    instrument VARCHAR(64) NOT NULL,
    net_quantity NUMERIC(28,12) NOT NULL DEFAULT 0,
    average_entry_price NUMERIC(28,12) NOT NULL DEFAULT 0,
    realized_pnl NUMERIC(28,12) NOT NULL DEFAULT 0,
    fees_total NUMERIC(28,12) NOT NULL DEFAULT 0,
    financing_total NUMERIC(28,12) NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, environment, instrument)
);

CREATE TABLE IF NOT EXISTS account_snapshots (
    snapshot_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    currency VARCHAR(12) NOT NULL,
    balance NUMERIC(28,12) NOT NULL,
    equity NUMERIC(28,12) NOT NULL,
    available_funds NUMERIC(28,12) NOT NULL,
    margin_used NUMERIC(28,12) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_account_snapshots_latest
    ON account_snapshots (account_id, environment, captured_at DESC);

CREATE TABLE IF NOT EXISTS broker_position_snapshot_batches (
    batch_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS broker_position_snapshots (
    snapshot_id UUID PRIMARY KEY,
    batch_id UUID NOT NULL REFERENCES broker_position_snapshot_batches(batch_id),
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    instrument VARCHAR(64) NOT NULL,
    net_quantity NUMERIC(28,12) NOT NULL,
    average_entry_price NUMERIC(28,12) NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_broker_positions_snapshot
    ON broker_position_snapshots (account_id, environment, captured_at DESC);

CREATE TABLE IF NOT EXISTS reconciliation_runs (
    run_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    status VARCHAR(24) NOT NULL CHECK (status IN ('MATCHED', 'DRIFT')),
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    discrepancy_count INTEGER NOT NULL CHECK (discrepancy_count >= 0)
);

CREATE TABLE IF NOT EXISTS reconciliation_discrepancies (
    discrepancy_id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES reconciliation_runs(run_id),
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    instrument VARCHAR(64) NOT NULL,
    discrepancy_type VARCHAR(40) NOT NULL,
    local_quantity NUMERIC(28,12) NOT NULL,
    broker_quantity NUMERIC(28,12) NOT NULL,
    status VARCHAR(16) NOT NULL CHECK (status IN ('OPEN', 'RESOLVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_reconciliation_open
    ON reconciliation_discrepancies (account_id, environment, status);


-- Source facts are append-only. Projection tables remain rebuildable/mutable.
CREATE OR REPLACE FUNCTION airbase_reject_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $airbase$
BEGIN
    RAISE EXCEPTION 'Airbase ledger table % is append-only; % is prohibited',
        TG_TABLE_NAME, TG_OP;
END;
$airbase$;

DROP TRIGGER IF EXISTS trg_fills_immutable ON fills;
CREATE TRIGGER trg_fills_immutable
    BEFORE UPDATE OR DELETE ON fills
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();

DROP TRIGGER IF EXISTS trg_position_events_immutable ON position_events;
CREATE TRIGGER trg_position_events_immutable
    BEFORE UPDATE OR DELETE ON position_events
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();

DROP TRIGGER IF EXISTS trg_account_snapshots_immutable ON account_snapshots;
CREATE TRIGGER trg_account_snapshots_immutable
    BEFORE UPDATE OR DELETE ON account_snapshots
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();

DROP TRIGGER IF EXISTS trg_broker_position_batches_immutable ON broker_position_snapshot_batches;
CREATE TRIGGER trg_broker_position_batches_immutable
    BEFORE UPDATE OR DELETE ON broker_position_snapshot_batches
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();

DROP TRIGGER IF EXISTS trg_broker_positions_immutable ON broker_position_snapshots;
CREATE TRIGGER trg_broker_positions_immutable
    BEFORE UPDATE OR DELETE ON broker_position_snapshots
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();


COMMIT;
