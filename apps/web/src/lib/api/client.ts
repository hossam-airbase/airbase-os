import type { User } from "firebase/auth";
import type {
  AiAdvisoryResponse,
  AutomationMode,
  BrokerAccountInfo,
  BrokerActivityItem,
  BrokerEnvironment,
  BrokerPosition,
  BrokerTransactionItem,
  CandleResolution,
  InstrumentSpec,
  MarketCandle,
  MarketRegimeResult,
  OrderDirection,
  PositionHealthAssessment,
  RiskPolicyConfig,
  StrategyLifecycleStage,
  WorkingOrder,
} from "@airbase/domain/types.ts";

export class AirbaseApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AirbaseApiError";
  }
}

export interface AirbaseIdentity {
  authenticated: true;
  subject: string;
  email?: string;
  issuer: string;
  auth_time: number;
  authorization?: string;
}

export interface OperatorSettings {
  id: number;
  userUid: string;
  automationMode: AutomationMode;
  activeEnvironment: BrokerEnvironment;
  activeAccountId: string | null;
  theme: "dark" | "light";
  density: "focused" | "command";
  defaultEpic: string | null;
  watchlistEpics: string[];
  updatedAt: string;
}

export interface BrokerStatePayload {
  connected: boolean;
  environment: BrokerEnvironment;
  capturedAt: string;
  account: BrokerAccountInfo | null;
  positions: BrokerPosition[];
  workingOrders: WorkingOrder[];
  activity: BrokerActivityItem[];
  transactions: BrokerTransactionItem[];
  reconciliation: {
    runId: string;
    status: string;
    brokerPositionsCount: number;
    internalPositionsCount: number;
    discrepanciesCount: number;
  } | null;
  killSwitch: { active: boolean; reason: string } | null;
  riskPolicy: RiskPolicyConfig | null;
}

export interface CandlesPayload {
  epic: string;
  resolution: CandleResolution;
  environment: BrokerEnvironment;
  source: "capital_com";
  receivedAt: string;
  candles: MarketCandle[];
  regime: MarketRegimeResult;
  latestSpread: number | null;
  indicators: {
    sma20: Array<number | null>;
    ema20: Array<number | null>;
    ema50: Array<number | null>;
    bollinger: {
      upper: Array<number | null>;
      middle: Array<number | null>;
      lower: Array<number | null>;
      width: Array<number | null>;
    };
    rsi14: Array<number | null>;
    macd: {
      macd: Array<number | null>;
      signal: Array<number | null>;
      histogram: Array<number | null>;
    };
    atr14: Array<number | null>;
    adx14: {
      adx: Array<number | null>;
      plusDI: Array<number | null>;
      minusDI: Array<number | null>;
    };
    chandelier: {
      longExit: Array<number | null>;
      shortExit: Array<number | null>;
    };
    psar: Array<number | null>;
  };
}

export interface StrategyRecord {
  strategyId: string;
  userUid: string;
  code: string;
  name: string;
  category: string;
  description: string;
  lifecycleStage: StrategyLifecycleStage;
  activeVersion: number;
  versions: Array<{
    versionId: string;
    version: number;
    allowedRegimes: string[];
    parameters: Record<string, number | string | boolean>;
    exitPolicy: string;
    createdAt: string;
  }>;
  deployments: Array<{
    deploymentId: string;
    accountId: string;
    environment: BrokerEnvironment;
    epics: string[];
    resolution: CandleResolution;
    riskBudgetPct: string;
    enabled: boolean;
  }>;
}

export interface BacktestResultPayload {
  runId: string;
  result: {
    barCount: number;
    fromTime: string | null;
    toTime: string | null;
    initialEquity: number;
    finalEquity: number;
    netProfit: number;
    totalReturnPct: number;
    totalTrades: number;
    winRate: number;
    profitFactor: number | null;
    expectancy: number;
    sharpeRatio: number | null;
    sortinoRatio: number | null;
    calmarRatio: number | null;
    recoveryFactor: number | null;
    maxDrawdownPct: number;
    avgMaeR: number;
    avgMfeR: number;
    maxConsecutiveLosses: number;
    equityCurve: Array<{ time: string | number; equity: number; drawdownPct?: number }>;
    trades: Array<{
      direction: OrderDirection;
      entryTime: string | number;
      exitTime: string | number;
      entryPrice: number;
      exitPrice: number;
      pnl?: number;
      netPnl?: number;
      rMultiple: number;
      maeR: number;
      mfeR: number;
      exitReason: string;
    }>;
    walkForward: Array<{
      windowIndex: number;
      trades: number;
      netProfit?: number;
      netPnl?: number;
      profitFactor: number | null;
      winRate: number;
    }>;
    monteCarlo: {
      simulations: number;
      p5FinalEquity: number;
      p50FinalEquity: number;
      p95FinalEquity: number;
      p95MaxDrawdownPct: number;
    };
    simulation?: {
      engineVersion: string;
      deterministicHash: string;
      barOrderingMode: "ADAPTIVE" | "CONSERVATIVE_SL_FIRST" | "O_L_H_C" | "O_H_L_C";
      latencyMs: number;
      probSlippage: number;
      probFillOnLimit: number;
      eventsProcessed: number;
      orderEventsCount: number;
      ocoCancellations: number;
      latencyQueueReleases: number;
      sampleEvents: Array<{
        seq: number;
        tsMs: number;
        isoTime: string;
        topic: string;
        category: string;
        type: string;
        payload: Record<string, unknown>;
      }>;
    };
  };
}

