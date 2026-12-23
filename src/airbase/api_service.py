"""Runnable Firebase-verified ASGI API with process-local DEMO account sessions."""
from __future__ import annotations

import os


def create_app():
    project_id = os.environ.get("AIRBASE_FIREBASE_PROJECT_ID", "").strip()
    if not project_id:
        raise RuntimeError("AIRBASE_FIREBASE_PROJECT_ID is required.")

    try:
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
    from airbase.capital_demo_api import CapitalDemoAccountApi, CapitalDemoConnectionRegistry
    from airbase.firebase_authorizer import FirebaseAdminTokenVerifier, FirebaseProjectConfig

    verifier = FirebaseAdminTokenVerifier(FirebaseProjectConfig(project_id), app=firebase_app)
    registry = CapitalDemoConnectionRegistry()
    broker_api = CapitalDemoAccountApi(verifier, registry)
    return create_airbase_api_app(
        identity_verifier=verifier,
        broker_account_app=broker_api,
    )


def main() -> None:
    try:
        import uvicorn
    except ImportError as exc:
        raise RuntimeError('Install the API extra: pip install -e ".[api]"') from exc

    # Capital DEMO session and credential objects are process-local. Multiple
    # workers/replicas would create inconsistent account state; fail closed
    # unless the operator explicitly acknowledges the single-worker constraint.
    workers = int(os.environ.get("AIRBASE_API_WORKERS", "1"))
    if workers != 1:
        raise RuntimeError("CAPITAL_DEMO_REQUIRES_SINGLE_API_WORKER_UNTIL_SHARED_VAULT")
    is_render = os.environ.get("RENDER", "").lower() == "true"
    default_host = "0.0.0.0" if is_render else "127.0.0.1"
    host = os.environ.get("AIRBASE_API_HOST", default_host)
    port_value = os.environ.get("PORT") or os.environ.get("AIRBASE_API_PORT") or (
        "10000" if is_render else "8000"
    )
    uvicorn.run(
        create_app(), host=host, port=int(port_value),
        proxy_headers=False, server_header=False, workers=1,
    )


if __name__ == "__main__":
    main()
