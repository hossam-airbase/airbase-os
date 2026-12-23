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

    required = ("CAP_API_KEY", "CAP_IDENTIFIER", "CAP_API_PASSWORD", "CAP_ACCOUNT_ID")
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
        provider = CapitalDemoSessionProvider(
            credentials=credentials,
            expected_account_id=os.environ["CAP_ACCOUNT_ID"],
            transport=UrllibCapitalDemoSessionTransport(),
        )
        account = provider.discover_account()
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
    print(f"environment=DEMO")
    print(f"account_id={account.account_id}")
    print(f"account_type={account.account_type}")
    print(f"account_status={account.status}")
    print(f"currency={account.currency or 'UNREPORTED'}")
    print("order_submission=DISABLED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
