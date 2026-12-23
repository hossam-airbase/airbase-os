# 5. Capital.com Broker Integration

## 5.1 Integration objective

Capital.com is the first broker connector. The architecture must support multiple brokers through stable domain ports and versioned provider adapters without assuming that all brokers expose equivalent CFD products, order types, account fields, sessions or position semantics.

Official API entry point: <https://open-api.capital.com/>. The broker specification and account-specific behavior take precedence over assumptions in this document.

## 5.2 Broker abstraction

Define provider-neutral interfaces for:

- `AuthenticationPort`: create/refresh/close session, validate session identity, environment and account scope.
- `AccountPort`: list/select accounts; retrieve balance, equity, margin and trading preferences.
- `InstrumentPort`: search/list instruments; retrieve precision, size, margin, trading hours, currency, contract and dealing rules.
- `MarketDataPort`: stream quotes and retrieve historical bars/prices.
- `OrderExecutionPort`: create, amend, cancel and retrieve orders/deals where supported.
- `PositionPort`: retrieve open positions, close/reduce positions and modify protection where supported.
- `ReconciliationPort`: fetch authoritative broker snapshots and compare them to internal projections.
- `BrokerCapabilityPort`: declare supported capabilities, environment, limits and unsupported features.

The domain layer should use normalized types while retaining raw provider payloads and provider-specific metadata for traceability. Do not erase distinctions that affect execution semantics.

## 5.3 Environment isolation

Use separate DEMO and LIVE base URLs, credentials, session pools, account references, secret paths, network policies, database environment tags and deployment configuration. Never accept an environment string directly from a strategy. The environment is resolved from the authorized account binding at the server-side policy layer.

The currently documented endpoints observed during the 23 December 2026 review include:

- DEMO: `https://demo-api-capital.backend-capital.com/`
- Production: `https://api-capital.backend-capital.com/`

These values, endpoint paths and semantics are `VERIFY_AGAINST_BROKER_SPEC` on every implementation release. Do not construct the base URL from a user-supplied string.

## 5.4 Authentication and session management

- Require broker-side account security prerequisites, including two-factor authentication where required by the broker.
- Store API key/password only in a managed secret store; never in application source, frontend state, logs, exception messages, screenshots or trade records.
- Use short-lived session tokens only in memory or a protected encrypted session store with a narrow service identity.
- Track session creation, last activity, expiry, environment, account reference and connection health; never log raw tokens.
- Refresh/re-authenticate using bounded backoff. Avoid synchronized reconnect storms.
- On authentication failure or account mismatch, disable new entries and alert the operator.
- Keep DEMO and LIVE secrets physically/logically distinct.

`VERIFY_AGAINST_BROKER_SPEC`: session creation fields, CST/X-SECURITY-TOKEN header details, refresh semantics, inactivity timeout, API key lifecycle, 2FA policy and rate limits.

## 5.5 Current API behavior observed — revalidate

The official Capital.com public API documentation was checked on **23 December 2026**. The following values are implementation observations, not permanent constants. Every item is `VERIFY_AGAINST_BROKER_SPEC` before implementation and deployment:

- DEMO and production have separate base URLs; REST access uses a session created through `POST /session`.
- REST session inactivity expiry is documented as 10 minutes. WebSocket connections close after five minutes without messages in either direction; `ping` keeps the WebSocket connection/session alive. If the session ends, the WebSocket is closed and subscriptions must be recreated after a new session.
- `ping` must be sent more frequently than the five-minute WebSocket idle limit and before the 10-minute session inactivity limit; schedule with safety margin.
- The normal request rate is 10 requests/second per user for each endpoint. `POST /session` has a tighter limit of 1 request/second and 20 requests per five minutes per API key, plus 500 requests per five minutes per client IP. `GET /session/encryptionKey` has its own 1 request/second and 20 per five-minute API-key limit.
- WebSocket subscriptions allow up to 40 instruments for `marketData.subscribe` **and separately** up to 40 instruments for `OHLCMarketData.subscribe` on each connection. A connection that cannot receive updates in time may be closed with code `4500`.
- The documentation currently states 1,000 requests/hour per user for each of `POST /positions` and `POST /workingorders`, separately counted for DEMO and LIVE. A pending-order `PUT /workingorders/{dealId}` counts against the working-order request budget.
- Several list parameters, including market epic/market-ID requests, are capped at 50 items per request. The platform must page/chunk supported requests and honor `429` responses rather than repeatedly retrying.
- The documentation says 2FA should be enabled before API key generation.
- Switching account type with `PUT /session` removes WebSocket subscriptions even if the socket remains connected; the adapter must resubscribe and verify data flow.

