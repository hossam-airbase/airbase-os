"""Explicitly gated, one-shot Capital.com DEMO execution adapter.

This adapter is intentionally NOT an OutboxWorker broker. Capital's published
contract does not establish client-order idempotency or complete lookup by an
Airbase client reference. A transport timeout therefore raises an ambiguous
outcome and MUST NOT be retried automatically.
"""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
import json
from typing import Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from airbase.capital_demo import DEMO_BASE_URL, CapitalAPIError


class CapitalDemoExecutionTransport(Protocol):
    def request(self, method: str, path: str, headers: dict[str, str],
                payload: dict | None = None) -> dict:
        ...


class CapitalDemoOutcomeUnknown(CapitalAPIError):
    """The request may have reached Capital; automatic retry is forbidden."""


class CapitalDemoRejected(CapitalAPIError):
    """A definitive broker-side HTTP rejection was returned."""


@dataclass(frozen=True)
class CapitalDemoSubmission:
    deal_reference: str
    state: str = "AWAITING_CONFIRMATION"


@dataclass(frozen=True)
class CapitalDemoConfirmation:
    deal_reference: str
    deal_status: str
    status: str
    deal_id: str | None
    raw: dict


class UrllibCapitalDemoExecutionTransport:
    """DEMO-host-pinned HTTP transport; no retry and no credential logging."""

    def __init__(self, timeout_seconds: float = 10.0):
        if timeout_seconds <= 0:
            raise ValueError("HTTP timeout must be positive")
        self.timeout_seconds = timeout_seconds

    def request(self, method: str, path: str, headers: dict[str, str],
                payload: dict | None = None) -> dict:
        method = method.upper()
        if method not in {"GET", "POST", "DELETE"}:
            raise ValueError("Unsupported Capital DEMO HTTP method")
        if not path.startswith("/api/v1/") or "://" in path:
            raise ValueError("Only Capital API v1 relative paths are allowed")
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        request = Request(
            DEMO_BASE_URL + path,
            data=body,
            headers={**headers, "Accept": "application/json",
                     **({"Content-Type": "application/json"} if body is not None else {})},
            method=method,
        )
        try:
            with urlopen(request, timeout=self.timeout_seconds) as response:
                raw = response.read()
            decoded = json.loads(raw.decode("utf-8")) if raw else {}
        except HTTPError as exc:
            # A 4xx is a definitive rejection; a 5xx may follow broker-side commit.
            if 400 <= exc.code < 500:
                raise CapitalDemoRejected(f"CAPITAL_DEMO_HTTP_{exc.code}") from None
            raise CapitalDemoOutcomeUnknown("CAPITAL_DEMO_HTTP_SERVER_OUTCOME_UNKNOWN") from None
        except (URLError, TimeoutError, OSError, ValueError):
            raise CapitalDemoOutcomeUnknown("CAPITAL_DEMO_TRANSPORT_OUTCOME_UNKNOWN") from None
        if not isinstance(decoded, dict):
            raise CapitalDemoOutcomeUnknown("CAPITAL_DEMO_RESPONSE_SCHEMA_UNKNOWN")
        return decoded


