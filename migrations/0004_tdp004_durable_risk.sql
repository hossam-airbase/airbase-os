BEGIN;
CREATE TABLE IF NOT EXISTS risk_account_locks (
 account_id VARCHAR(128) NOT NULL, environment VARCHAR(16) NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(account_id,environment));
CREATE TABLE IF NOT EXISTS risk_kill_switches (
 account_id VARCHAR(128) NOT NULL, environment VARCHAR(16) NOT NULL,
 active VARCHAR(5) NOT NULL CHECK(active IN ('true','false')),
 reason VARCHAR(1000) NOT NULL, updated_at TIMESTAMPTZ NOT NULL,
 updated_by VARCHAR(128) NOT NULL, PRIMARY KEY(account_id,environment));
CREATE TABLE IF NOT EXISTS risk_exposure_reservations (
 reservation_id UUID PRIMARY KEY, account_id VARCHAR(128) NOT NULL,
 environment VARCHAR(16) NOT NULL, instrument VARCHAR(64) NOT NULL,
 idempotency_key UUID NOT NULL, notional NUMERIC(28,12) NOT NULL CHECK(notional>0),
 status VARCHAR(16) NOT NULL CHECK(status IN ('ACTIVE','RELEASED','CONSUMED','EXPIRED')),
 expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL,
 CONSTRAINT uq_risk_reservation_idempotency UNIQUE(account_id,environment,idempotency_key));
CREATE INDEX IF NOT EXISTS ix_risk_reservations_active
 ON risk_exposure_reservations(account_id,environment,expires_at) WHERE status='ACTIVE';
COMMIT;
