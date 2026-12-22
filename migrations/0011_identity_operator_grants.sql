-- Airbase-owned, account-scoped operator grants.
-- Firebase authenticates the principal; this table is the authorization source.
CREATE TABLE IF NOT EXISTS identity_operator_grants (
    grant_id VARCHAR(36) PRIMARY KEY,
    issuer VARCHAR(256) NOT NULL,
    subject VARCHAR(256) NOT NULL,
    permission VARCHAR(128) NOT NULL,
    account_id VARCHAR(128) NOT NULL,
    environment VARCHAR(16) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS ix_identity_operator_grants_lookup
    ON identity_operator_grants
       (issuer, subject, permission, account_id, environment)
    WHERE active = TRUE AND revoked_at IS NULL;

-- The application DB role should have SELECT for request-time authorization.
-- Grant creation/revocation belongs to a separately authorized administrative
-- service/role and must be recorded in the immutable safety audit.
