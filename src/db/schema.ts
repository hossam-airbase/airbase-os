import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  jsonb,
  timestamp,
  uuid,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. Identity, Access & Workspace Preferences
// ============================================================================

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name"),
  role: varchar("role", { length: 32 }).notNull().default("operator"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const identityOperatorGrants = pgTable("identity_operator_grants", {
  grantId: uuid("grant_id").primaryKey(),
  subjectUid: text("subject_uid").notNull(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(), // DEMO | LIVE
  role: varchar("role", { length: 32 }).notNull(), // VIEWER | OPERATOR | RISK_ADMIN
  canExecuteManual: boolean("can_execute_manual").notNull().default(false),
  canEnableAuto: boolean("can_enable_auto").notNull().default(false),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_operator_grant_scope").on(t.subjectUid, t.accountId, t.environment),
]);

export const systemSettings = pgTable("system_settings", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull().unique().references(() => users.uid, { onDelete: "cascade" }),
  automationMode: varchar("automation_mode", { length: 16 }).notNull().default("OFF"), // OFF | MONITOR | MANAGE | FULL_AUTO
  activeEnvironment: varchar("active_environment", { length: 16 }).notNull().default("DEMO"),
  activeAccountId: varchar("active_account_id", { length: 128 }),
  theme: varchar("theme", { length: 16 }).notNull().default("dark"),
  density: varchar("density", { length: 16 }).notNull().default("focused"),
  defaultEpic: varchar("default_epic", { length: 64 }),
  watchlistEpics: jsonb("watchlist_epics").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 2. Broker Accounts & Envelope-Encrypted Credential Vault
// ============================================================================

export const brokerAccounts = pgTable("broker_accounts", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  brokerId: varchar("broker_id", { length: 32 }).notNull().default("capital_com"),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  accountName: varchar("account_name", { length: 128 }),
  environment: varchar("environment", { length: 16 }).notNull(), // DEMO | LIVE
  accountType: varchar("account_type", { length: 32 }).notNull().default("CFD"),
  status: varchar("status", { length: 32 }).notNull().default("ENABLED"),
  currency: varchar("currency", { length: 12 }),
  hedgingMode: boolean("hedging_mode"),
  balance: numeric("balance", { precision: 28, scale: 8 }),
  equity: numeric("equity", { precision: 28, scale: 8 }),
  availableFunds: numeric("available_funds", { precision: 28, scale: 8 }),
  marginUsed: numeric("margin_used", { precision: 28, scale: 8 }),
  isActiveSelection: boolean("is_active_selection").notNull().default(false),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_broker_account_user_env").on(t.userUid, t.brokerId, t.environment, t.accountId),
]);

export const brokerCredentialsVault = pgTable("broker_credentials_vault", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  brokerId: varchar("broker_id", { length: 32 }).notNull().default("capital_com"),
  environment: varchar("environment", { length: 16 }).notNull(), // DEMO | LIVE
  keyVersion: varchar("key_version", { length: 32 }).notNull().default("v1"),
  ivHex: varchar("iv_hex", { length: 64 }).notNull(),
  authTagHex: varchar("auth_tag_hex", { length: 64 }).notNull(),
  ciphertextBase64: text("ciphertext_base64").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_vault_user_broker_env").on(t.userUid, t.brokerId, t.environment),
]);

// ============================================================================
// 3. Normalized Instrument Catalog & Real Market Candle Cache
// ============================================================================

export const instruments = pgTable("instruments", {
  instrumentId: varchar("instrument_id", { length: 64 }).primaryKey(),
  brokerId: varchar("broker_id", { length: 32 }).notNull().default("capital_com"),
  brokerInstrumentId: varchar("broker_instrument_id", { length: 64 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  assetClass: varchar("asset_class", { length: 32 }).notNull(), // CURRENCIES | INDICES | COMMODITIES | SHARES | CRYPTO | BONDS | INTEREST_RATES
  baseCurrency: varchar("base_currency", { length: 16 }),
  quoteCurrency: varchar("quote_currency", { length: 16 }),
  marketStatus: varchar("market_status", { length: 32 }).notNull().default("UNKNOWN"),
  minimumSize: numeric("minimum_size", { precision: 28, scale: 10 }),
  maximumSize: numeric("maximum_size", { precision: 28, scale: 10 }),
  sizeIncrement: numeric("size_increment", { precision: 28, scale: 10 }),
  contractMultiplier: numeric("contract_multiplier", { precision: 28, scale: 10 }),
  pricePrecision: integer("price_precision"),
  leverageFactor: numeric("leverage_factor", { precision: 12, scale: 4 }),
  minStopDistance: numeric("min_stop_distance", { precision: 28, scale: 10 }),
  rawSpec: jsonb("raw_spec").$type<Record<string, unknown>>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketCandlesCache = pgTable("market_candles_cache", {
  epic: varchar("epic", { length: 64 }).notNull(),
  resolution: varchar("resolution", { length: 32 }).notNull(), // MINUTE | MINUTE_5 | MINUTE_15 | MINUTE_30 | HOUR | HOUR_4 | DAY
  bucketTime: timestamp("bucket_time", { withTimezone: true }).notNull(),
  openBid: numeric("open_bid", { precision: 28, scale: 10 }).notNull(),
  highBid: numeric("high_bid", { precision: 28, scale: 10 }).notNull(),
  lowBid: numeric("low_bid", { precision: 28, scale: 10 }).notNull(),
  closeBid: numeric("close_bid", { precision: 28, scale: 10 }).notNull(),
  openAsk: numeric("open_ask", { precision: 28, scale: 10 }).notNull(),
  highAsk: numeric("high_ask", { precision: 28, scale: 10 }).notNull(),
  lowAsk: numeric("low_ask", { precision: 28, scale: 10 }).notNull(),
  closeAsk: numeric("close_ask", { precision: 28, scale: 10 }).notNull(),
  volume: numeric("volume", { precision: 28, scale: 4 }).notNull().default("0"),
  source: varchar("source", { length: 32 }).notNull().default("capital_com"),
  ingestedAt: timestamp("ingested_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  primaryKey({ columns: [t.epic, t.resolution, t.bucketTime] }),
  index("ix_candles_epic_res_time").on(t.epic, t.resolution, t.bucketTime),
]);

// ============================================================================
// 4. Deterministic Risk Infrastructure (Preserved from migrations 0004–0010)
// ============================================================================

export const riskPolicies = pgTable("risk_policies", {
  policyId: uuid("policy_id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  version: integer("version").notNull().default(1),
  maxRiskPerTradePct: numeric("max_risk_per_trade_pct", { precision: 8, scale: 4 }).notNull().default("0.5000"),
  maxDailyLossPct: numeric("max_daily_loss_pct", { precision: 8, scale: 4 }).notNull().default("2.0000"),
  maxPortfolioDrawdownPct: numeric("max_portfolio_drawdown_pct", { precision: 8, scale: 4 }).notNull().default("6.0000"),
  maxOpenPositions: integer("max_open_positions").notNull().default(5),
  maxInstrumentExposurePct: numeric("max_instrument_exposure_pct", { precision: 8, scale: 4 }).notNull().default("20.0000"),
  maxMarginUtilizationPct: numeric("max_margin_utilization_pct", { precision: 8, scale: 4 }).notNull().default("40.0000"),
  maxSpreadPoints: numeric("max_spread_points", { precision: 18, scale: 8 }).notNull().default("5.00000000"),
  requireStopLoss: boolean("require_stop_loss").notNull().default(true),
  leverageCapCurrencies: integer("leverage_cap_currencies").notNull().default(30),
  leverageCapIndices: integer("leverage_cap_indices").notNull().default(20),
  leverageCapCommodities: integer("leverage_cap_commodities").notNull().default(20),
  leverageCapShares: integer("leverage_cap_shares").notNull().default(5),
  leverageCapCrypto: integer("leverage_cap_crypto").notNull().default(2),
  leverageCapBonds: integer("leverage_cap_bonds").notNull().default(5),
  leverageCapRates: integer("leverage_cap_rates").notNull().default(5),
  liveConfirmed: boolean("live_confirmed").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_risk_policy_account_env").on(t.userUid, t.accountId, t.environment),
]);

export const riskAccountLocks = pgTable("risk_account_locks", {
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.environment] })]);

export const riskKillSwitches = pgTable("risk_kill_switches", {
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  active: boolean("active").notNull().default(false),
  reason: varchar("reason", { length: 1000 }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedBy: varchar("updated_by", { length: 128 }).notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.environment] })]);

export const riskExposureReservations = pgTable("risk_exposure_reservations", {
  reservationId: uuid("reservation_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  idempotencyKey: uuid("idempotency_key").notNull(),
  orderId: uuid("order_id"),
  notional: numeric("notional", { precision: 28, scale: 12 }).notNull(),
  status: varchar("status", { length: 40 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_risk_reservation_idempotency").on(t.accountId, t.environment, t.idempotencyKey),
  index("ix_risk_reservation_order").on(t.accountId, t.environment, t.orderId),
]);

export const riskDispatchFences = pgTable("risk_dispatch_fences", {
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  idempotencyKey: uuid("idempotency_key").notNull(),
  decision: varchar("decision", { length: 16 }).notNull(), // AUTHORIZED | BLOCKED
  decidedAt: timestamp("decided_at", { withTimezone: true }).defaultNow().notNull(),
  reason: varchar("reason", { length: 1000 }).notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.environment, t.idempotencyKey] })]);

export const riskReservationSettlements = pgTable("risk_reservation_settlements", {
  settlementId: uuid("settlement_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  orderId: uuid("order_id").notNull(),
  brokerFillId: varchar("broker_fill_id", { length: 160 }).notNull(),
  fillNotional: numeric("fill_notional", { precision: 28, scale: 12 }).notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
});

export const riskProtectiveExitFences = pgTable("risk_protective_exit_fences", {
  fenceId: uuid("fence_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  brokerDealId: varchar("broker_deal_id", { length: 128 }).notNull(),
  action: varchar("action", { length: 32 }).notNull(),
  decision: varchar("decision", { length: 16 }).notNull(),
  reason: varchar("reason", { length: 1000 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const riskSafetyAuditEvents = pgTable("risk_safety_audit_events", {
  eventId: uuid("event_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  actor: varchar("actor", { length: 128 }).notNull(),
  reason: varchar("reason", { length: 1000 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 5. OMS, Execution Lifecycle, Fills, Positions & Reconciliation (0001–0014)
// ============================================================================

export const orders = pgTable("orders", {
  orderId: uuid("order_id").primaryKey(),
  clientOrderId: uuid("client_order_id").notNull().unique(),
  commandId: uuid("command_id").notNull().unique(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  direction: varchar("direction", { length: 8 }).notNull(), // BUY | SELL
  orderType: varchar("order_type", { length: 24 }).notNull().default("MARKET"),
  orderKind: varchar("order_kind", { length: 24 }).notNull().default("ENTRY"),
  quantity: numeric("quantity", { precision: 28, scale: 12 }).notNull(),
  requestedPrice: numeric("requested_price", { precision: 28, scale: 12 }),
  stopLevel: numeric("stop_level", { precision: 28, scale: 12 }),
  limitLevel: numeric("limit_level", { precision: 28, scale: 12 }),
  brokerDealReference: varchar("broker_deal_reference", { length: 160 }),
  brokerDealId: varchar("broker_deal_id", { length: 160 }),
  strategyId: uuid("strategy_id"),
  decisionId: uuid("decision_id"),
  status: varchar("status", { length: 40 }).notNull(),
  rejectionReason: varchar("rejection_reason", { length: 1000 }),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ix_orders_acct_env_status").on(t.accountId, t.environment, t.status)]);

export const orderLifecycleHeads = pgTable("order_lifecycle_heads", {
  orderId: uuid("order_id").primaryKey().references(() => orders.orderId, { onDelete: "cascade" }),
  currentState: varchar("current_state", { length: 40 }).notNull(),
  sequence: integer("sequence").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const orderLifecycleEvents = pgTable("order_lifecycle_events", {
  eventId: uuid("event_id").primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.orderId, { onDelete: "cascade" }),
  sequence: integer("sequence").notNull(),
  fromState: varchar("from_state", { length: 40 }),
  toState: varchar("to_state", { length: 40 }).notNull(),
  reason: varchar("reason", { length: 1000 }),
  correlationId: uuid("correlation_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("uq_order_lifecycle_seq").on(t.orderId, t.sequence)]);

export const fills = pgTable("fills", {
  fillId: uuid("fill_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  orderId: uuid("order_id"),
  brokerFillId: varchar("broker_fill_id", { length: 160 }).notNull(),
  direction: varchar("direction", { length: 8 }).notNull(),
  quantity: numeric("quantity", { precision: 28, scale: 12 }).notNull(),
  price: numeric("price", { precision: 28, scale: 12 }).notNull(),
  commission: numeric("commission", { precision: 28, scale: 12 }).notNull().default("0"),
  currency: varchar("currency", { length: 12 }).notNull(),
  executedAt: timestamp("executed_at", { withTimezone: true }).notNull(),
  ingestedAt: timestamp("ingested_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_fills_broker_ref").on(t.accountId, t.environment, t.brokerFillId),
]);

export const fillCorrections = pgTable("fill_corrections", {
  correctionId: uuid("correction_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  originalBrokerFillId: varchar("original_broker_fill_id", { length: 160 }).notNull(),
  brokerCorrectionId: varchar("broker_correction_id", { length: 160 }).notNull(),
  action: varchar("action", { length: 12 }).notNull(), // VOID | REPLACE
  replacementDirection: varchar("replacement_direction", { length: 8 }),
  replacementQuantity: numeric("replacement_quantity", { precision: 28, scale: 12 }),
  replacementPrice: numeric("replacement_price", { precision: 28, scale: 12 }),
  replacementCommission: numeric("replacement_commission", { precision: 28, scale: 12 }),
  reason: text("reason").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
});

export const positions = pgTable("positions", {
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  brokerDealId: varchar("broker_deal_id", { length: 160 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  direction: varchar("direction", { length: 8 }).notNull(),
  size: numeric("size", { precision: 28, scale: 12 }).notNull(),
  averageEntryPrice: numeric("average_entry_price", { precision: 28, scale: 12 }).notNull(),
  stopLevel: numeric("stop_level", { precision: 28, scale: 12 }),
  limitLevel: numeric("limit_level", { precision: 28, scale: 12 }),
  initialRiskMoney: numeric("initial_risk_money", { precision: 28, scale: 8 }),
  currency: varchar("currency", { length: 12 }).notNull(),
  thesis: text("thesis"),
  managementPolicy: varchar("management_policy", { length: 64 }).notNull().default("ATR_ADAPTIVE"),
  lifecycleState: varchar("lifecycle_state", { length: 32 }).notNull().default("OPEN"),
  lastHealthScore: numeric("last_health_score", { precision: 8, scale: 4 }),
  realizedPnl: numeric("realized_pnl", { precision: 28, scale: 12 }).notNull().default("0"),
  status: varchar("status", { length: 24 }).notNull().default("OPEN"), // OPEN | CLOSED
  openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.environment, t.brokerDealId] })]);

export const positionEvents = pgTable("position_events", {
  eventId: uuid("event_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  brokerDealId: varchar("broker_deal_id", { length: 160 }),
  sourceEventKey: varchar("source_event_key", { length: 200 }).notNull(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("uq_position_event_source").on(t.accountId, t.environment, t.sourceEventKey),
]);

export const positionActions = pgTable("position_actions", {
  actionId: uuid("action_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  brokerDealId: varchar("broker_deal_id", { length: 160 }).notNull(),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  recommendedAction: varchar("recommended_action", { length: 40 }).notNull(),
  executed: boolean("executed").notNull().default(false),
  source: varchar("source", { length: 32 }).notNull(), // APME | MANUAL | AI_ADVISORY | EMERGENCY
  marketRegime: varchar("market_regime", { length: 48 }),
  healthScore: numeric("health_score", { precision: 8, scale: 4 }),
  confidence: numeric("confidence", { precision: 6, scale: 4 }),
  rMultiple: numeric("r_multiple", { precision: 10, scale: 4 }),
  previousStop: numeric("previous_stop", { precision: 28, scale: 12 }),
  proposedStop: numeric("proposed_stop", { precision: 28, scale: 12 }),
  evidence: jsonb("evidence").$type<string[]>().notNull().default([]),
  policyVersion: varchar("policy_version", { length: 32 }).notNull().default("apme-2.0.0"),
  outcomeNote: text("outcome_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const accountSnapshots = pgTable("account_snapshots", {
  snapshotId: uuid("snapshot_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  currency: varchar("currency", { length: 12 }).notNull(),
  balance: numeric("balance", { precision: 28, scale: 8 }).notNull(),
  equity: numeric("equity", { precision: 28, scale: 8 }).notNull(),
  availableFunds: numeric("available_funds", { precision: 28, scale: 8 }).notNull(),
  marginUsed: numeric("margin_used", { precision: 28, scale: 8 }).notNull(),
  unrealizedPnl: numeric("unrealized_pnl", { precision: 28, scale: 8 }).notNull(),
  openPositionsCount: integer("open_positions_count").notNull().default(0),
  capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ix_acct_snap_time").on(t.accountId, t.environment, t.capturedAt)]);

export const reconciliationRuns = pgTable("reconciliation_runs", {
  runId: uuid("run_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  status: varchar("status", { length: 32 }).notNull(), // CLEAN | DISCREPANCY | FAILED
  brokerPositionsCount: integer("broker_positions_count").notNull(),
  internalPositionsCount: integer("internal_positions_count").notNull(),
  discrepanciesCount: integer("discrepancies_count").notNull().default(0),
  summary: jsonb("summary").$type<Record<string, unknown>>().notNull().default({}),
  ranAt: timestamp("ran_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reconciliationDiscrepancies = pgTable("reconciliation_discrepancies", {
  discrepancyId: uuid("discrepancy_id").primaryKey(),
  runId: uuid("run_id").notNull().references(() => reconciliationRuns.runId, { onDelete: "cascade" }),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  discrepancyType: varchar("discrepancy_type", { length: 64 }).notNull(),
  instrument: varchar("instrument", { length: 64 }),
  brokerDealId: varchar("broker_deal_id", { length: 160 }),
  expectedValue: text("expected_value"),
  actualValue: text("actual_value"),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 6. Strategy Registry, Market Regimes, Backtesting & Decisions
// ============================================================================

export const strategies = pgTable("strategies", {
  strategyId: uuid("strategy_id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  code: varchar("code", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  category: varchar("category", { length: 48 }).notNull(), // TREND | BREAKOUT | MEAN_REVERSION | MOMENTUM | REGIME_ADAPTIVE
  description: text("description").notNull(),
  lifecycleStage: varchar("lifecycle_stage", { length: 32 }).notNull().default("RESEARCH"), // RESEARCH | BACKTESTED | VALIDATED | DEMO | SHADOW | LIVE_PILOT | PRODUCTION | SUSPENDED
  activeVersion: integer("active_version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("uq_strategy_user_code").on(t.userUid, t.code)]);

export const strategyVersions = pgTable("strategy_versions", {
  versionId: uuid("version_id").primaryKey(),
  strategyId: uuid("strategy_id").notNull().references(() => strategies.strategyId, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  allowedRegimes: jsonb("allowed_regimes").$type<string[]>().notNull().default([]),
  parameters: jsonb("parameters").$type<Record<string, number | string | boolean>>().notNull(),
  exitPolicy: varchar("exit_policy", { length: 64 }).notNull().default("ATR_ADAPTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("uq_strategy_version_num").on(t.strategyId, t.version)]);

export const strategyDeployments = pgTable("strategy_deployments", {
  deploymentId: uuid("deployment_id").primaryKey(),
  strategyId: uuid("strategy_id").notNull().references(() => strategies.strategyId, { onDelete: "cascade" }),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  epics: jsonb("epics").$type<string[]>().notNull().default([]),
  resolution: varchar("resolution", { length: 32 }).notNull().default("MINUTE_15"),
  riskBudgetPct: numeric("risk_budget_pct", { precision: 8, scale: 4 }).notNull().default("0.2500"),
  enabled: boolean("enabled").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketRegimes = pgTable("market_regimes", {
  regimeId: uuid("regime_id").primaryKey(),
  epic: varchar("epic", { length: 64 }).notNull(),
  resolution: varchar("resolution", { length: 32 }).notNull(),
  regime: varchar("regime", { length: 48 }).notNull(),
  confidence: numeric("confidence", { precision: 6, scale: 4 }).notNull(),
  uncertainty: numeric("uncertainty", { precision: 6, scale: 4 }).notNull(),
  features: jsonb("features").$type<Record<string, number | null>>().notNull(),
  classifiedAt: timestamp("classified_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ix_regime_epic_time").on(t.epic, t.classifiedAt)]);

export const tradeDecisions = pgTable("trade_decisions", {
  decisionId: uuid("decision_id").primaryKey(),
  accountId: varchar("account_id", { length: 128 }).notNull(),
  environment: varchar("environment", { length: 16 }).notNull(),
  strategyId: uuid("strategy_id"),
  instrument: varchar("instrument", { length: 64 }).notNull(),
  direction: varchar("direction", { length: 8 }).notNull(),
  expectedValue: numeric("expected_value", { precision: 18, scale: 8 }),
  riskApproved: boolean("risk_approved").notNull(),
  rationale: text("rationale").notNull(),
  marketRegime: varchar("market_regime", { length: 48 }),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  decidedAt: timestamp("decided_at", { withTimezone: true }).defaultNow().notNull(),
});

export const backtestRuns = pgTable("backtest_runs", {
  runId: uuid("run_id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  strategyId: uuid("strategy_id").references(() => strategies.strategyId, { onDelete: "set null" }),
  strategyCode: varchar("strategy_code", { length: 64 }).notNull(),
  epic: varchar("epic", { length: 64 }).notNull(),
  resolution: varchar("resolution", { length: 32 }).notNull(),
  barCount: integer("bar_count").notNull(),
  fromTime: timestamp("from_time", { withTimezone: true }),
  toTime: timestamp("to_time", { withTimezone: true }),
  spreadPoints: numeric("spread_points", { precision: 18, scale: 8 }).notNull(),
  slippagePoints: numeric("slippage_points", { precision: 18, scale: 8 }).notNull(),
  initialEquity: numeric("initial_equity", { precision: 20, scale: 4 }).notNull(),
  finalEquity: numeric("final_equity", { precision: 20, scale: 4 }).notNull(),
  totalTrades: integer("total_trades").notNull(),
  winRate: numeric("win_rate", { precision: 8, scale: 4 }).notNull(),
  profitFactor: numeric("profit_factor", { precision: 12, scale: 4 }),
  expectancy: numeric("expectancy", { precision: 18, scale: 6 }).notNull(),
  sharpeRatio: numeric("sharpe_ratio", { precision: 10, scale: 4 }),
  sortinoRatio: numeric("sortino_ratio", { precision: 10, scale: 4 }),
  calmarRatio: numeric("calmar_ratio", { precision: 10, scale: 4 }),
  maxDrawdownPct: numeric("max_drawdown_pct", { precision: 8, scale: 4 }).notNull(),
  metrics: jsonb("metrics").$type<Record<string, unknown>>().notNull(),
  parameters: jsonb("parameters").$type<Record<string, number | string | boolean>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 7. AI Model Gateway Ledger & Immutable System Audit
// ============================================================================

export const aiRequests = pgTable("ai_requests", {
  requestId: uuid("request_id").primaryKey(),
  userUid: text("user_uid").notNull().references(() => users.uid, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 32 }).notNull(), // gemini | openai
  model: varchar("model", { length: 64 }).notNull(),
  taskType: varchar("task_type", { length: 48 }).notNull(), // REGIME | POSITION_REVIEW | THESIS | RISK_EXPLAIN | POST_TRADE
  instrument: varchar("instrument", { length: 64 }),
  positionDealId: varchar("position_deal_id", { length: 160 }),
  promptVersion: varchar("prompt_version", { length: 32 }).notNull().default("amg-2.0.0"),
  status: varchar("status", { length: 24 }).notNull(), // SUCCEEDED | FAILED | REJECTED_SCHEMA
  latencyMs: integer("latency_ms"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const aiResponses = pgTable("ai_responses", {
  responseId: uuid("response_id").primaryKey(),
  requestId: uuid("request_id").notNull().references(() => aiRequests.requestId, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 32 }).notNull(),
  model: varchar("model", { length: 64 }).notNull(),
  action: varchar("action", { length: 40 }).notNull(),
  marketRegime: varchar("market_regime", { length: 48 }).notNull(),
  confidence: numeric("confidence", { precision: 6, scale: 4 }).notNull(),
  evidence: jsonb("evidence").$type<string[]>().notNull(),
  riskAssessment: jsonb("risk_assessment").$type<Record<string, unknown>>().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  rawPayload: jsonb("raw_payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditEvents = pgTable("audit_events", {
  eventId: uuid("event_id").primaryKey(),
  userUid: text("user_uid"),
  accountId: varchar("account_id", { length: 128 }),
  environment: varchar("environment", { length: 16 }),
  eventType: varchar("event_type", { length: 80 }).notNull(),
  aggregateId: varchar("aggregate_id", { length: 160 }),
  source: varchar("source", { length: 48 }).notNull(),
  correlationId: uuid("correlation_id"),
  causationId: uuid("causation_id"),
  schemaVersion: varchar("schema_version", { length: 16 }).notNull().default("2.0"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ix_audit_time").on(t.recordedAt)]);
