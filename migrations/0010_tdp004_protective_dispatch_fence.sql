-- TDP-004: one-way dispatch authorization for protective exits.
BEGIN;
CREATE TABLE IF NOT EXISTS risk_protective_exit_fences (
 account_id VARCHAR(128) NOT NULL,
 environment VARCHAR(16) NOT NULL,
 idempotency_key UUID NOT NULL,
 order_id UUID NOT NULL,
 decision VARCHAR(16) NOT NULL CHECK(decision IN ('AUTHORIZED')),
 decided_at TIMESTAMPTZ NOT NULL,
 PRIMARY KEY(account_id,environment,idempotency_key)
);
CREATE INDEX IF NOT EXISTS ix_protective_exit_fence_order
 ON risk_protective_exit_fences(account_id,environment,order_id);
COMMIT;
