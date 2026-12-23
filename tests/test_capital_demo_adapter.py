import unittest

from airbase.capital_demo import (
    CapitalAPIError, CapitalDemoTruthAdapter, UrllibCapitalTransport,
)


class FakeTransport:
    def __init__(self):
        self.calls = []
        self.responses = {
            "/api/v1/session": {
                "accountId": "demo-account",
                "accountInfo": {"balance": 10000, "profitLoss": -12, "available": 9000},
                "currencyIsoCode": "USD",
            },
            "/api/v1/accounts": {"accounts": [{
                "accountId": "demo-account", "status": "ENABLED",
                "accountType": "CFD", "currency": "USD",
            }]},
            "/api/v1/accounts/preferences": {"hedgingMode": False},
            "/api/v1/positions": {"positions": [{
                "position": {
                    "dealId": "deal-1", "direction": "BUY", "size": 0.5,
                    "level": 2000, "currency": "USD", "contractSize": 1,
                },
                "market": {"epic": "GOLD"},
            }]},
            "/api/v1/workingorders": {"workingOrders": []},
            "/api/v1/history/activity": {"activities": []},
            "/api/v1/history/transactions": {"transactions": []},
        }

    def get(self, path, headers, params=None):
        self.calls.append((path, headers, params))
        return self.responses[path]


class CapitalDemoAdapterTests(unittest.TestCase):
    def test_demo_transport_rejects_live_host(self):
        with self.assertRaises(ValueError):
            UrllibCapitalTransport("https://api-capital.backend-capital.com")

    def test_adapter_verifies_account_and_returns_explicit_incomplete_coverage(self):
        transport = FakeTransport()
        adapter = CapitalDemoTruthAdapter(
            transport, "secret-cst", "secret-security", "demo-account"
        )
        metadata = adapter.verify_demo_account()
        self.assertEqual(metadata["environment"], "DEMO")
        self.assertFalse(metadata["hedging_mode"])
        truth = adapter.fetch_account_truth("demo-account", "DEMO")
        self.assertEqual(truth.positions[0]["net_quantity"], "0.5")
        self.assertEqual(truth.positions[0]["broker_deal_id"], "deal-1")
        self.assertTrue(truth.positions_complete)
        self.assertFalse(truth.orders_complete)
        self.assertFalse(truth.fills_complete)
        self.assertFalse(adapter.last_coverage.fills_complete)
        self.assertTrue(all(call[1]["CST"] == "secret-cst" for call in transport.calls))

    def test_adapter_rejects_active_account_mismatch(self):
        transport = FakeTransport()
        transport.responses["/api/v1/session"]["accountId"] = "other"
        adapter = CapitalDemoTruthAdapter(transport, "cst", "security", "demo-account")
        with self.assertRaisesRegex(CapitalAPIError, "ACCOUNT_ID_MISMATCH"):
            adapter.verify_demo_account()

    def test_adapter_rejects_non_demo_scope(self):
        adapter = CapitalDemoTruthAdapter(FakeTransport(), "cst", "security", "demo-account")
        with self.assertRaisesRegex(CapitalAPIError, "SCOPE_MISMATCH"):
            adapter.fetch_account_truth("demo-account", "LIVE")

    def test_adapter_never_submits_or_closes_positions(self):
        adapter = CapitalDemoTruthAdapter(FakeTransport(), "cst", "security", "demo-account")
        with self.assertRaisesRegex(NotImplementedError, "CLOSE_DISABLED"):
            adapter.close_position("deal-1")


if __name__ == "__main__":
    unittest.main()
