-- Identity grants are mutable state; every mutation is paired with an immutable
-- hash-chained risk_safety_audit_events row in the same transaction.
-- Request-time API role: SELECT only on identity_operator_grants.
-- Grant administration role: SELECT/INSERT/UPDATE on identity_operator_grants,
-- INSERT on risk_safety_audit_events, and only the minimum required lock access.
-- Neither role receives UPDATE/DELETE/TRUNCATE on risk_safety_audit_events.
-- Bootstrap the first identity.grant.create/revoke administrator out-of-band
-- using a reviewed one-time operator provisioning procedure. Do not self-grant
-- from a public sign-up or a client-supplied Firebase custom claim.
BEGIN;
CREATE INDEX IF NOT EXISTS ix_identity_operator_grants_subject_scope
    ON identity_operator_grants (issuer, subject, account_id, environment)
    WHERE active = TRUE AND revoked_at IS NULL;
COMMIT;