export interface BacktestHistoryRow {
  runId: string;
  strategyCode: string;
  epic: string;
  resolution: string;
  barCount: number;
  initialEquity: string;
  finalEquity: string;
  totalTrades: number;
  winRate: string;
  profitFactor: string | null;
  expectancy: string;
  sharpeRatio: string | null;
  maxDrawdownPct: string;
  createdAt: string;
}

export interface AiLedgerPayload {
  providers: {
    gemini: { configured: boolean; model: string };
    openai: { configured: boolean; model: string };
  };
  requests: Array<{
    requestId: string;
    provider: string;
    model: string;
    taskType: string;
    instrument: string | null;
    positionDealId: string | null;
    status: string;
    latencyMs: number | null;
    errorMessage: string | null;
    createdAt: string;
  }>;
  responses: Array<{
    responseId: string;
    requestId: string;
    provider: string;
    model: string;
    action: string;
    marketRegime: string;
    confidence: string;
    evidence: string[];
    riskAssessment: {
      thesisValid: boolean;
      recommendedStopChange: boolean;
      portfolioRiskIncreased: boolean;
      notes: string;
    };
    expiresAt: string;
    createdAt: string;
  }>;
}

export interface AuditBundlePayload {
  audits: Array<{
    eventId: string;
    accountId: string | null;
    environment: string;
    eventType: string;
    aggregateId: string | null;
    source: string;
    payload: Record<string, unknown>;
    recordedAt: string;
  }>;
  orderEvents: Array<{
    eventId: string;
    orderId: string;
    sequence: number;
    fromState: string | null;
    toState: string;
    reason: string;
    recordedAt: string;
  }>;
  reconciliations: Array<{
    runId: string;
    accountId: string;
    environment: string;
    status: string;
    brokerPositionsCount: number;
    internalPositionsCount: number;
    discrepanciesCount: number;
    ranAt: string;
  }>;
  apmeActions: Array<{
    actionId: string;
    accountId: string;
    environment: string;
    brokerDealId: string;
    instrument: string;
    recommendedAction: string;
    executed: boolean;
    marketRegime: string | null;
    healthScore: string | null;
    rMultiple: string | null;
    proposedStop: string | null;
    outcomeNote: string | null;
    createdAt: string;
  }>;
  safetyEvents: Array<{
    eventId: string;
    accountId: string;
    environment: string;
    eventType: string;
    actor: string;
    reason: string;
    recordedAt: string;
  }>;
}

export interface OrderSubmissionResponse {
  approved: boolean;
  orderId: string;
  state?: string;
  dealReference?: string;
  dealId?: string | null;
  confirmation?: Record<string, unknown>;
  risk?: {
    approved: boolean;
    policyVersion: number;
    reasons: string[];
    warnings: string[];
    metrics: Record<string, number>;
    positionModeEffect: string;
  };
  error?: string;
}

