-- TDP-004: distinguish expired/inactive reservation blocks from kill-switch blocks.
BEGIN;
ALTER TABLE risk_dispatch_fences ALTER COLUMN decision TYPE VARCHAR(32);
ALTER TABLE risk_dispatch_fences
 DROP CONSTRAINT IF EXISTS risk_dispatch_fences_decision_check;
ALTER TABLE risk_dispatch_fences
 ADD CONSTRAINT risk_dispatch_fences_decision_check
 CHECK(decision IN ('AUTHORIZED','BLOCKED','BLOCKED_RESERVATION'));
COMMIT;
