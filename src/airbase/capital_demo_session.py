"""Capital.com DEMO authentication and account discovery.

This module owns session creation and token lifecycle only. It never submits
orders. All endpoints are pinned to the official DEMO host.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from threading import RLock
from typing import Any, Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import json

from airbase.capital_demo import DEMO_BASE_URL, CapitalAPIError


@dataclass(frozen=True)
class CapitalDemoCredentials:
    api_key: str
    identifier: str
    api_password: str

    def __post_init__(self) -> None:
        if not all((self.api_key.strip(), self.identifier.strip(),
                    self.api_password.strip())):
            raise ValueError("Capital DEMO credentials must be non-empty")


@dataclass(frozen=True)
class CapitalDemoAccount:
    account_id: str
    account_type: str
    status: str
    currency: str | None


@dataclass(frozen=True)
class CapitalDemoSession:
    cst: str
    security_token: str
    active_account_id: str | None
    created_at: datetime
    last_activity_at: datetime


@dataclass(frozen=True)
class CapitalDemoHTTPResponse:
    status_code: int
    headers: dict[str, str]
    payload: dict[str, Any]


class CapitalDemoSessionTransport(Protocol):
    def request(self, method: str, path: str, headers: dict[str, str],
                payload: dict[str, Any] | None = None) -> CapitalDemoHTTPResponse:
        ...


class UrllibCapitalDemoSessionTransport:
    """Synchronous transport pinned to DEMO; errors never include secrets."""

    def __init__(self, timeout_seconds: float = 10.0):
        if timeout_seconds <= 0:
            raise ValueError("HTTP timeout must be positive")
        self.timeout_seconds = timeout_seconds

    def request(self, method: str, path: str, headers: dict[str, str],
                payload: dict[str, Any] | None = None) -> CapitalDemoHTTPResponse:
        method = method.upper()
        if method not in {"GET", "POST", "PUT", "DELETE"}:
            raise ValueError("Unsupported Capital DEMO HTTP method")
        if not path.startswith("/api/v1/") or "://" in path:
            raise ValueError("Only Capital API v1 relative paths are allowed")
        body = None if payload is None else json.dumps(payload).encode("utf-8")
        request = Request(
            DEMO_BASE_URL + path,
            data=body,
            headers={**headers, "Accept": "application/json",
                     **({"Content-Type": "application/json"} if body else {})},
            method=method,
        )
        try:
            with urlopen(request, timeout=self.timeout_seconds) as response:
                raw = response.read()
                decoded = json.loads(raw.decode("utf-8")) if raw else {}
                return CapitalDemoHTTPResponse(
                    response.status,
                    {key.lower(): value for key, value in response.headers.items()},
                    decoded if isinstance(decoded, dict) else {},
                )
        except HTTPError as exc:
            # Authentication and read errors are surfaced as stable codes only.
            raise CapitalAPIError(f"CAPITAL_DEMO_HTTP_{exc.code}") from None
        except (URLError, TimeoutError, OSError, ValueError):
            raise CapitalAPIError("CAPITAL_DEMO_TRANSPORT_FAILED") from None


class CapitalDemoSessionProvider:
    """Serializes session creation and explicit user-selected account activation.

    Capital documents ten-minute inactivity expiry. The provider refreshes
    conservatively after nine minutes of its own inactivity. It never retries
    the failed request that discovered expiry; callers decide whether a safe
    read can be repeated. Mutation retries remain forbidden.
    """

    SESSION_IDLE_LIMIT = timedelta(minutes=9)

    def __init__(self, credentials: CapitalDemoCredentials,
                 transport: CapitalDemoSessionTransport | None = None,
                 *, clock=None):
        if transport is None:
            raise ValueError("Capital DEMO transport is required")
        self.credentials = credentials
        self.transport = transport
        self.clock = clock or (lambda: datetime.now(timezone.utc))
        self._lock = RLock()
        self._session: CapitalDemoSession | None = None
        self._account: CapitalDemoAccount | None = None

    @staticmethod
    def _header(headers: dict[str, str], name: str) -> str:
        value = next((v for k, v in headers.items() if k.lower() == name.lower()), "")
        if not value:
            raise CapitalAPIError("CAPITAL_DEMO_SESSION_HEADERS_MISSING")
        return value

    def authenticate(self, *, force: bool = False) -> CapitalDemoSession:
        with self._lock:
            now = self.clock()
            if (not force and self._session is not None
                    and now - self._session.last_activity_at < self.SESSION_IDLE_LIMIT):
                return self._session
            response = self.transport.request(
                "POST", "/api/v1/session",
                {"X-CAP-API-KEY": self.credentials.api_key},
                {"identifier": self.credentials.identifier,
                 "password": self.credentials.api_password,
                 "encryptedPassword": False},
            )
            if response.status_code not in {200, 201}:
                raise CapitalAPIError("CAPITAL_DEMO_AUTHENTICATION_REJECTED")
            cst = self._header(response.headers, "CST")
            security_token = self._header(response.headers, "X-SECURITY-TOKEN")
            # The POST /session response is used only to establish the
            # ephemeral tokens. Verify the active account through the
            # authenticated GET /session endpoint, as the truth adapter does.
            self._session = CapitalDemoSession(
                cst, security_token, None, now, now,
            )
            self._account = None
            return self._session

    def discover_accounts(self) -> tuple[CapitalDemoAccount, ...]:
        """Return broker-reported accounts after verifying active session.

        Discovery does not switch accounts or place orders.
        """
        with self._lock:
            session = self.authenticate()
            headers = {"CST": session.cst, "X-SECURITY-TOKEN": session.security_token}
            active_response = self.transport.request("GET", "/api/v1/session", headers)
            if active_response.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACTIVE_SESSION_CHECK_FAILED")
            active_id = (active_response.payload.get("accountId")
                         or active_response.payload.get("currentAccountId"))
            if not isinstance(active_id, str) or not active_id:
                raise CapitalAPIError("CAPITAL_DEMO_ACTIVE_ACCOUNT_ID_MISSING")
            response = self.transport.request("GET", "/api/v1/accounts", headers)
            if response.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_DISCOVERY_FAILED")
            raw_accounts = response.payload.get("accounts")
            if not isinstance(raw_accounts, list):
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNTS_SCHEMA_INVALID")
            accounts = []
            for item in raw_accounts:
                if not isinstance(item, dict):
                    raise CapitalAPIError("CAPITAL_DEMO_ACCOUNTS_SCHEMA_INVALID")
                account_id, account_type, status = (
                    item.get("accountId"), item.get("accountType"), item.get("status")
                )
                if not all(isinstance(value, str) and value for value in
                           (account_id, account_type, status)):
                    raise CapitalAPIError("CAPITAL_DEMO_ACCOUNTS_SCHEMA_INVALID")
                accounts.append(CapitalDemoAccount(
                    account_id, account_type, status, item.get("currency"),
                ))
            if not accounts or len({a.account_id for a in accounts}) != len(accounts):
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_LIST_INVALID")
            if active_id not in {a.account_id for a in accounts}:
                raise CapitalAPIError("CAPITAL_DEMO_ACTIVE_ACCOUNT_NOT_LISTED")
            # Preserve explicit Airbase selection only while the broker still
            # reports that exact account as active and enabled. A broker-side
            # account change invalidates the local selection capability.
            selected = self._account
            still_selected = (
                selected is not None
                and selected.account_id == active_id
                and any(
                    account.account_id == selected.account_id
                    and account.status == "ENABLED"
                    for account in accounts
                )
            )
            if not still_selected:
                self._account = None
            self._session = CapitalDemoSession(
                session.cst, session.security_token, active_id,
                session.created_at, self.clock(),
            )
            return tuple(accounts)

    def activate_account(self, account_id: str) -> CapitalDemoAccount:
        """Explicitly switch to a user-selected account and verify broker state.

        Account IDs must come from the authenticated discovery result. The
        broker's PUT /session operation performs the switch; a subsequent GET
        /session must confirm the requested account before session headers are
        made available to execution adapters.
        """
        if not isinstance(account_id, str) or not account_id.strip():
            raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_SELECTION_REQUIRED")
        with self._lock:
            accounts = self.discover_accounts()
            matches = [account for account in accounts if account.account_id == account_id]
            if len(matches) != 1:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_UNIQUE")
            selected = matches[0]
            if selected.status != "ENABLED":
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_ENABLED")
            session = self._session
            headers = {"CST": session.cst, "X-SECURITY-TOKEN": session.security_token}
            switched = self.transport.request(
                "PUT", "/api/v1/session", headers, {"accountId": selected.account_id}
            )
            if switched.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_SWITCH_REJECTED")
            # Never trust the switch response alone: independently read back
            # the active account before releasing account-scoped credentials.
            verified = self.transport.request("GET", "/api/v1/session", headers)
            if verified.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_SWITCH_VERIFY_FAILED")
            active_id = verified.payload.get("accountId")
            if active_id != selected.account_id:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_SWITCH_MISMATCH")
            cst = self._header(switched.headers, "CST") if any(
                key.lower() == "cst" for key in switched.headers
            ) else session.cst
            security_token = self._header(
                switched.headers, "X-SECURITY-TOKEN"
            ) if any(key.lower() == "x-security-token" for key in switched.headers) else session.security_token
            now = self.clock()
            self._session = CapitalDemoSession(
                cst, security_token, active_id, session.created_at, now
            )
            self._account = selected
            return selected

    def session_headers(self) -> dict[str, str]:
        with self._lock:
            session = self.authenticate()
            if (self._account is None or session.active_account_id != self._account.account_id):
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_ACTIVATED")
            now = self.clock()
            self._session = CapitalDemoSession(
                session.cst, session.security_token, session.active_account_id,
                session.created_at, now,
            )
            return {"CST": session.cst, "X-SECURITY-TOKEN": session.security_token}

    @property
    def verified_account(self) -> CapitalDemoAccount | None:
        with self._lock:
            return self._account

    @property
    def active_account_id(self) -> str | None:
        with self._lock:
            return self._session.active_account_id if self._session else None
