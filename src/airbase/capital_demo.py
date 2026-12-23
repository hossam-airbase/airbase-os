"""Read-only Capital.com DEMO truth adapter.

The adapter deliberately does not claim complete order/fill history: Capital's
public REST history endpoints expose bounded activity/transaction windows and
do not document a complete cursor-consistent fill ledger or a client-order-ID
lookup. Such data cannot safely settle reservations in BrokerTruthReconciler.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
import json
from typing import Protocol
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from airbase.broker_truth import BrokerAccountTruth


DEMO_BASE_URL = "https://demo-api-capital.backend-capital.com"


class CapitalTransport(Protocol):
    def get(self, path: str, headers: dict[str, str],
            params: dict[str, str] | None = None) -> dict:
        ...


class CapitalAPIError(RuntimeError):
    pass


class UrllibCapitalTransport:
    """Small synchronous REST transport; never logs credentials or response headers."""

    def __init__(self, base_url: str = DEMO_BASE_URL, timeout_seconds: float = 10.0):
        if base_url.rstrip("/") != DEMO_BASE_URL:
            raise ValueError("Capital DEMO adapter refuses non-DEMO API hosts.")
        if timeout_seconds <= 0:
            raise ValueError("HTTP timeout must be positive.")
        self.base_url = DEMO_BASE_URL
        self.timeout_seconds = timeout_seconds

    def get(self, path: str, headers: dict[str, str],
            params: dict[str, str] | None = None) -> dict:
        if not path.startswith("/api/v1/") or "://" in path:
            raise ValueError("Only Capital API v1 relative paths are allowed.")
        query = "?" + urlencode(params) if params else ""
        request = Request(
            self.base_url + path + query,
            headers={**headers, "Accept": "application/json"},
            method="GET",
        )
        try:
            with urlopen(request, timeout=self.timeout_seconds) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, ValueError) as exc:
            raise CapitalAPIError("CAPITAL_DEMO_READ_FAILED") from exc
        if not isinstance(payload, dict):
            raise CapitalAPIError("CAPITAL_DEMO_INVALID_JSON_OBJECT")
        return payload


@dataclass(frozen=True)
class CapitalDemoSnapshotCoverage:
    positions_complete: bool
    open_orders_complete: bool
    activity_window_complete: bool
    transactions_window_complete: bool
    fills_complete: bool
    order_history_complete: bool


class CapitalDemoTruthAdapter:
    """Fetch broker account truth from Capital's DEMO host only."""

    def __init__(self, transport: CapitalTransport, cst: str,
                 security_token: str, expected_account_id: str):
        if not all((cst, security_token, expected_account_id)):
            raise ValueError("Capital session tokens and expected account ID are required.")
        self.transport = transport
        self.expected_account_id = expected_account_id
        self.headers = {"CST": cst, "X-SECURITY-TOKEN": security_token}
        self._account: dict | None = None
        self._session: dict | None = None
        self.last_coverage: CapitalDemoSnapshotCoverage | None = None

    def verify_demo_account(self) -> dict:
        session = self.transport.get("/api/v1/session", self.headers)
        accounts_response = self.transport.get("/api/v1/accounts", self.headers)
        current_id = session.get("accountId") or session.get("currentAccountId")
        if current_id != self.expected_account_id:
            raise CapitalAPIError("CAPITAL_ACTIVE_ACCOUNT_ID_MISMATCH")
        accounts = accounts_response.get("accounts")
        if not isinstance(accounts, list):
            raise CapitalAPIError("CAPITAL_ACCOUNTS_RESPONSE_INCOMPLETE")
        matches = [a for a in accounts if a.get("accountId") == self.expected_account_id]
        if len(matches) != 1 or matches[0].get("status") != "ENABLED":
            raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_UNIQUELY_ENABLED")
        self._session, self._account = session, matches[0]
        preferences = self.transport.get("/api/v1/accounts/preferences", self.headers)
        return {
            "account_id": self.expected_account_id,
            "environment": "DEMO",
            "currency": matches[0].get("currency"),
            "account_type": matches[0].get("accountType"),
            "hedging_mode": preferences.get("hedgingMode"),
        }

    def fetch_account_truth(self, account_id: str,
                            environment: str) -> BrokerAccountTruth:
        if environment != "DEMO" or account_id != self.expected_account_id:
            raise CapitalAPIError("CAPITAL_DEMO_SCOPE_MISMATCH")
        if self._account is None:
            self.verify_demo_account()

        positions_response = self.transport.get("/api/v1/positions", self.headers)
        working_orders_response = self.transport.get("/api/v1/workingorders", self.headers)
        activity_response = self.transport.get(
            "/api/v1/history/activity", self.headers,
            {"lastPeriod": "86400", "detailed": "true"},
        )
        transactions_response = self.transport.get(
            "/api/v1/history/transactions", self.headers, {"lastPeriod": "86400"},
        )
        raw_positions = positions_response.get("positions")
        raw_orders = working_orders_response.get("workingOrders")
        raw_activities = activity_response.get("activities")
        raw_transactions = transactions_response.get("transactions")
        if not all(isinstance(x, list) for x in (
            raw_positions, raw_orders, raw_activities, raw_transactions
        )):
            raise CapitalAPIError("CAPITAL_DEMO_TRUTH_RESPONSE_INCOMPLETE")

        positions = []
        for item in raw_positions:
            position = item.get("position") or {}
            market = item.get("market") or {}
            direction, size = position.get("direction"), position.get("size")
            if (not position.get("dealId") or not market.get("epic")
                    or direction not in ("BUY", "SELL") or size is None):
                raise CapitalAPIError("CAPITAL_DEMO_POSITION_SCHEMA_UNRECOGNIZED")
            quantity = Decimal(str(size)) * (1 if direction == "BUY" else -1)
            positions.append({
                "instrument": market["epic"],
                "net_quantity": str(quantity),
                "average_entry_price": str(position.get("level", "0")),
                "broker_deal_id": position["dealId"],
                "currency": position.get("currency"),
                "contract_size": position.get("contractSize"),
                "direction": direction,
                "size": str(size),
            })

        # Keep source facts, but do not fabricate OMS client IDs or fill IDs.
        orders = [{
            "account_id": account_id, "environment": "DEMO",
            "broker_order_id": (item.get("workingOrder") or {}).get("dealId"),
            "status": "OPEN", "raw": item,
        } for item in raw_orders]
        orders.extend({
            "account_id": account_id, "environment": "DEMO",
            "broker_order_id": item.get("dealId"),
            "status": str(item.get("status", "UNKNOWN")).upper(), "raw": item,
        } for item in raw_activities)

        account_info = (self._session or {}).get("accountInfo") or {}
        balance = Decimal(str(account_info.get("balance", 0)))
        profit_loss = Decimal(str(account_info.get("profitLoss", 0)))
        self.last_coverage = CapitalDemoSnapshotCoverage(
            positions_complete=True,
            open_orders_complete=True,
            activity_window_complete=False,
            transactions_window_complete=False,
            fills_complete=False,
            order_history_complete=False,
        )
        return BrokerAccountTruth(
            account_id=account_id, environment="DEMO",
            captured_at=datetime.now(timezone.utc),
            orders=orders, fills=[], positions=positions,
            currency=str((self._account or {}).get("currency") or
                         (self._session or {}).get("currencyIsoCode") or ""),
            balance=balance, equity=balance + profit_loss,
            available_funds=Decimal(str(account_info.get("available", 0))),
            margin_used=Decimal("0"),
            orders_complete=False, fills_complete=False, positions_complete=True,
        )

    def close_position(self, deal_id: str) -> dict:
        """Disabled until controlled DEMO close/recovery acceptance tests pass."""
        raise NotImplementedError(
            "CAPITAL_DEMO_CLOSE_DISABLED_PENDING_REDUCE_ONLY_ACCEPTANCE_TESTS"
        )
