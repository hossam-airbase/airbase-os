from datetime import datetime, timezone
import unittest

from sqlalchemy import create_engine, select

from airbase.firebase_authorizer import (
    FirebaseProjectConfig, firebase_identity_metadata, operator_grants,
)
from airbase.identity_admin import (
    FirstAdminBootstrap, identity_bootstrap_metadata, identity_bootstrap_state,
)
from airbase.safety import metadata as safety_metadata
from airbase.safety_audit import (
    SafetyAuthorizationError, audit_events, audit_metadata,
)


PROJECT = FirebaseProjectConfig("airbase-dev")


class FakeTokenVerifier:
    def __init__(self, claims=None):
        self.claims = claims or {
            "iss": PROJECT.issuer, "aud": "airbase-dev",
            "sub": "owner-uid", "uid": "owner-uid",
            "auth_time": int(datetime.now(timezone.utc).timestamp()),
        }
    def verify(self, token):
        if token != "valid-firebase-token":
            raise ValueError("invalid token")
        return self.claims


class FirstAdminBootstrapTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        safety_metadata.create_all(self.engine)
        firebase_identity_metadata.create_all(self.engine)
        audit_metadata.create_all(self.engine)
        identity_bootstrap_metadata.create_all(self.engine)
        self.bootstrap = FirstAdminBootstrap(
            self.engine, PROJECT, FakeTokenVerifier(), "x" * 48
        )

    def test_first_admin_bootstrap_is_one_time_and_audited(self):
        ids = self.bootstrap.bootstrap_first_admin(
            firebase_id_token="valid-firebase-token", supplied_secret="x" * 48,
            account_id="demo-1", environment="DEMO", reason="Owner bootstrap",
        )
        self.assertEqual(len(ids), 4)
        with self.engine.connect() as conn:
            grants = conn.execute(select(operator_grants)).mappings().all()
            events = conn.execute(select(audit_events)).mappings().all()
            marker = conn.execute(select(identity_bootstrap_state)).mappings().one()
        self.assertEqual(len(grants), 4)
        self.assertEqual(len(events), 4)
        self.assertEqual(marker["subject"], "owner-uid")
        self.assertTrue(all(row["account_id"] == "demo-1" for row in grants))
        self.assertTrue(all(row["environment"] == "DEMO" for row in grants))
        with self.assertRaisesRegex(ValueError, "ALREADY_CONSUMED"):
            self.bootstrap.bootstrap_first_admin(
                firebase_id_token="valid-firebase-token", supplied_secret="x" * 48,
                account_id="demo-1", environment="DEMO", reason="repeat",
            )

    def test_bootstrap_marker_is_immutable(self):
        self.bootstrap.bootstrap_first_admin(
            firebase_id_token="valid-firebase-token", supplied_secret="x" * 48,
            account_id="demo-1", environment="DEMO", reason="Owner bootstrap",
        )
        with self.assertRaises(Exception):
            with self.engine.begin() as conn:
                conn.execute(identity_bootstrap_state.update().values(subject="tampered"))
        with self.assertRaises(Exception):
            with self.engine.begin() as conn:
                conn.execute(identity_bootstrap_state.delete())

    def test_wrong_bootstrap_secret_does_not_consume_bootstrap(self):
        with self.assertRaisesRegex(SafetyAuthorizationError, "SECRET_INVALID"):
            self.bootstrap.bootstrap_first_admin(
                firebase_id_token="valid-firebase-token", supplied_secret="wrong",
                account_id="demo-1", environment="DEMO", reason="attempt",
            )
        with self.engine.connect() as conn:
            self.assertEqual(conn.execute(select(identity_bootstrap_state)).all(), [])
            self.assertEqual(conn.execute(select(operator_grants)).all(), [])

    def test_wrong_firebase_project_is_rejected(self):
        verifier = FakeTokenVerifier({
            "iss": "https://securetoken.google.com/attacker",
            "sub": "owner-uid", "auth_time": 1,
        })
        bootstrap = FirstAdminBootstrap(
            self.engine, PROJECT, verifier, "y" * 48
        )
        with self.assertRaisesRegex(SafetyAuthorizationError, "CLAIMS_INVALID"):
            bootstrap.bootstrap_first_admin(
                firebase_id_token="valid-firebase-token", supplied_secret="y" * 48,
                account_id="demo-1", environment="DEMO", reason="attempt",
            )
        with self.engine.connect() as conn:
            self.assertEqual(conn.execute(select(identity_bootstrap_state)).all(), [])

    def test_live_and_demo_bootstrap_scope_is_explicit(self):
        with self.assertRaises(ValueError):
            self.bootstrap.bootstrap_first_admin(
                firebase_id_token="valid-firebase-token", supplied_secret="x" * 48,
                account_id="live-1", environment="PRODUCTION", reason="invalid",
            )


if __name__ == "__main__":
    unittest.main()
