"""PostgreSQL integration coverage; enabled by CI's PostgreSQL service."""
import os
import unittest
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

POSTGRES_URL = os.getenv("AIRBASE_TEST_POSTGRES_URL")


@unittest.skipUnless(POSTGRES_URL, "PostgreSQL integration service is not configured")
class PostgreSQLPersistenceTests(unittest.TestCase):
    def test_migration_and_transactional_idempotency(self):
        import psycopg

        conninfo = POSTGRES_URL.replace("postgresql+psycopg://", "postgresql://")
        migration = (
            Path(__file__).parents[1] / "migrations" /
            "0001_tdp001_phase2_postgresql.sql"
        ).read_text(encoding="utf-8")
        with psycopg.connect(conninfo, autocommit=True) as connection:
            connection.execute(migration, prepare=False)

        from airbase.database import IdempotencyConflict, OrderRepository
        from airbase.domain import Direction, Environment, TradeIntent

        repository = OrderRepository(POSTGRES_URL)
        account = f"SIM-{uuid4()}"
        key = uuid4()
        intent = TradeIntent(
            account_id=account,
            environment=Environment.DEMO,
            instrument="EURUSD",
            direction=Direction.BUY,
            quantity=Decimal("0.10"),
            idempotency_key=key,
        )
        try:
            first, created = repository.create_or_get(intent, "SUBMISSION_PENDING")
            replay, replay_created = repository.create_or_get(intent, "SUBMISSION_PENDING")
            self.assertTrue(created)
            self.assertFalse(replay_created)
            self.assertEqual(first["order_id"], replay["order_id"])
            self.assertEqual(len(repository.pending_outbox()), 1)

            changed = TradeIntent(
                account_id=account,
                environment=Environment.DEMO,
                instrument="EURUSD",
                direction=Direction.BUY,
                quantity=Decimal("0.20"),
                idempotency_key=key,
            )
            with self.assertRaises(IdempotencyConflict):
                repository.create_or_get(changed, "SUBMISSION_PENDING")
        finally:
            repository.close()


if __name__ == "__main__":
    unittest.main()
