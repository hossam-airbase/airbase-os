# 11. Data, Event and Black Box Architecture

## 11.1 Data architecture principles

Use domain-owned transactional records, event outbox/inbox, market-data/time-series storage and immutable object artifacts. The database is authoritative for internal application state; the broker is authoritative for external trading state. Caches are disposable read optimizations, not financial records.

## 11.2 Core logical data domains

- Identity, service principals, roles and sessions.
- Broker provider, account binding, environment and capability snapshots.
- Instrument master and metadata revisions.
- Market quote/bar history and sync checkpoints.
- Indicator definitions/versions and calculation outputs.
- Strategy projects, immutable versions, parameters, dependencies and promotion evidence.
- Missions, fleet instances, agent runs and TradeIntents.
- Risk policies, risk decisions, capacity reservations and kill-switch states.
- Orders, broker acknowledgements, fills/deals, positions and reconciliation cases.
- ITME decisions, protection amendments and position snapshots.
- Operational/trading modes, lifecycle transitions and live authorizations.
- Events, outbox/inbox, audit journal and Black Box chain.
- Backtest, simulation, paper and model-evaluation runs.
- Workspaces, chart layouts, drawings, preferences and notifications.

## 11.3 Decimal and time discipline

Use database `NUMERIC/DECIMAL` types for prices, money, sizes, rates and contract values. Store currency separately and record conversions/rates used for risk/P&L. Store timestamps in UTC with source timezone/session metadata and monotonic receive sequence where available. Preserve original broker timestamp and received timestamp separately. Use database constraints for non-negative quantities, valid states and unique idempotency keys.

## 11.4 Transactional outbox/inbox

Business state change and outbox event are written in one transaction. Dispatcher publishes events and marks delivery attempt. Consumer stores inbox/deduplication marker in the same transaction as its state update. Retries are at-least-once and handlers are idempotent. Failed events are visible in dead-letter state with replay permission and audit trail.

## 11.5 Black Box objectives

The Black Box reconstructs the full causal chain of a trade and explains what the platform knew, decided, authorized, submitted and received. Required event families:

- source market observation and data-quality transition;
- feature/indicator and regime assessment;
- strategy artifact/version and TradeIntent;
- AI advisory input/output and model/schema version, if used;
- mission/policy/authorization state;
- risk decision, sizing inputs, reservation and canonical plan hash;
- OMS/EMS request, idempotency key, broker request/response references;
- broker order/deal/position confirmation and raw payload hash;
- ITME decisions, stop/partial/exit requests and broker confirmations;
- operator action, approval, configuration change and kill switch;
- reconciliation differences, resolution and final P&L attribution.

Clearly distinguish market fact, deterministic computation, model-generated interpretation, human approval, platform action and broker-confirmed outcome.

## 11.6 Tamper-evident hash chain

Canonicalize each event using a stable schema/version, UTF-8 encoding, deterministic key order, normalized decimal/timestamp representation and explicit null handling. Let `H_prev` be the previous chain hash and `E_canonical` the canonical event bytes:

`H_n = SHA256(H_prev || E_canonical)`

Each record stores event ID, sequence, previous hash, current hash, schema version, event payload/reference and timestamp. Periodically anchor chain heads to a separately protected store or signed checkpoint. Hash chaining detects alteration; it does not by itself prove source truth, prevent deletion by a privileged attacker, or provide legal nonrepudiation. Apply access control, retention, immutable backups and external anchoring.

## 11.7 Corrections and replay

Never edit or delete an already committed event to correct a mistake. Append a correction/superseding event referencing the original event ID, reason, actor, evidence and correction timestamp. Rebuild projections by deterministic replay from the immutable source stream and recorded rule versions. Corrections affect current projections while preserving the historical facts and prior decisions as originally made.

## 11.8 Black Box APIs and exports

Provide trade timeline retrieval, event provenance, chain verification, replay simulation, mission debrief export and restricted raw payload access. PII, account identifiers and secrets are redacted/masked based on role. Export bundles include event schema, versions, hashes and integrity report.

## 11.9 Retention and backup

Retention periods are owner/legal-policy decisions. Keep encrypted backups, point-in-time recovery where supported, immutable/offsite copies and regular restore tests. Audit and trade evidence must not be deleted by ordinary dashboard actions. Data retention and legal obligations require jurisdiction-specific review before LIVE deployment.
