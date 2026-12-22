from datetime import datetime, timezone
import unittest

from sqlalchemy import create_engine, select

from airbase.firebase_authorizer import firebase_identity_metadata, operator_grants
from airbase.identity_admin import AuditedOperatorGrantController
from airbase.safety_audit import (
    AuthenticatedOperator, SafetyAuthorizationError, audit_events, audit_metadata,
)
from airbase.safety import metadata as safety_metadata


class FakeAuthorizer:
    def __init__(self, deny=None):
        self.deny = deny
        self.calls = []
    def authorize(self, credential, permission, account_id, environment):
        self.calls.append((credential, permission, account_id, environment))
        if self.deny:
            raise SafetyAuthorizationError("denied")
        return AuthenticatedOperator("admin-1", "issuer-1", "session-1")


class IdentityGrantAdministrationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        safety_metadata.create_all(self.engine)
        firebase_identity_metadata.create_all(self.engine)
        audit_metadata.create_all(self.engine)
        with self.engine.begin() as conn:
            conn.exec_driver_sql("""
                CREATE TRIGGER trg_test_audit_no_update
                BEFORE UPDATE ON risk_safety_audit_events
                BEGIN SELECT RAISE(ABORT, 'append only'); END
            """)
            conn.exec_driver_sql("""
                CREATE TRIGGER trg_test_audit_no_delete
                BEFORE DELETE ON risk_safety_audit_events
                BEGIN SELECT RAISE(ABORT, 'append only'); END
            """)
        with self.engine.begin() as conn:
            for permission in ("identity.grant.create", "identity.grant.revoke"):
                conn.execute(operator_grants.insert().values(
                    grant_id=f"admin-{permission}", issuer="issuer-1",
                    subject="admin-1", permission=permission, account_id="demo-1",
                    environment="DEMO", active=True,
                    created_at=datetime.now(timezone.utc), revoked_at=None,
                ))
        self.authorizer = FakeAuthorizer()
        self.controller = AuditedOperatorGrantController(self.engine, self.authorizer)

    def test_create_and_revoke_grant_append_audit_events(self):
        grant_id = self.controller.create_grant(
            issuer="https://securetoken.google.com/dev",
            subject="firebase-user", permission="risk.kill_switch.activate",
            account_id="demo-1", environment="DEMO", credential="admin-token",
            reason="Approved operator onboarding",
        )
        self.controller.revoke_grant(
            grant_id=grant_id, account_id="demo-1", environment="DEMO",
            credential="admin-token", reason="Operator access withdrawn",
        )
        with self.engine.connect() as conn:
            grant = conn.execute(select(operator_grants).where(
                operator_grants.c.grant_id == grant_id
            )).mappings().one()
            events = conn.execute(select(audit_events).order_by(
                audit_events.c.sequence_no
            )).mappings().all()
        self.assertFalse(grant["active"])
        self.assertIsNotNone(grant["revoked_at"])
        self.assertEqual([event["action"] for event in events], [
            "identity.grant.create", "identity.grant.revoke"
        ])
        self.assertEqual(events[1]["previous_hash"], events[0]["event_hash"])
        self.assertEqual(self.authorizer.calls[0][1], "identity.grant.create")
        self.assertEqual(self.authorizer.calls[1][1], "identity.grant.revoke")

    def test_unauthorized_admin_cannot_create_grant(self):
        controller = AuditedOperatorGrantController(
            self.engine, FakeAuthorizer(deny=True)
        )
        with self.assertRaises(SafetyAuthorizationError):
            controller.create_grant(
                issuer="issuer", subject="user", permission="some.permission",
                account_id="demo-1", environment="DEMO", credential="bad",
                reason="attempt",
            )
        with self.engine.connect() as conn:
            remaining = conn.execute(select(operator_grants)).mappings().all()
            self.assertEqual(len(remaining), 2)  # pre-existing admin grants only
            self.assertTrue(all(row["subject"] == "admin-1" for row in remaining))
            self.assertEqual(conn.execute(select(audit_events)).all(), [])

    def test_grant_scope_cannot_cross_environment(self):
        grant_id = self.controller.create_grant(
            issuer="issuer", subject="user", permission="some.permission",
            account_id="demo-1", environment="DEMO", credential="admin",
            reason="initial grant",
        )
        with self.assertRaises(SafetyAuthorizationError):
            self.controller.revoke_grant(
                grant_id=grant_id, account_id="live-1", environment="LIVE",
                credential="admin", reason="cross-scope attempt",
            )

    def test_duplicate_active_grant_is_rejected(self):
        kwargs = dict(
            issuer="issuer", subject="user", permission="some.permission",
            account_id="demo-1", environment="DEMO", credential="admin",
            reason="grant",
        )
        self.controller.create_grant(**kwargs)
        with self.assertRaisesRegex(ValueError, "ALREADY_EXISTS"):
            self.controller.create_grant(**kwargs)

    def test_audit_update_delete_is_rejected(self):
        grant_id = self.controller.create_grant(
            issuer="issuer", subject="user", permission="some.permission",
            account_id="demo-1", environment="DEMO", credential="admin",
            reason="grant",
        )
        with self.assertRaises(Exception):
            with self.engine.begin() as conn:
                conn.execute(audit_events.update().values(reason="tampered"))
        with self.assertRaises(Exception):
            with self.engine.begin() as conn:
                conn.execute(audit_events.delete())
