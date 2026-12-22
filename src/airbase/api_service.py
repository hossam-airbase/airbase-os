"""Runnable Firebase-verified ASGI identity API.

This minimal service exposes health and identity verification only. Account,
broker, risk and execution routes remain disabled until their database-backed
grant policies and application services are explicitly composed.
"""
from __future__ import annotations

import os


def create_app():
    project_id = os.environ.get("AIRBASE_FIREBASE_PROJECT_ID", "").strip()
    if not project_id:
        raise RuntimeError("AIRBASE_FIREBASE_PROJECT_ID is required.")

    try:
        import firebase_admin
        from firebase_admin import get_app, initialize_app
    except ImportError as exc:
        raise RuntimeError(
            'Install the Firebase API extra: pip install -e ".[firebase,api]"'
        ) from exc

    try:
        firebase_app = get_app()
    except ValueError:
        firebase_app = initialize_app(options={"projectId": project_id})

    if firebase_app.project_id != project_id:
        raise RuntimeError("Configured Firebase Admin app does not match AIRBASE_FIREBASE_PROJECT_ID.")

    from airbase.api_app import create_airbase_api_app
    from airbase.firebase_authorizer import (
        FirebaseAdminTokenVerifier,
        FirebaseProjectConfig,
    )

    verifier = FirebaseAdminTokenVerifier(
        FirebaseProjectConfig(project_id),
        app=firebase_app,
    )
    return create_airbase_api_app(identity_verifier=verifier)


def main() -> None:
    try:
        import uvicorn
    except ImportError as exc:
        raise RuntimeError('Install the API extra: pip install -e ".[api]"') from exc

    host = os.environ.get("AIRBASE_API_HOST", "127.0.0.1")
    port = int(os.environ.get("AIRBASE_API_PORT", "8000"))
    uvicorn.run(create_app(), host=host, port=port, proxy_headers=False, server_header=False)


if __name__ == "__main__":
    main()
