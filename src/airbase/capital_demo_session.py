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
    """Serializes session creation and verifies the configured CFD account.

    Capital documents ten-minute inactivity expiry. The provider refreshes
    conservatively after nine minutes of its own inactivity. It never retries
    the failed request that discovered expiry; callers decide whether a safe
    read can be repeated. Mutation retries remain forbidden.
    """

    SESSION_IDLE_LIMIT = timedelta(minutes=9)

    def __init__(self, credentials: CapitalDemoCredentials,
                 expected_account_id: str,
                 transport: CapitalDemoSessionTransport,
                 *, clock=None):
        if not expected_account_id.strip():
            raise ValueError("Expected Capital DEMO account ID is required")
        self.credentials = credentials
        self.expected_account_id = expected_account_id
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

    def discover_account(self) -> CapitalDemoAccount:
        with self._lock:
            session = self.authenticate()
            headers = {"CST": session.cst, "X-SECURITY-TOKEN": session.security_token}
            active_response = self.transport.request(
                "GET", "/api/v1/session", headers,
            )
            if active_response.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACTIVE_SESSION_CHECK_FAILED")
            active_id = (active_response.payload.get("accountId")
                         or active_response.payload.get("currentAccountId"))
            if active_id != self.expected_account_id:
                raise CapitalAPIError("CAPITAL_DEMO_ACTIVE_ACCOUNT_MISMATCH")
            response = self.transport.request(
                "GET", "/api/v1/accounts", headers,
            )
            if response.status_code != 200:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_DISCOVERY_FAILED")
            accounts = response.payload.get("accounts")
            if not isinstance(accounts, list):
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNTS_SCHEMA_INVALID")
            matches = [item for item in accounts
                       if isinstance(item, dict)
                       and item.get("accountId") == self.expected_account_id]
            if len(matches) != 1:
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_UNIQUE")
            item = matches[0]
            if item.get("status") != "ENABLED" or item.get("accountType") != "CFD":
                raise CapitalAPIError("CAPITAL_DEMO_ACCOUNT_NOT_ENABLED_CFD")
            account = CapitalDemoAccount(
                item["accountId"], item["accountType"], item["status"],
                item.get("currency"),
            )
            self._account = account
            now = self.clock()
            self._session = CapitalDemoSession(
                session.cst, session.security_token, session.active_account_id,
                session.created_at, now,
            )
            self._session = CapitalDemoSession(
                session.cst, session.security_token, active_id,
                session.created_at, now,
            )
            return account

    def session_headers(self) -> dict[str, str]:
        with self._lock:
            session = self.authenticate()
            if self._account is None:
                self.discover_account()
                session = self._session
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
