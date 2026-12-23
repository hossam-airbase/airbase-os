# 12. API and Service Contracts

## 12.1 API principles

- Version public APIs (`/api/v1/...`) and publish OpenAPI schemas.
- Authenticate every request; authorize at service boundary using actor, role, account, environment, resource and capability.
- Use explicit command endpoints for mutations and read models for dashboards.
- Use idempotency keys for state-changing commands.
- Include correlation/causation IDs and stable machine-readable error codes.
- Return decimal values as strings in JSON to avoid client precision loss.
- Never expose broker secrets or raw session tokens to the frontend.

## 12.2 Proposed API groups

| Group | Example operations |
|---|---|
| Identity | current operator, sessions, roles, step-up verification |
| Platform lifecycle | get state, start, stop/offline, manage-only, recovery status |
| Operating mode | read mode, request mode transition, validate transition |
| Broker accounts | connect credential reference, protected discovery, select/verify account, capabilities |
| Live authorization | create request, confirm, inspect, revoke, expiry status |
| Instruments/market data | search instruments, metadata snapshot, watchlist, quote/history status |
| Indicators | list, inspect, create, validate, version, restore source/default params |
| Strategies | list, project, validate, test, backtest, promote, pause, rollback |
| Missions/fleet | create mission, activate/suspend/terminate, inspect agent health |
| Trade intents | submit proposal, explain validation, approve/reject (ASSISTED) |
| Risk | evaluate plan, inspect limits/headroom, view reservations, trip/reset kill switch |
| Orders | list, inspect, create via authorized flow, amend, cancel, reconcile |
| Positions/ITME | list, inspect timeline, request approved management action |
| Analytics | backtest runs, attribution, debrief, export |
| Black Box | timeline, verify hash chain, replay, export evidence |
| Workspace | layout/drawing preferences and JSON import/export |
| Operations | health/readiness, metrics, incidents, notifications |

These are logical endpoint groups, not final route contracts. Implement routes only after domain schemas and current repository conventions are confirmed.

## 12.3 Example command envelope

```json
{
  "command_id": "uuid",
  "idempotency_key": "client-generated-unique-key",
  "requested_at": "ISO-8601",
  "correlation_id": "uuid",
  "actor": {"operator_id": "opaque-id"},
  "account_ref": "server-issued-account-reference",
  "expected_version": 12,
  "payload": {}
}
```

The server resolves environment, account capability and authority from trusted persistent records. It never trusts a frontend-supplied `LIVE` flag or permission field.

## 12.4 Error contract

Return stable codes such as `AUTHENTICATION_REQUIRED`, `FORBIDDEN_CAPABILITY`, `ACCOUNT_NOT_VERIFIED`, `LIVE_AUTHORIZATION_REQUIRED`, `MODE_DISALLOWS_BROKER_WRITE`, `STALE_MARKET_DATA`, `INSTRUMENT_METADATA_STALE`, `RISK_LIMIT_EXCEEDED`, `RESERVATION_CONFLICT`, `ORDER_STATE_UNKNOWN`, `RECONCILIATION_REQUIRED`, `BROKER_RATE_LIMITED`, `BROKER_SESSION_EXPIRED`, `VALIDATION_FAILED` and `DEPENDENCY_UNAVAILABLE`.

Include safe message, correlation ID, retryability, field-level validation details and current state version. Do not include credentials, tokens, private broker payload fields or stack traces in user-facing responses.

## 12.5 Concurrency and optimistic locking

Mutation APIs require `expected_version` or equivalent optimistic concurrency. Conflicting commands return a conflict and current version. Critical risk reservations require database transaction/isolation semantics and unique constraints; frontend disablement is insufficient.

## 12.6 Realtime channel

WebSocket/SSE events are read-only UI projections with server-authorized topics. They are not an order command channel. Verify operator access on connect and subscription; enforce per-user rate limits and drop/resync behavior. The UI can request a snapshot after reconnect and compare sequence numbers.

## 12.7 API security controls

JWT signature/issuer/audience/time validation, CSRF protections for cookie-based sessions, origin/CORS allowlists, request size limits, schema validation, input normalization, rate limiting, audit of privileged commands and secret redaction. Separate read scope from execution-write scope. Require step-up auth for live activation, credential replacement and global kill reset.
