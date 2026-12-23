"""Fail-closed ASGI authentication middleware for protected Airbase API routes.

Route policy resolution is application-owned. Account/environment are extracted
from a validated route or resource lookup, then independently authorized against
Airbase's server-side grants. Client role claims are never trusted.
"""
from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from typing import Callable, Iterable, Optional

from airbase.safety_audit import SafetyAuthorizationError, SafetyAuthorizer


@dataclass(frozen=True)
class ApiAuthorizationScope:
    permission: str
    account_id: str
    environment: str


RoutePolicyResolver = Callable[[dict], Optional[ApiAuthorizationScope]]


class AirbaseAuthenticationMiddleware:
    def __init__(
        self,
        app,
        authorizer: SafetyAuthorizer,
        route_policy_resolver: RoutePolicyResolver,
        protected_path_prefixes: Iterable[str] = ("/api/v1/accounts/",),
    ) -> None:
        if authorizer is None or route_policy_resolver is None:
            raise ValueError("An authorizer and route-policy resolver are mandatory.")
        self.app = app
        self.authorizer = authorizer
        self.route_policy_resolver = route_policy_resolver
        self.protected_path_prefixes = tuple(protected_path_prefixes)

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        protected = any(path.startswith(prefix) for prefix in self.protected_path_prefixes)
        if not protected:
            await self.app(scope, receive, send)
            return

        try:
            policy = self.route_policy_resolver(scope)
            if not isinstance(policy, ApiAuthorizationScope):
                raise RuntimeError("PROTECTED_ROUTE_POLICY_MISSING")
            if not all((policy.permission, policy.account_id, policy.environment)):
                raise RuntimeError("PROTECTED_ROUTE_SCOPE_INCOMPLETE")

            headers = {
                key.lower(): value for key, value in scope.get("headers", [])
            }
            raw_auth = headers.get(b"authorization", b"").decode("latin-1")
            scheme, separator, credential = raw_auth.partition(" ")
            if not separator or scheme.lower() != "bearer" or not credential.strip():
                await self._respond(send, 401, "AUTHENTICATION_REQUIRED")
                return

            operator = await asyncio.to_thread(
                self.authorizer.authorize,
                credential.strip(),
                policy.permission,
                policy.account_id,
                policy.environment,
            )
            if not operator.subject or not operator.issuer or not operator.session_id:
                raise SafetyAuthorizationError("AUTHENTICATED_OPERATOR_CLAIMS_INVALID")

            state = scope.setdefault("state", {})
            state["airbase_operator"] = operator
            state["airbase_account_id"] = policy.account_id
            state["airbase_environment"] = policy.environment
            state["airbase_permission"] = policy.permission
        except SafetyAuthorizationError:
            await self._respond(send, 403, "AUTHORIZATION_DENIED")
            return
        except Exception:
            # Resolver/database/configuration failures never downgrade to public access.
            await self._respond(send, 503, "AUTHORIZATION_UNAVAILABLE")
            return

        await self.app(scope, receive, send)

    @staticmethod
    async def _respond(send, status: int, code: str) -> None:
        body = json.dumps({"error": code}).encode("utf-8")
        await send({
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode("ascii")),
                (b"cache-control", b"no-store"),
            ],
        })
        await send({"type": "http.response.body", "body": body})
