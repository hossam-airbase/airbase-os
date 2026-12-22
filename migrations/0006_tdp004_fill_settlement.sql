-- TDP-004: link reservations to OMS orders and preserve fill-backed holds.
BEGIN;
ALTER TABLE risk_exposure_reservations ADD COLUMN IF NOT EXISTS order_id UUID;
ALTER TABLE risk_exposure_reservations ALTER COLUMN status TYPE VARCHAR(40);
ALTER TABLE risk_exposure_reservations
 DROP CONSTRAINT IF EXISTS risk_exposure_reservations_status_check;
ALTER TABLE risk_exposure_reservations
 ADD CONSTRAINT risk_exposure_reservations_status_check
 CHECK(status IN ('ACTIVE','SUBMITTING','PARTIALLY_FILLED',
                  'SETTLED_PENDING_RECONCILIATION','SETTLEMENT_EXCEPTION','RELEASED','CONSUMED','EXPIRED'));
CREATE INDEX IF NOT EXISTS ix_risk_reservation_order
 ON risk_exposure_reservations(account_id,environment,order_id);
CREATE TABLE IF NOT EXISTS risk_reservation_settlements (
 settlement_id UUID PRIMARY KEY,
 account_id VARCHAR(128) NOT NULL,
 environment VARCHAR(16) NOT NULL,
 order_id UUID NOT NULL,
 broker_fill_id VARCHAR(160) NOT NULL,
 fill_notional NUMERIC(28,12) NOT NULL CHECK(fill_notional > 0),
 recorded_at TIMESTAMPTZ NOT NULL,
 CONSTRAINT uq_risk_reservation_fill_settlement
 UNIQUE(account_id,environment,broker_fill_id)
);
CREATE INDEX IF NOT EXISTS ix_risk_reservation_settlement_order
 ON risk_reservation_settlements(order_id);
COMMIT;
