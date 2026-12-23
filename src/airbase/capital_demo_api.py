"""Authenticated, process-local Capital.com DEMO account connection API.

Credentials and broker session tokens are held only in process memory. This
adapter is intentionally DEMO-only and must run as a single API worker until
a shared encrypted session store with KMS-backed key management is deployed.
"""
from __future__ import annotations

import json
import re
import time
from threading import RLock
from typing import Callable

from airbase.capital_demo import CapitalAPIError
from airbase.capital_demo_session import (
    CapitalDemoCredentials,
    CapitalDemoSessionProvider,
    UrllibCapitalDemoSessionTransport,
)


class CapitalDemoConnectionRegistry:
    """Owns short-lived broker providers per verified Firebase subject."""

    MAX_BODY_BYTES = 16 * 1024
    IDLE_TTL_SECONDS = 15 * 60

    def __init__(self, provider_factory: Callable | None = None, *, clock=None):
        self._provider_factory = provider_factory or (
            lambda credentials: CapitalDemoSessionProvider(
                credentials, UrllibCapitalDemoSessionTransport()
            )
        )
        self._clock = clock or time.monotonic
        self._lock = RLock()
        self._connections: dict[str, tuple[CapitalDemoSessionProvider, float]] = {}

    def connect(self, subject: str, payload: dict) -> tuple:
        if not isinstance(payload, dict):
            raise ValueError("INVALID_REQUEST")
        api_key = payload.get("api_key")
        identifier = payload.get("identifier")
        password = payload.get("api_password")
        if not all(isinstance(v, str) and v.strip() for v in (api_key, identifier, password)):
            raise ValueError("CAPITAL_CREDENTIALS_REQUIRED")
        credentials = CapitalDemoCredentials(api_key, identifier, password)
        provider = self._provider_factory(credentials)
        provider.authenticate(force=True)
        accounts = provider.discover_accounts()
        with self._lock:
            self._connections[subject] = (provider, self._clock())
        return accounts, provider.active_account_id

    def discover(self, subject: str) -> tuple:
        provider = self._get(subject)
        accounts = provider.discover_accounts()
        self._touch(subject, provider)
        return accounts, provider.active_account_id

    def activate(self, subject: str, account_id: str):
        provider = self._get(subject)
        selected = provider.activate_account(account_id)
        self._touch(subject, provider)
        return selected

    def disconnect(self, subject: str) -> None:
        with self._lock:
            self._connections.pop(subject, None)

    def _get(self, subject: str):
        with self._lock:
            entry = self._connections.get(subject)
            if entry is None:
                raise LookupError("CAPITAL_DEMO_CONNECTION_REQUIRED")
            provider, last_seen = entry
            if self._clock() - last_seen >= self.IDLE_TTL_SECONDS:
                self._connections.pop(subject, None)
                raise LookupError("CAPITAL_DEMO_CONNECTION_EXPIRED")
            return provider

    def _touch(self, subject: str, provider) -> None:
        with self._lock:
            self._connections[subject] = (provider, self._clock())


class CapitalDemoAccountApi:
    """Small ASGI boundary; Firebase identity is verified before every route."""

    PREFIX = "/api/v1/broker/capital/DEMO"

    def __init__(self, identity_verifier, registry: CapitalDemoConnectionRegistry):
        self.identity_verifier = identity_verifier
        self.registry = registry

    async def __call__(self, scope, receive, send):
        method, path = scope.get("method", "GET").upper(), scope.get("path", "")
        if not path.startswith(self.PREFIX):
            await self._respond(send, 404, {"error": "NOT_FOUND"})
            return
        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        raw = headers.get(b"authorization", b"").decode("latin-1")
        scheme, sep, token = raw.partition(" ")
        if not sep or scheme.lower() != "bearer" or not token.strip():
            await self._respond(send, 401, {"error": "AUTHENTICATION_REQUIRED"})
            return
        try:
            claims = await __import__("asyncio").to_thread(
                self.identity_verifier.verify, token.strip()
            )
            subject = claims.get("sub")
            auth_time = claims.get("auth_time")
            if not isinstance(subject, str) or not subject or not isinstance(auth_time, (int, float)):
                raise ValueError("IDENTITY_CLAIMS_INVALID")
        except Exception:
            await self._respond(send, 401, {"error": "IDENTITY_TOKEN_INVALID"})
            return

        try:
            if path == self.PREFIX + "/connect" and method == "POST":
                body = await self._read_json(receive)
                accounts, active_id = await __import__("asyncio").to_thread(
                    self.registry.connect, subject, body
                )
                await self._respond(send, 200, {
                    "environment": "DEMO", "accounts": [self._account(a) for a in accounts],
                    "broker_active_account_id": active_id, "selected_account_id": None,
                })
                return
            if path == self.PREFIX + "/accounts" and method == "GET":
                accounts, active_id = await __import__("asyncio").to_thread(
                    self.registry.discover, subject
                )
                provider = self.registry._get(subject)
                selected = provider.verified_account
                await self._respond(send, 200, {
                    "environment": "DEMO", "accounts": [self._account(a) for a in accounts],
                    "broker_active_account_id": active_id,
                    "selected_account_id": selected.account_id if selected else None,
                })
                return
            if path == self.PREFIX + "/account" and method == "PUT":
                body = await self._read_json(receive)
                account_id = body.get("account_id")
                if not isinstance(account_id, str) or not account_id.strip():
                    raise ValueError("ACCOUNT_SELECTION_REQUIRED")
                selected = await __import__("asyncio").to_thread(
                    self.registry.activate, subject, account_id
                )
                await self._respond(send, 200, {
                    "environment": "DEMO", "selected_account": self._account(selected),
                    "verified_active": True,
                })
                return
            if path == self.PREFIX + "/disconnect" and method == "POST":
                self.registry.disconnect(subject)
                await self._respond(send, 200, {"disconnected": True})
                return
            await self._respond(send, 405 if path.startswith(self.PREFIX) else 404,
                                {"error": "METHOD_NOT_ALLOWED"})
        except LookupError as exc:
            await self._respond(send, 409, {"error": str(exc)})
        except ValueError as exc:
            await self._respond(send, 400, {"error": str(exc)})
        except CapitalAPIError as exc:
            await self._respond(send, 502, {"error": str(exc)})
        except Exception:
            await self._respond(send, 503, {"error": "CAPITAL_DEMO_SERVICE_UNAVAILABLE"})

    @staticmethod
    async def _read_json(receive) -> dict:
        chunks, size = [], 0
        while True:
            message = await receive()
            if message.get("type") != "http.request":
                continue
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > CapitalDemoConnectionRegistry.MAX_BODY_BYTES:
                raise ValueError("REQUEST_TOO_LARGE")
            chunks.append(chunk)
            if not message.get("more_body", False):
                break
        try:
            value = json.loads(b"".join(chunks).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ValueError("INVALID_JSON") from None
        if not isinstance(value, dict):
            raise ValueError("INVALID_REQUEST")
        return value

    @staticmethod
    def _account(account):
        return {
            "account_id": account.account_id,
            "account_type": account.account_type,
            "status": account.status,
            "currency": account.currency,
        }

    @staticmethod
    async def _respond(send, status: int, payload: dict) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        await send({"type": "http.response.start", "status": status, "headers": [
            (b"content-type", b"application/json"),
            (b"content-length", str(len(body)).encode("ascii")),
            (b"cache-control", b"no-store, private"),
            (b"x-content-type-options", b"nosniff"),
        ]})
        await send({"type": "http.response.body", "body": body})
