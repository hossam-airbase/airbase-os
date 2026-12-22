"""Composable ASGI application for Firebase identity verification and protected APIs.

Identity verification is deliberately separate from account authorization. The
who-am-I endpoint proves only that Firebase accepted the token; account routes
must additionally pass AirbaseAuthenticationMiddleware and exact server grants.
"""
from __future__ import annotations

import asyncio
import json
from typing import Callable, Optional

from airbase.api_auth import AirbaseAuthenticationMiddleware, RoutePolicyResolver
from airbase.firebase_authorizer import FirebaseTokenVerifier
from airbase.safety_audit import SafetyAuthorizationError, SafetyAuthorizer


class AirbaseApiApplication:
    def __init__(
        self,
        *,
        identity_verifier: FirebaseTokenVerifier,
        account_app=None,
        authorizer: Optional[SafetyAuthorizer] = None,
        route_policy_resolver: Optional[RoutePolicyResolver] = None,
    ) -> None:
        if identity_verifier is None:
            raise ValueError("A Firebase identity verifier is mandatory.")
        self.identity_verifier = identity_verifier
        self.account_app = None
        if account_app is not None:
            if authorizer is None or route_policy_resolver is None:
                raise ValueError("Protected account routes require an authorizer and route policy.")
            self.account_app = AirbaseAuthenticationMiddleware(
                account_app,
                authorizer,
                route_policy_resolver,
                protected_path_prefixes=("/api/v1/accounts/",),
            )

    async def __call__(self, scope, receive, send):
        scope_type = scope.get("type")
        if scope_type == "lifespan":
            while True:
                message = await receive()
                if message["type"] == "lifespan.startup":
                    await send({"type": "lifespan.startup.complete"})
                elif message["type"] == "lifespan.shutdown":
                    await send({"type": "lifespan.shutdown.complete"})
                    return
        if scope_type == "websocket":
            await send({"type": "websocket.close", "code": 1003})
            return
        if scope_type != "http":
            return

        method = scope.get("method", "GET").upper()
        path = scope.get("path", "")

        if path == "/health/live":
            if method != "GET":
                await self._respond(send, 405, {"error": "METHOD_NOT_ALLOWED"})
                return
            await self._respond(send, 200, {"status": "live"})
            return

        if path == "/api/v1/identity/me":
            if method != "GET":
                await self._respond(send, 405, {"error": "METHOD_NOT_ALLOWED"})
                return
            await self._identity_me(scope, send)
            return

        if path.startswith("/api/v1/accounts/"):
            if self.account_app is None:
                await self._respond(send, 503, {"error": "ACCOUNT_API_NOT_CONFIGURED"})
                return
            await self.account_app(scope, receive, send)
            return

        await self._respond(send, 404, {"error": "NOT_FOUND"})

    async def _identity_me(self, scope, send):
        headers = {key.lower(): value for key, value in scope.get("headers", [])}
        raw = headers.get(b"authorization", b"").decode("latin-1")
        scheme, separator, credential = raw.partition(" ")
        if not separator or scheme.lower() != "bearer" or not credential.strip():
            await self._respond(send, 401, {"error": "AUTHENTICATION_REQUIRED"})
            return
        try:
            claims = await asyncio.to_thread(self.identity_verifier.verify, credential.strip())
            subject = claims.get("sub")
            issuer = claims.get("iss")
            auth_time = claims.get("auth_time")
            if not isinstance(subject, str) or not subject or not isinstance(issuer, str) or not issuer:
                raise SafetyAuthorizationError("FIREBASE_IDENTITY_CLAIMS_INVALID")
            if not isinstance(auth_time, (int, float)):
                raise SafetyAuthorizationError("FIREBASE_IDENTITY_CLAIMS_INVALID")
        except SafetyAuthorizationError:
            await self._respond(send, 401, {"error": "IDENTITY_TOKEN_INVALID"})
            return
        except Exception:
            await self._respond(send, 503, {"error": "IDENTITY_PROVIDER_UNAVAILABLE"})
            return

        # Return only stable identity metadata. Never echo tokens, email, or custom claims.
        await self._respond(send, 200, {
            "authenticated": True,
            "subject": subject,
            "issuer": issuer,
            "auth_time": int(auth_time),
            "authorization": "not_evaluated",
        })

    @staticmethod
    async def _respond(send, status: int, payload: dict) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        await send({
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode("ascii")),
                (b"cache-control", b"no-store, private"),
                (b"x-content-type-options", b"nosniff"),
            ],
        })
        await send({"type": "http.response.body", "body": body})


def create_airbase_api_app(
    *,
    identity_verifier: FirebaseTokenVerifier,
    account_app=None,
    authorizer: Optional[SafetyAuthorizer] = None,
    route_policy_resolver: Optional[RoutePolicyResolver] = None,
) -> AirbaseApiApplication:
    """Composition root; production supplies DB-backed account app and route policies."""
    return AirbaseApiApplication(
        identity_verifier=identity_verifier,
        account_app=account_app,
        authorizer=authorizer,
        route_policy_resolver=route_policy_resolver,
    )