The official API notes that stop-loss and take-profit values cannot be set when trading **real stocks**. Do not generalize this to every CFD equity instrument; product type and exact account/instrument capability must be confirmed before enabling protection behavior.

All these limits and semantics must live in a versioned broker capability profile, with conservative local scheduling and conformance tests. Do not hard-code provider limits in strategy code. See <https://open-api.capital.com/> and the API's current FAQ/changelog.

## 5.6 Account discovery and operator selection

Protected discovery sequence:

1. Operator enters broker credentials in a protected server-side secret workflow.
2. Backend authenticates against DEMO only during the initial integration milestone.
3. Adapter retrieves accounts and normalizes environment/account identifiers.
4. UI presents account type, account identifier masked for display, currency, balance/equity/margin and broker-reported account preferences.
5. Operator explicitly selects the intended account.
6. Backend stores a stable account binding; UI confirmation alone is not trusted.
7. Re-read the selected account and environment server-side and verify it matches the selected reference.
8. Persist discovery timestamp, capability snapshot and evidence hash; credentials remain in secret storage.

No account selection or credential entry authorizes LIVE order placement.

## 5.7 Instrument master and category support

Requested initial candidate categories: forex, commodities, cryptocurrencies, indices, interest rates, equities/shares and bonds. Availability is instrument-, account-, region-, market-hour- and product-specific. The adapter must discover actual broker epics and metadata. A broad category label must never be treated as proof of product support.

Required metadata where supplied: broker epic, canonical instrument ID, display name, asset category, CFD/underlying product type, quote currency, contract size/value, minimum/maximum deal size, deal-size increment, tick size, decimal precision, minimum stop/limit distance, margin/leverage, trading hours, market status, financing/funding terms, expiry/roll behavior and allowed order/stop types.

Missing or stale metadata that affects price, size, margin or stop validity blocks trade construction.

## 5.8 Market data adapter

Normalize each quote into `{instrument_id, broker_epic, bid, ask, broker_timestamp, received_at, sequence_if_available, source, quality_state}`. Validate `bid > 0`, `ask >= bid`, timestamp order, maximum age, spread sanity, duplicate sequence, gaps and reconnect recovery. No fabricated midpoint or interpolated price can be used as an executable quote.

For candle history, normalize OHLCV and timeframe with explicit timezone and bar-close semantics. Track history checkpoints and backfill gaps after outage. Record source and adjustment/correction provenance.

## 5.9 Order and position semantics

Every operation is explicitly capability-gated:

- create market/limit/stop entry only if supported for selected account and instrument;
- amend/cancel working order only where broker state and lifecycle permit;
- close/reduce full or partial position only if allowed by product and size increment;
- attach/amend stop-loss and take-profit only when supported;
- reconcile deal/position identifiers and netting/hedging account mode.

`VERIFY_AGAINST_BROKER_SPEC`: order endpoint contracts, accepted enum values, quote/dealing references, time-in-force semantics, guaranteed stop options, stop-distance constraints, position IDs, partial close semantics, netting/hedging behavior, margin fields, market order execution constraints and all account-specific capabilities.

Never assume a stop order is guaranteed or server-hosted. Verify broker acknowledgement and subsequent retrieval.

## 5.10 Broker conformance tests

A Capital.com adapter is not accepted based on successful login alone. Contract tests must cover:

- correct DEMO/production environment isolation;
- credential redaction and session expiry/reconnect;
- account discovery and operator-selected account verification;
- rate limiting and subscription limit behavior;
- instrument discovery/precision/size-step normalization;
- quote freshness, WebSocket heartbeat, reconnect and gap recovery;
- historical data timezone and bar semantics;
- create/amend/cancel/close lifecycle in DEMO;
- order submission timeout and UNKNOWN state recovery;
- partial fills, rejected orders, cancelled orders and broker manual/external actions;
- stop/limit validation and broker-reported protection state;
- reconciliation and account preference changes.

## 5.11 Multi-broker future support

No provider-specific field may leak into strategy logic. Adapters must declare capabilities and unsupported operations. A future broker must pass the same conformance suite plus product-specific tests before being enabled. Smart routing is an optional later layer and must not be claimed for the initial single-broker CFD connector.
