import unittest

from airbase.capital_demo_execution import (
    CapitalDemoExecutionAdapter,
    CapitalDemoOutcomeUnknown,
)


class FakeTransport:
    def __init__(self, responses=None, error=None):
        self.responses = list(responses or [])
        self.error = error
        self.calls = []

    def request(self, method, path, headers, payload=None):
        self.calls.append((method, path, dict(headers), payload))
        if self.error is not None and method == "POST":
            raise self.error
        if not self.responses:
            raise AssertionError("Unexpected transport call")
        return self.responses.pop(0)


def account_responses():
    return [
        {"accountId": "DEMO-ACCOUNT-1"},
        {"accounts": [{"accountId": "DEMO-ACCOUNT-1", "status": "ENABLED",
                       "accountType": "CFD"}]},
    ]


class CapitalDemoExecutionAdapterTests(unittest.TestCase):
    def make_adapter(self, transport, enabled=True):
        return CapitalDemoExecutionAdapter(
            transport, "redacted-cst", "redacted-security-token",
            "DEMO-ACCOUNT-1",
            instrument_rules={"EURUSD": {
                "min_size": "0.01", "max_size": "10", "size_step": "0.01"
            }},
            enabled=enabled,
        )

    def test_disabled_by_default_and_no_transport_call(self):
        transport = FakeTransport()
        adapter = self.make_adapter(transport, enabled=False)
        with self.assertRaisesRegex(PermissionError, "EXECUTION_DISABLED"):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
                "epic": "EURUSD", "direction": "BUY", "size": "0.01",
            })
        self.assertEqual(transport.calls, [])

    def test_live_or_wrong_account_scope_is_rejected(self):
        transport = FakeTransport()
        adapter = self.make_adapter(transport)
        with self.assertRaisesRegex(PermissionError, "SCOPE_MISMATCH"):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "LIVE",
                "epic": "EURUSD", "direction": "BUY", "size": "0.01",
            })
        self.assertEqual(transport.calls, [])

    def test_market_submit_is_single_shot_then_requires_confirmation(self):
        transport = FakeTransport(account_responses() + [
            {"dealReference": "deal-ref-001"},
        ] + account_responses() + [
            {"status": "OPEN", "dealStatus": "ACCEPTED",
             "dealId": "deal-001", "affectedDeals": [{"dealId": "deal-001"}]},
        ])
        adapter = self.make_adapter(transport)
        submission = adapter.submit_market_position({
            "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
            "epic": "EURUSD", "direction": "BUY", "size": "0.01",
        })
        self.assertEqual(submission.deal_reference, "deal-ref-001")
        self.assertEqual(submission.state, "AWAITING_CONFIRMATION")
        confirmation = adapter.confirm_submission("deal-ref-001")
        self.assertEqual(confirmation.deal_status, "ACCEPTED")
        self.assertEqual(confirmation.deal_id, "deal-001")
        self.assertEqual(
            [call[1] for call in transport.calls],
            ["/api/v1/session", "/api/v1/accounts", "/api/v1/positions",
             "/api/v1/session", "/api/v1/accounts",
             "/api/v1/confirms/deal-ref-001"],
        )

    def test_ambiguous_submit_is_not_retried(self):
        transport = FakeTransport(account_responses(),
                                  error=CapitalDemoOutcomeUnknown("ambiguous"))
        adapter = self.make_adapter(transport)
        with self.assertRaises(CapitalDemoOutcomeUnknown):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
                "epic": "EURUSD", "direction": "BUY", "size": "0.01",
            })
        self.assertEqual(
            [call[1] for call in transport.calls],
            ["/api/v1/session", "/api/v1/accounts", "/api/v1/positions"],
        )

    def test_account_mismatch_fails_before_order_mutation(self):
        transport = FakeTransport([
            {"accountId": "OTHER-ACCOUNT"},
            {"accounts": [{"accountId": "DEMO-ACCOUNT-1", "status": "ENABLED"}]},
        ])
        adapter = self.make_adapter(transport)
        with self.assertRaisesRegex(PermissionError, "ACTIVE_ACCOUNT_UNVERIFIED"):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
                "epic": "EURUSD", "direction": "BUY", "size": "0.01",
            })
        self.assertEqual(len(transport.calls), 2)


    def test_non_cfd_account_is_rejected_before_order_mutation(self):
        transport = FakeTransport([
            {"accountId": "DEMO-ACCOUNT-1"},
            {"accounts": [{"accountId": "DEMO-ACCOUNT-1",
                           "status": "ENABLED", "accountType": "SPREADBET"}]},
        ])
        adapter = self.make_adapter(transport)
        with self.assertRaisesRegex(PermissionError, "ACCOUNT_NOT_ENABLED_CFD"):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
                "epic": "EURUSD", "direction": "BUY", "size": "0.01",
            })
        self.assertEqual(len(transport.calls), 2)

    def test_close_is_deal_level_only_and_verifies_position(self):
        transport = FakeTransport(account_responses() + [
            {"position": {"dealId": "deal-001", "size": 0.01}},
            {"dealReference": "close-ref-001"},
        ])
        adapter = self.make_adapter(transport)
        result = adapter.close_entire_position(
            "DEMO-ACCOUNT-1", "DEMO", "deal-001")
        self.assertEqual(result["dealReference"], "close-ref-001")
        self.assertEqual(transport.calls[-1][0], "DELETE")
        self.assertEqual(transport.calls[-1][1], "/api/v1/positions/deal-001")

    def test_close_rejects_unverified_deal_identity(self):
        transport = FakeTransport(account_responses() + [
            {"position": {"dealId": "different-deal", "size": 0.01}},
        ])
        adapter = self.make_adapter(transport)
        with self.assertRaises(CapitalDemoOutcomeUnknown):
            adapter.close_entire_position(
                "DEMO-ACCOUNT-1", "DEMO", "deal-001")
        self.assertEqual(len(transport.calls), 3)
        self.assertTrue(all(call[0] != "DELETE" for call in transport.calls))

    def test_precision_and_invalid_size_fail_closed(self):
        transport = FakeTransport(account_responses())
        adapter = self.make_adapter(transport)
        adapter.instrument_rules["EURUSD"] = {
            "min_size": "0.0000000000000000001",
            "max_size": "1",
            "size_step": "0.0000000000000000001",
        }
        with self.assertRaisesRegex(ValueError, "safe JSON numeric precision"):
            adapter.submit_market_position({
                "account_id": "DEMO-ACCOUNT-1", "environment": "DEMO",
                "epic": "EURUSD", "direction": "BUY",
                "size": "0.1234567890123456789",
            })
        self.assertEqual(len(transport.calls), 2)

    def test_broker_identifiers_cannot_inject_api_path_segments(self):
        transport = FakeTransport()
        adapter = self.make_adapter(transport)
        with self.assertRaisesRegex(ValueError, "Invalid deal_reference"):
            adapter.confirm_submission("../positions")
        with self.assertRaisesRegex(ValueError, "Invalid deal_id"):
            adapter.close_entire_position(
                "DEMO-ACCOUNT-1", "DEMO", "../positions")
        self.assertEqual(transport.calls, [])


if __name__ == "__main__":
    unittest.main()