export async function airbaseRequest<T>(
  user: User,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!path.startsWith("/api/v1/") || path.startsWith("//")) {
    throw new Error("Airbase API paths must be same-origin /api/v1 paths.");
  }

  const token = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      credentials: "same-origin",
      referrerPolicy: "same-origin",
    });
  } catch (err) {
    throw new AirbaseApiError(
      err instanceof Error && err.message
        ? `Unable to reach the Airbase API server (${err.message}).`
        : "Unable to reach the Airbase API server.",
      503,
      "API_UNAVAILABLE",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (response.redirected || (contentType.includes("text/html") && !response.ok)) {
    throw new AirbaseApiError(
      "Your preview session needs to be refreshed. Reload the page and sign in again.",
      401,
      "PREVIEW_SESSION_EXPIRED",
    );
  }

  const body = contentType.includes("application/json")
    ? ((await response.json().catch(() => ({}))) as Record<string, unknown>)
    : ({} as Record<string, unknown>);
  if (!response.ok) {
    throw new AirbaseApiError(
      typeof body.error === "string" ? body.error : `Request failed (${response.status}).`,
      response.status,
      typeof body.code === "string" ? body.code : undefined,
      body,
    );
  }
  return body as T;
}

export const verifyBackendIdentity = (user: User) =>
  airbaseRequest<AirbaseIdentity>(user, "/api/v1/identity/me");

export const fetchSettings = (user: User) =>
  airbaseRequest<{ settings: OperatorSettings }>(user, "/api/v1/settings");

export const updateSettings = (
  user: User,
  patch: Partial<{
    automationMode: AutomationMode;
    activeEnvironment: BrokerEnvironment;
    activeAccountId: string | null;
    theme: "dark" | "light";
    density: "focused" | "command";
    defaultEpic: string | null;
    watchlistEpics: string[];
  }>,
) =>
  airbaseRequest<{ settings: OperatorSettings }>(user, "/api/v1/settings", {
    method: "PUT",
    body: JSON.stringify(patch),
  });

export const connectBroker = (
  user: User,
  payload: {
    environment: BrokerEnvironment;
    apiKey: string;
    identifier: string;
    apiPassword: string;
    saveToVault?: boolean;
  },
) =>
  airbaseRequest<{
    environment: BrokerEnvironment;
    brokerActiveAccountId: string | null;
    verifiedAccountId: string | null;
    accounts: BrokerAccountInfo[];
    vaultSaved: boolean;
    vaultNotice: string | null;
  }>(user, "/api/v1/broker/connect", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchBrokerAccounts = (user: User, env: BrokerEnvironment) =>
  airbaseRequest<{
    connected: boolean;
    environment: BrokerEnvironment;
    accounts: BrokerAccountInfo[];
    brokerActiveAccountId?: string | null;
    verifiedAccountId: string | null;
    hedgingMode?: boolean | null;
  }>(user, `/api/v1/broker/accounts?env=${env}`);

export const activateBrokerAccount = (
  user: User,
  payload: { environment: BrokerEnvironment; accountId: string; hedgingMode?: boolean },
) =>
  airbaseRequest<{ verifiedActive: boolean; account: BrokerAccountInfo }>(
    user,
    "/api/v1/broker/accounts",
    { method: "PUT", body: JSON.stringify(payload) },
  );

export const disconnectBroker = (user: User, env: BrokerEnvironment) =>
  airbaseRequest<{ disconnected: boolean; environment: BrokerEnvironment }>(
    user,
    `/api/v1/broker/accounts?env=${env}`,
    { method: "DELETE" },
  );

export const fetchBrokerState = (user: User, env: BrokerEnvironment) =>
  airbaseRequest<BrokerStatePayload>(user, `/api/v1/broker/state?env=${env}`);

export const searchMarkets = (
  user: User,
  env: BrokerEnvironment,
  params: { q?: string; epics?: string[] },
) => {
  const qs = new URLSearchParams({ env });
  if (params.q) qs.set("q", params.q);
  if (params.epics && params.epics.length > 0) qs.set("epics", params.epics.join(","));
  return airbaseRequest<{
    connected: boolean;
    environment: BrokerEnvironment;
    receivedAt: string;
    markets: InstrumentSpec[];
  }>(user, `/api/v1/broker/markets?${qs.toString()}`);
};

export const fetchMarketDetail = (user: User, env: BrokerEnvironment, epic: string) =>
  airbaseRequest<{ connected: boolean; detail: InstrumentSpec }>(
    user,
    `/api/v1/broker/markets?env=${env}&detailEpic=${encodeURIComponent(epic)}`,
  );

export const fetchCandles = (
  user: User,
  env: BrokerEnvironment,
  epic: string,
  resolution: CandleResolution,
  max = 200,
) =>
  airbaseRequest<CandlesPayload>(
    user,
    `/api/v1/broker/candles?env=${env}&epic=${encodeURIComponent(epic)}&resolution=${resolution}&max=${max}`,
  );

export const submitOrder = (
  user: User,
  payload: {
    environment: BrokerEnvironment;
    epic: string;
    direction: OrderDirection;
    size: number;
    stopLevel?: number | null;
    profitLevel?: number | null;
    guaranteedStop?: boolean;
    trailingStop?: boolean;
    isAutomated?: boolean;
    thesis?: string;
    strategyId?: string | null;
  },
) =>
  airbaseRequest<OrderSubmissionResponse>(user, "/api/v1/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const evaluateApmeCycle = (
  user: User,
  environment: BrokerEnvironment,
  autoExecute = false,
) =>
  airbaseRequest<{
    evaluatedAt: string;
    assessments: PositionHealthAssessment[];
    executedActions: Array<{ dealId: string; action: string; outcome: string }>;
  }>(user, "/api/v1/positions/manage", {
    method: "POST",
    body: JSON.stringify({ mode: "EVALUATE_ALL", environment, autoExecute }),
  });

export const modifyPositionStop = (
  user: User,
  payload: {
    environment: BrokerEnvironment;
    dealId: string;
    epic: string;
    stopLevel?: number | null;
    profitLevel?: number | null;
    trailingStop?: boolean;
  },
) =>
  airbaseRequest<{ ok: boolean }>(user, "/api/v1/positions/manage", {
    method: "POST",
    body: JSON.stringify({ mode: "MODIFY_STOP", ...payload }),
  });

export const closeBrokerPosition = (
  user: User,
  payload: {
    environment: BrokerEnvironment;
    dealId: string;
    epic: string;
    emergency?: boolean;
  },
) =>
  airbaseRequest<{ ok: boolean }>(user, "/api/v1/positions/manage", {
    method: "POST",
    body: JSON.stringify({ mode: "CLOSE", ...payload }),
  });

export const fetchRiskConfig = (user: User, env: BrokerEnvironment, accountId: string) =>
  airbaseRequest<{
    policy: RiskPolicyConfig;
    killSwitch: { active: boolean; reason: string };
  }>(user, `/api/v1/risk?env=${env}&accountId=${encodeURIComponent(accountId)}`);

export const updateRiskPolicy = (
  user: User,
  payload: Partial<RiskPolicyConfig> & { accountId: string; environment: BrokerEnvironment },
) =>
  airbaseRequest<{ policy: RiskPolicyConfig }>(user, "/api/v1/risk", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const toggleKillSwitch = (
  user: User,
  payload: {
    accountId: string;
    environment: BrokerEnvironment;
    active: boolean;
    reason: string;
    flattenOpenPositions?: boolean;
  },
) =>
  airbaseRequest<{
    killSwitch: { active: boolean; reason: string };
    closedDeals: Array<{ dealId: string; status: string }>;
  }>(user, "/api/v1/risk", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchStrategies = (user: User) =>
  airbaseRequest<{ strategies: StrategyRecord[] }>(user, "/api/v1/strategies");

export const updateStrategy = (
  user: User,
  payload: {
    strategyId: string;
    lifecycleStage?: StrategyLifecycleStage;
    parameters?: Record<string, number | string | boolean>;
    exitPolicy?: string;
  },
) =>
  airbaseRequest<{ ok: boolean; activeVersion: number }>(user, "/api/v1/strategies", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const deployStrategy = (
  user: User,
  payload: {
    strategyId: string;
    accountId: string;
    environment: BrokerEnvironment;
    epics: string[];
    resolution: CandleResolution;
    riskBudgetPct: number;
    enabled: boolean;
  },
) =>
  airbaseRequest<{ deploymentId: string; ok: boolean }>(user, "/api/v1/strategies", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const runBacktestRequest = (
  user: User,
  payload: {
    environment: BrokerEnvironment;
    strategyCode: string;
    epic: string;
    resolution: CandleResolution;
    barCount: number;
    initialEquity: number;
    riskPerTradePct: number;
    spreadPoints: number;
    slippagePoints: number;
    commissionPerUnit: number;
    useBreakEvenAtR?: number;
    maxHoldingBars?: number;
    barOrderingMode?: "ADAPTIVE" | "CONSERVATIVE_SL_FIRST" | "O_L_H_C" | "O_H_L_C";
    latencyMs?: number;
    probSlippage?: number;
    probFillOnLimit?: number;
  },
) =>
  airbaseRequest<BacktestResultPayload>(user, "/api/v1/backtest", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchBacktestRuns = (user: User) =>
  airbaseRequest<{ runs: BacktestHistoryRow[] }>(user, "/api/v1/backtest");

export const fetchAiLedger = (user: User) =>
  airbaseRequest<AiLedgerPayload>(user, "/api/v1/ai/advisory");

export const runAiAdvisory = (
  user: User,
  payload: {
    provider: "gemini" | "openai" | "both";
    environment: BrokerEnvironment;
    taskType:
      | "REGIME_REVIEW"
      | "POSITION_REVIEW"
      | "THESIS_EVALUATION"
      | "RISK_EXPLANATION"
      | "POST_TRADE_REVIEW";
    epic?: string | null;
    positionDealId?: string | null;
    notes?: string;
  },
) =>
  airbaseRequest<{
    outputs: AiAdvisoryResponse[];
    errors: Array<{ provider: string; error: string }>;
    disagreement: boolean;
  }>(user, "/api/v1/ai/advisory", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchAuditBundle = (user: User) =>
  airbaseRequest<AuditBundlePayload>(user, "/api/v1/audit");

export const runAutomationTick = (user: User, environment: BrokerEnvironment) =>
  airbaseRequest<{
    mode: AutomationMode;
    ran: boolean;
    reason?: string;
    checkedDeployments: number;
    signalsFound: number;
    ordersSubmitted: number;
    apmeActionsExecuted: number;
    notes?: string[];
    ranAt?: string;
  }>(user, "/api/v1/automation/tick", {
    method: "POST",
    body: JSON.stringify({ environment }),
  });
