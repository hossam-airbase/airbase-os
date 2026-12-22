-- TDP-004: durable pre-dispatch kill-switch decisions.
BEGIN;
CREATE TABLE IF NOT EXISTS risk_dispatch_fences (
 account_id VARCHAR(128) NOT NULL,
 environment VARCHAR(16) NOT NULL,
 idempotency_key UUID NOT NULL,
 decision VARCHAR(16) NOT NULL CHECK(decision IN ('AUTHORIZED','BLOCKED')),
 decided_at TIMESTAMPTZ NOT NULL,
 reason VARCHAR(1000) NOT NULL,
 PRIMARY KEY(account_id,environment,idempotency_key)
);
COMMIT;
