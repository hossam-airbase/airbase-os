# 26. Database Schema and Event Contracts

## 26.1 Relational schema baseline

The following is a logical table catalogue for PostgreSQL. Exact column types, constraints and normalization should be finalized in migrations after repository review. Primary keys are UUID/opaque IDs unless a provider reference requires a separate indexed value.

| Table | Key fields / purpose |
|---|---|
| `operators` | operator ID, identity subject, status, created/updated |
| `roles`, `operator_roles` | role definitions and scope bindings |
| `service_principals` | workload identity, capabilities, status |
| `broker_providers` | provider code, adapter version, capability schema |
| `broker_accounts` | local account ref, provider, environment, masked identity, currency, selected state |
| `broker_account_capabilities` | account ref, capability snapshot/version/hash, verified timestamp |
| `secret_references` | provider/account, vault reference, rotation metadata; never secret plaintext |
| `instruments` | canonical ID, category, normalized identity |
| `instrument_provider_mappings` | canonical ID, provider epic, product type, effective metadata version |
| `instrument_metadata_versions` | precision, contract size/value, size step, margin, hours, stop rules, funding, source hash |
| `market_quotes` | quote ID, instrument, provider timestamp, received timestamp, bid/ask, quality, payload hash |
| `market_bars` | instrument, timeframe, bar interval, OHLC, volume/tick data, source/revision |
| `market_sync_checkpoints` | provider, instrument, timeframe, last complete interval, gap status |
| `indicator_definitions`, `indicator_versions` | stable ID, version, source hash, metadata, license, built-in/custom flag |
| `indicator_parameters` | version, schema, defaults and allowed bounds |
| `strategy_definitions`, `strategy_versions` | strategy identity, version, source hash, artifact, dependencies, state schema |
| `strategy_instances` | version, mission, runtime state, health and worker reference |
| `strategy_test_runs` | data snapshot, config, execution model, metrics, evidence hash |
| `missions` | account, strategy/version, objective, risk policy, state, expiry |
| `trade_intents` | proposal schema, source refs, status, expiry, idempotency key |
| `risk_policies`, `risk_policy_versions` | thresholds, units, scopes, approvals, effective date |
| `risk_decisions` | plan hash, verdict, reason codes, input snapshot, policy version |
| `risk_reservations` | reservation ID, plan hash, amount, expiry, state, commit/release facts |
| `orders` | local order ID, account, plan hash, state, requested/filled/remainder sizes, broker refs |
| `order_events` | immutable normalized/raw provider transition references |
| `executions` | fill/deal ID, order ID, quantity, price, costs, timestamp, broker payload hash |
| `positions` | local projection, broker position ref, quantity, average price, state/version |
| `position_snapshots` | broker/derived snapshot, mark quote ref, P&L/margin, quality |
| `itme_decisions` | decision inputs/policy/action/reason, position version and source refs |
| `protection_commands` | stop/target/partial action, state, broker acknowledgement and confirmation |
| `reconciliation_runs`, `reconciliation_cases` | source snapshots, diffs, incident status and resolution event |
| `operating_mode_transitions` | from/to, actor, timestamp, policy and reason |
| `platform_lifecycle_events` | lifecycle transition, readiness evidence and worker state |
| `live_authorizations` | account, operator, environment, scopes, expiry/revocation, policy hash |
| `outbox_events`, `inbox_events` | durable dispatch and consumer deduplication |
| `blackbox_events`, `blackbox_chain_heads` | event envelope, sequence, prev/current hash, anchor refs |
| `configuration_profiles`, `configuration_versions` | scoped settings, schema and immutable version/diff |
| `workspaces`, `workspace_versions` | layout JSON, drawings, schema/version and owner |
| `notifications`, `notification_preferences` | event reference, severity, delivery, acknowledgement, audio preferences |

## 26.2 Critical constraints and indexes

- Unique `(provider, environment, broker_account_identifier)` for verified account bindings.
- Unique `(provider, provider_epic, effective_version)` for instrument mappings.
- Unique idempotency key and client order reference per account/environment scope.
- Unique `(consumer_name, event_id)` for inbox deduplication.
- Unique `(chain_id, sequence_number)` and immutable chain hash fields for Black Box events.
- Index orders by `(account_id, status, updated_at)`; positions by `(account_id, state)`; reservations by `(account_id, state, expires_at)`; events by `(aggregate_id, sequence)` and `(correlation_id)`.
- Foreign keys enforce mission/strategy/account linkage. Use soft archival or immutable events, not destructive cascade deletion for financial records.
- Use database transactions/constraints for reservations, idempotency and outbox atomicity.

## 26.3 Event envelope

```json
{
  "event_id": "uuid",
  "event_type": "OrderSubmissionRequested",
  "schema_version": 1,
  "occurred_at": "ISO-8601 UTC",
  "recorded_at": "ISO-8601 UTC",
  "producer": "oms-service",
  "aggregate_type": "Order",
  "aggregate_id": "uuid",
  "aggregate_version": 7,
  "correlation_id": "uuid",
  "causation_id": "uuid",
  "account_ref": "opaque-account-reference",
  "environment": "DEMO",
  "payload": {},
  "payload_hash": "sha256"
}
```

## 26.4 Core event catalogue

- `MarketQuoteReceived`, `MarketDataQualityChanged`, `MarketHistorySyncCompleted`.
- `RegimeAssessmentCreated`, `OpportunityDetected`, `TradeIntentSubmitted`, `TradeIntentRejected`.
- `RiskAssessmentApproved`, `RiskAssessmentRejected`, `RiskCapacityReserved`, `RiskReservationCommitted`, `RiskReservationReleased`.
- `OrderIntentPersisted`, `OrderSubmissionRequested`, `BrokerOrderAcknowledged`, `BrokerOrderRejected`, `OrderSubmissionUnknown`, `OrderPartiallyFilled`, `OrderFilled`, `OrderCancelRequested`, `OrderCancelled`.
- `BrokerPositionObserved`, `PositionReconciled`, `ReconciliationDiscrepancyDetected`, `ReconciliationResolved`.
- `ITMEDecisionRecorded`, `ProtectionAmendmentRequested`, `ProtectionBrokerConfirmed`, `PositionReductionRequested`, `PositionClosed`.
- `TradingModeChanged`, `PlatformLifecycleChanged`, `LiveAuthorizationGranted`, `LiveAuthorizationRevoked`, `KillSwitchTripped`, `KillSwitchReset`.
- `BlackBoxCorrectionAppended`, `MissionDebriefCompleted`.

Events are immutable facts or accepted commands. Commands and events must be differentiated. A request is not a broker-confirmed fact.

## 26.5 Migrations and schema evolution

Every schema change is versioned and tested forward/backward against supported deployments. Use additive migrations where possible; destructive changes require a staged migration plan, backup/restore plan and compatibility window. Event schemas are versioned; consumers must reject unsupported versions safely or use explicit upcasters. Never silently reinterpret old financial data with new units.

## 26.6 Data retention and privacy

Define retention by data category, legal requirement and product need. Market ticks may have different retention from financial audit events. Personal/account data is minimized and masked in analytics. Secrets and session tokens are never stored in event payloads. Audit deletion, legal hold and export require owner/admin governance and jurisdictional review.