class CapitalDemoExecutionAdapter:
    """Manual-gated DEMO position execution; never suitable for automatic retries."""

    def __init__(self, transport: CapitalDemoExecutionTransport, cst: str,
                 security_token: str, expected_account_id: str, *,
                 instrument_rules: dict[str, dict] | None = None,
                 enabled: bool = False):
        if not all((cst, security_token, expected_account_id)):
            raise ValueError("Capital DEMO session and account scope are required")
        if not isinstance(enabled, bool):
            raise TypeError("enabled must be a boolean")
        self.transport = transport
        self.headers = {"CST": cst, "X-SECURITY-TOKEN": security_token}
        self.expected_account_id = expected_account_id
        self.instrument_rules = dict(instrument_rules or {})
        self.enabled = enabled

    def _require_enabled(self, account_id: str, environment: str) -> None:
        if not self.enabled:
            raise PermissionError("CAPITAL_DEMO_EXECUTION_DISABLED")
        if environment != "DEMO" or account_id != self.expected_account_id:
            raise PermissionError("CAPITAL_DEMO_SCOPE_MISMATCH")

    def _verify_account_scope(self) -> None:
        session = self.transport.request("GET", "/api/v1/session", self.headers)
        accounts_response = self.transport.request("GET", "/api/v1/accounts", self.headers)
        active_id = session.get("accountId") or session.get("currentAccountId")
        accounts = accounts_response.get("accounts")
        if active_id != self.expected_account_id or not isinstance(accounts, list):
            raise PermissionError("CAPITAL_DEMO_ACTIVE_ACCOUNT_UNVERIFIED")
        matches = [item for item in accounts
                   if item.get("accountId") == self.expected_account_id]
        if len(matches) != 1 or matches[0].get("status") != "ENABLED":
            raise PermissionError("CAPITAL_DEMO_ACCOUNT_NOT_ENABLED")

    @staticmethod
    def _safe_path_identifier(value: str, field: str) -> str:
        if (not isinstance(value, str) or not value
                or any(ch not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for ch in value)):
            raise ValueError(f"Invalid {field}")
        return value

    @staticmethod
    def _positive_decimal(value, field: str) -> Decimal:
        try:
            result = Decimal(str(value))
        except (InvalidOperation, ValueError, TypeError):
            raise ValueError(f"Invalid {field}") from None
        if not result.is_finite() or result <= 0:
            raise ValueError(f"{field} must be finite and positive")
        return result

    def submit_market_position(self, order: dict) -> CapitalDemoSubmission:
        """Send exactly one market-position request; no retries or idempotency claim."""
        self._require_enabled(str(order.get("account_id", "")),
                              str(order.get("environment", "")))
        epic = order.get("epic")
        direction = order.get("direction")
        if not isinstance(epic, str) or not epic.strip():
            raise ValueError("A broker-verified instrument epic is required")
        if direction not in {"BUY", "SELL"}:
            raise ValueError("direction must be BUY or SELL")
        self._verify_account_scope()
        rules = self.instrument_rules.get(epic)
        if not isinstance(rules, dict):
            raise PermissionError("CAPITAL_DEMO_INSTRUMENT_NOT_ALLOWLISTED")
        size = self._positive_decimal(order.get("size"), "size")
        minimum = self._positive_decimal(rules.get("min_size"), "instrument min_size")
        maximum = self._positive_decimal(rules.get("max_size"), "instrument max_size")
        step = self._positive_decimal(rules.get("size_step"), "instrument size_step")
        if minimum > maximum or size < minimum or size > maximum:
            raise ValueError("size is outside the verified instrument bounds")
        if (size - minimum) % step != 0:
            raise ValueError("size does not match the verified instrument step")
        broker_size = float(size)
        if Decimal(str(broker_size)) != size:
            raise ValueError("size exceeds safe JSON numeric precision")
        payload = {"epic": epic, "direction": direction, "size": broker_size}
        # Protective parameters are intentionally excluded until instrument-
        # specific stop-distance/precision semantics are verified.
        response = self.transport.request("POST", "/api/v1/positions",
                                          self.headers, payload)
        reference = response.get("dealReference")
        if not isinstance(reference, str) or not reference:
            raise CapitalDemoOutcomeUnknown(
                "CAPITAL_DEMO_SUBMISSION_REFERENCE_MISSING")
        return CapitalDemoSubmission(reference)

    def confirm_submission(self, deal_reference: str) -> CapitalDemoConfirmation:
        if not self.enabled:
            raise PermissionError("CAPITAL_DEMO_EXECUTION_DISABLED")
        deal_reference = self._safe_path_identifier(deal_reference, "deal_reference")
        if not self.enabled:
            raise PermissionError("CAPITAL_DEMO_EXECUTION_DISABLED")
        self._verify_account_scope()
        response = self.transport.request(
            "GET", f"/api/v1/confirms/{deal_reference}", self.headers)
        status = response.get("status")
        deal_status = response.get("dealStatus")
        if not isinstance(status, str) or not isinstance(deal_status, str):
            raise CapitalDemoOutcomeUnknown(
                "CAPITAL_DEMO_CONFIRMATION_SCHEMA_INCOMPLETE")
        return CapitalDemoConfirmation(
            deal_reference=deal_reference,
            deal_status=deal_status,
            status=status,
            deal_id=response.get("dealId"),
            raw=response,
        )

    def close_entire_position(self, account_id: str, environment: str,
                              deal_id: str) -> dict:
        """Close one verified whole deal only; partial/reduce-only is unsupported."""
        self._require_enabled(account_id, environment)
        deal_id = self._safe_path_identifier(deal_id, "deal_id")
        self._verify_account_scope()
        position = self.transport.request(
            "GET", f"/api/v1/positions/{deal_id}", self.headers)
        raw_position = position.get("position") or {}
        if raw_position.get("dealId") != deal_id:
            raise CapitalDemoOutcomeUnknown("CAPITAL_DEMO_DEAL_IDENTITY_UNVERIFIED")
        size = self._positive_decimal(raw_position.get("size"), "broker position size")
        if size <= 0:
            raise ValueError("Broker position is not open")
        # Capital documents deal-level DELETE, not arbitrary partial reduce-only.
        return self.transport.request(
            "DELETE", f"/api/v1/positions/{deal_id}", self.headers)
