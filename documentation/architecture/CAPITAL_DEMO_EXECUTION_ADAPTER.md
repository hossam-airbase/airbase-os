# Capital.com DEMO Execution Adapter — TDP-005B

**Status:** Guarded implementation added; CI acceptance pending. Not connected to the OMS outbox. Not authorized for LIVE.
**Implementation:** `src/airbase/capital_demo_execution.py`
**Contract tests:** `tests/test_capital_demo_execution.py`

## 1. Scope and safety posture

This slice introduces a narrowly scoped, explicitly gated DEMO execution adapter. It is not a general-purpose broker implementation and must not be registered as the `OutboxWorker` broker.

The adapter is disabled by default (`enabled=False`) and enforces:
- fixed official Capital.com DEMO host only;
- explicit expected account ID and environment == `DEMO`;
- broker session/account verification immediately before each mutation;
- active account must match the expected account, be ENABLED, and report `accountType=CFD`;
- instrument epic must be present in an explicit instrument-rules allowlist;
- requested size must satisfy configured min/max/step constraints and safe JSON numeric round-trip;
- exactly one HTTP submission attempt; no retry loop;
- broker confirmation is a separate operation; submission reference alone is not treated as an accepted order or fill;
- close operation is whole-deal only, after reading and matching the broker deal ID.

The caller must populate instrument rules only from a verified broker market-details response and retain its evidence/version. The adapter does not discover or infer trading constraints.

## 2. Supported operations

| Operation | Endpoint | Adapter behavior |
|---|---|---|
| Verify active account | `GET /session`, `GET /accounts` | Check active account ID and ENABLED status |
| Submit market position | `POST /positions` | One-shot request; requires DEMO scope, enable gate, epic allowlist and valid size |
| Confirm submission | `GET /confirms/{dealReference}` | Return native status/dealStatus/dealId; no fill is synthesized |
| Verify position | `GET /positions/{dealId}` | Check returned dealId and positive open size |
| Close entire deal | `DELETE /positions/{dealId}` | Whole-deal close only; no arbitrary partial quantity |

Official API docs: https://open-api.capital.com/

The API documents a `dealReference` response for position creation and a separate confirmation endpoint. The adapter returns `AWAITING_CONFIRMATION` until the caller reads the confirmation. A confirmation status is not used to invent fill facts; fill/position reconciliation remains separate.

## 3. Ambiguous outcomes and retry policy

Capital's published interface reviewed for this implementation does not establish a client-supplied idempotency key or a complete query by Airbase client-order ID.

Therefore:
- Transport timeout, connection failure, 5xx, invalid response JSON, missing submission reference, or incomplete confirmation schema raises `CapitalDemoOutcomeUnknown`.
- No retry is performed by the adapter.
- The caller must persist `SUBMISSION_UNKNOWN`, retain the reservation, and require a separate reconciliation/operator workflow.
- A 4xx is surfaced as `CapitalDemoRejected`; it is not retried automatically.
- The adapter must not be wired to the generic at-least-once outbox until broker idempotency or a reliable reference-recovery contract is proven.

**Exactly-once execution is not claimed.** A local database transaction cannot atomically commit with a remote broker.

## 4. Close semantics

The API documents a deal-level position close by `DELETE /positions/{dealId}`. This implementation exposes only `close_entire_position` after verifying the active account and matching the returned position's deal ID.

It does not expose partial close, arbitrary reduce-only quantity, or netting/hedging transformations. If the broker's actual account mode or endpoint behavior differs from the reviewed contract, close remains disabled. `VERIFY_AGAINST_BROKER_SPEC`.

## 5. Authentication and session lifecycle

The API requires CST and X-SECURITY-TOKEN headers from an authenticated session. The published docs state tokens expire after ten minutes of inactivity. This adapter accepts tokens from a separate secret/session provider and does not implement login, token renewal, or credential storage. Session lifecycle management is a separate work item; expired-session errors must not trigger resubmission of a mutation.

Never store API keys, passwords, CST, or X-SECURITY-TOKEN in source control, browser storage, logs, test fixtures, or exception text.

## 6. Contract-test coverage

The current unit contract tests cover:
- disabled-by-default behavior;
- LIVE and wrong-account rejection before mutation;
- active account mismatch;
- one-shot market submission followed by explicit confirmation;
- ambiguous submit outcome with no retry;
- whole-deal close after position identity verification;
- mismatched deal ID blocks DELETE;
- size precision, bounds and step validation.

These tests use a fake transport. They prove adapter behavior against the declared local contract, not Capital.com's live DEMO behavior.

## 7. Mandatory gates before controlled DEMO use

1. CI passes on the exact PR head.
2. Obtain official and DEMO evidence for each instrument's epic, min/max/step, precision, market status, contract size, currency and margin behavior.
3. Verify account mode (hedging/netting) and position identity mapping.
4. Verify session expiry, 401/429/5xx behavior and rate limits.
5. Run a human-supervised, minimum-size DEMO test with a separately authorized account.
6. Capture redacted request/response evidence and reconcile final positions/transactions.
7. Keep this adapter disconnected from automatic outbox dispatch until a proven idempotency/lookup protocol exists.
8. Keep LIVE execution disabled.

## 8. Source references and verification status

- Capital.com Public API: https://open-api.capital.com/
- CST and X-SECURITY-TOKEN guidance: https://help.capital.com/hc/en-us/articles/39735999073554-How-can-I-get-CST-and-X-SECURITY-TOKEN-parameters
- API onboarding: https://help.capital.com/hc/en-us/articles/6630772720402-How-to-start-using-Capital-com-API

Unverified broker semantics remain tagged `VERIFY_AGAINST_BROKER_SPEC`. This document is an engineering contract, not broker certification, regulatory approval, or authorization to trade.

## 9. Confirmation-to-OMS lifecycle bridge

`src/airbase/capital_demo_lifecycle.py` provides a narrow reconciliation service:
- validates the Airbase order exists and its account/environment match the requested DEMO scope before broker access;
- reads the deal confirmation using the returned `dealReference`;
- maps only explicit `OPEN + ACCEPTED` with a non-empty broker `dealId` to OMS `ACCEPTED`;
- maps explicit rejection to `REJECTED_BROKER`;
- leaves pending, incomplete, missing-ID and multi-affected-deal responses unresolved;
- applies the mapped state through the versioned lifecycle-aware repository transaction.

It does not infer fills, partial fills, final close, or risk-reservation settlement from a confirmation response. Those require independently verified broker facts and the fill-ledger/reservation orchestration.

Unit tests cover accepted, rejected, missing deal ID, non-terminal confirmation, scope mismatch and multiple affected deals. These are fake-adapter tests; they do not replace a controlled broker DEMO acceptance.
