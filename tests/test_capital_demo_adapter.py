import pytest

from airbase.capital_demo import (
    CapitalAPIError, CapitalDemoTruthAdapter, DEMO_BASE_URL,
    UrllibCapitalTransport,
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


def test_demo_transport_rejects_live_host():
    with pytest.raises(ValueError):
        UrllibCapitalTransport("https://api-capital.backend-capital.com")


def test_adapter_verifies_active_enabled_account_and_demo_scope():
    transport = FakeTransport()
    adapter = CapitalDemoTruthAdapter(
        transport, "secret-cst", "secret-security", "demo-account"
    )
    metadata = adapter.verify_demo_account()
    assert metadata["environment"] == "DEMO"
    assert metadata["hedging_mode"] is False
    truth = adapter.fetch_account_truth("demo-account", "DEMO")
    assert truth.positions[0]["net_quantity"] == "0.5"
    assert truth.positions[0]["broker_deal_id"] == "deal-1"
    assert truth.positions_complete is True
    assert truth.orders_complete is False
    assert truth.fills_complete is False
    assert adapter.last_coverage.fills_complete is False
    assert all(call[1]["CST"] == "secret-cst" for call in transport.calls)


def test_adapter_rejects_active_account_mismatch():
    transport = FakeTransport()
    transport.responses["/api/v1/session"]["accountId"] = "other"
    adapter = CapitalDemoTruthAdapter(transport, "cst", "security", "demo-account")
    with pytest.raises(CapitalAPIError, match="ACCOUNT_ID_MISMATCH"):
        adapter.verify_demo_account()


def test_adapter_rejects_non_demo_scope():
    adapter = CapitalDemoTruthAdapter(FakeTransport(), "cst", "security", "demo-account")
    with pytest.raises(CapitalAPIError, match="SCOPE_MISMATCH"):
        adapter.fetch_account_truth("demo-account", "LIVE")


def test_adapter_never_submits_or_closes_positions():
    adapter = CapitalDemoTruthAdapter(FakeTransport(), "cst", "security", "demo-account")
    with pytest.raises(NotImplementedError, match="CLOSE_DISABLED"):
        adapter.close_position("deal-1")
