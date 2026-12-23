-- TDP-003 follow-up: immutable correction instructions for broker fill facts.
BEGIN;
CREATE TABLE IF NOT EXISTS fill_corrections (
    correction_id UUID PRIMARY KEY,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    instrument VARCHAR(64) NOT NULL,
    original_broker_fill_id VARCHAR(160) NOT NULL,
    broker_correction_id VARCHAR(160) NOT NULL,
    action VARCHAR(12) NOT NULL CHECK (action IN ('VOID', 'REPLACE')),
    replacement_direction VARCHAR(8),
    replacement_quantity NUMERIC(28,12),
    replacement_price NUMERIC(28,12),
    replacement_commission NUMERIC(28,12),
    reason TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_fill_correction_reference
        UNIQUE (account_id, environment, broker_correction_id),
    CONSTRAINT uq_fill_single_effective_correction
        UNIQUE (account_id, environment, original_broker_fill_id),
    CONSTRAINT ck_fill_correction_replacement CHECK (
        (action = 'VOID' AND replacement_direction IS NULL
            AND replacement_quantity IS NULL AND replacement_price IS NULL
            AND replacement_commission IS NULL)
        OR
        (action = 'REPLACE' AND replacement_direction IN ('BUY', 'SELL')
            AND replacement_quantity > 0 AND replacement_price > 0
            AND replacement_commission >= 0)
    ),
    CONSTRAINT fk_fill_correction_original
        FOREIGN KEY (account_id, environment, original_broker_fill_id)
        REFERENCES fills(account_id, environment, broker_fill_id)
);

DROP TRIGGER IF EXISTS trg_fill_corrections_immutable ON fill_corrections;
CREATE TRIGGER trg_fill_corrections_immutable
    BEFORE UPDATE OR DELETE ON fill_corrections
    FOR EACH ROW EXECUTE FUNCTION airbase_reject_ledger_mutation();
COMMIT;
