import tempfile
import unittest
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from airbase.capital_demo_execution import CapitalDemoConfirmation
from airbase.capital_demo_lifecycle import CapitalDemoLifecycleReconciler
from airbase.database import OrderRepository
from airbase.domain import Direction, Environment, TradeIntent
from airbase.order_lifecycle import OrderLifecycleJournal


class FakeConfirmationAdapter:
    def __init__(self, confirmation):
        self.confirmation = confirmation
        self.references = []

    def confirm_submission(self, reference):
        self.references.append(reference)
        return self.confirmation


class CapitalDemoLifecycleReconcilerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.repository = OrderRepository(
            f"sqlite+pysqlite:///{Path(self.tmp.name) / 'lifecycle.db'}")
        self.journal = OrderLifecycleJournal(self.repository.engine)
        self.intent = TradeIntent(
            account_id="DEMO-RECONCILE-ACCOUNT", environment=Environment.DEMO,
            instrument="EURUSD", direction=Direction.BUY,
            quantity=Decimal("0.01"), idempotency_key=uuid4(),
        )
        self.order, _ = self.repository.create_or_get(
            self.intent, "SUBMISSION_PENDING")

    def tearDown(self):
        self.repository.close()
        self.tmp.cleanup()

    def reconciler(self, *, status="OPEN", deal_status="ACCEPTED",
                   deal_id="broker-deal-1", affected=None):
        raw = {"affectedDeals": affected or []}
        confirmation = CapitalDemoConfirmation(
            deal_reference="deal-ref-1", deal_status=deal_status,
            status=status, deal_id=deal_id, raw=raw,
        )
        adapter = FakeConfirmationAdapter(confirmation)
        return CapitalDemoLifecycleReconciler(self.repository, adapter), adapter

    def test_accepted_confirmation_updates_order_and_journal(self):
        service, adapter = self.reconciler()
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id=self.intent.account_id, environment="DEMO",
        )
        self.assertEqual(result.outcome, "ACCEPTED")
        self.assertEqual(result.broker_deal_id, "broker-deal-1")
        order = self.repository.get_order(self.order["order_id"])
        self.assertEqual(order["status"], "ACCEPTED")
        self.assertEqual(order["broker_order_id"], "broker-deal-1")
        events = self.journal.events(self.order["order_id"])
        self.assertEqual(events[-1]["event_type"], "CAPITAL_DEMO_ORDER_ACCEPTED")
        self.assertEqual(adapter.references, ["deal-ref-1"])

    def test_rejected_confirmation_is_terminal_and_journaled(self):
        service, _ = self.reconciler(status="REJECTED", deal_status="REJECTED",
                                     deal_id=None)
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id=self.intent.account_id, environment="DEMO",
        )
        self.assertEqual(result.outcome, "REJECTED")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "REJECTED_BROKER")

    def test_missing_deal_id_and_nonterminal_confirmation_remain_unresolved(self):
        service, _ = self.reconciler(deal_id=None)
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id=self.intent.account_id, environment="DEMO",
        )
        self.assertEqual(result.outcome, "UNRESOLVED")
        self.assertEqual(result.reason, "BROKER_DEAL_ID_MISSING")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "SUBMISSION_PENDING")

        service, _ = self.reconciler(status="PENDING", deal_status="PENDING")
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id=self.intent.account_id, environment="DEMO",
        )
        self.assertEqual(result.outcome, "UNRESOLVED")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "SUBMISSION_PENDING")

    def test_scope_mismatch_never_calls_broker(self):
        service, adapter = self.reconciler()
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id="OTHER-ACCOUNT", environment="DEMO",
        )
        self.assertEqual(result.reason, "ORDER_SCOPE_MISMATCH")
        self.assertEqual(adapter.references, [])

    def test_multiple_affected_deals_require_manual_reconciliation(self):
        service, _ = self.reconciler(affected=[
            {"dealId": "deal-a"}, {"dealId": "deal-b"},
        ])
        result = service.reconcile_submission(
            self.order["order_id"], "deal-ref-1",
            account_id=self.intent.account_id, environment="DEMO",
        )
        self.assertEqual(result.reason, "MULTIPLE_AFFECTED_DEALS")
        self.assertEqual(self.repository.get_order(
            self.order["order_id"])["status"], "SUBMISSION_PENDING")


if __name__ == "__main__":
    unittest.main()
