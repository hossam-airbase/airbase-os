"""Manual, authentication-only Capital.com DEMO acceptance command.

This script discovers the configured account. It has no order submission path.
"""
from __future__ import annotations

import os
import sys

from airbase.capital_demo import CapitalAPIError
from airbase.capital_demo_session import (
    CapitalDemoCredentials,
    CapitalDemoSessionProvider,
    UrllibCapitalDemoSessionTransport,
)


def main() -> int:
    if os.environ.get("CAP_ENV", "").strip().lower() != "demo":
        print("REJECTED: CAP_ENV must be explicitly set to demo.")
        return 2
    if os.environ.get("CAP_ALLOW_TRADING", "false").strip().lower() != "false":
        print("REJECTED: CAP_ALLOW_TRADING must remain false for this workflow.")
        return 2

    required = ("CAP_API_KEY", "CAP_IDENTIFIER", "CAP_API_PASSWORD")
    missing = [name for name in required if not os.environ.get(name)]
    if missing:
        print("REJECTED: required protected environment values are missing: "
              + ", ".join(missing))
        return 2

    try:
        credentials = CapitalDemoCredentials(
            api_key=os.environ["CAP_API_KEY"],
            identifier=os.environ["CAP_IDENTIFIER"],
            api_password=os.environ["CAP_API_PASSWORD"],
        )
        selected_account_id = os.environ.get("CAP_ACCOUNT_ID", "").strip() or None
        provider = CapitalDemoSessionProvider(
            credentials=credentials,
            expected_account_id=selected_account_id,
            transport=UrllibCapitalDemoSessionTransport(),
        )
        accounts = provider.discover_accounts()
        active_account_id = provider._session.active_account_id
        selected_account = provider.discover_account() if selected_account_id else None
    except CapitalAPIError as exc:
        # CapitalAPIError messages are stable codes, never broker response
        # bodies or credentials.
        print(f"REJECTED: DEMO authentication/account discovery failed ({exc})")
        return 1
    except Exception as exc:
        # Unexpected exceptions may contain implementation details; do not
        # print their message or representation.
        print(f"REJECTED: unexpected failure ({type(exc).__name__})")
        return 1

    print("ACCEPTED: Capital.com DEMO authentication and account discovery")
    print("environment=DEMO")
    print(f"active_account_id={active_account_id}")
    print(f"discovered_account_count={len(accounts)}")
    for index, account in enumerate(accounts, start=1):
        print(
            f"account_{index}: id={account.account_id} "
            f"type={account.account_type} status={account.status} "
            f"currency={account.currency or 'UNREPORTED'}"
        )
    if selected_account is not None:
        print(
            f"selected_account_verified={selected_account.account_id} "
            f"type={selected_account.account_type} status={selected_account.status}"
        )
    else:
        print("account_selection=NOT_CONFIGURED (discovery only)")
    print("order_submission=DISABLED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
