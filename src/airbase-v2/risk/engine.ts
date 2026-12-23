import type {
  AssetClass,
  AutomationMode,
  BrokerAccountInfo,
  BrokerEnvironment,
  BrokerPosition,
  InstrumentSpec,
  OrderDirection,
  RiskPolicyConfig,
} from "../domain/types.ts";

export const DEFAULT_RISK_POLICY: RiskPolicyConfig = {
  version: 1,
  maxRiskPerTradePct: 0.5,
  maxDailyLossPct: 2.0,
  maxPortfolioDrawdownPct: 6.0,
  maxOpenPositions: 5,
  maxInstrumentExposurePct: 20.0,
  maxMarginUtilizationPct: 40.0,
  maxSpreadPoints: 5.0,
  requireStopLoss: true,
  leverageCapCurrencies: 30,
  leverageCapIndices: 20,
  leverageCapCommodities: 20,
  leverageCapShares: 5,
  leverageCapCrypto: 2,
  leverageCapBonds: 5,
  leverageCapRates: 5,
  liveConfirmed: false,
};

export interface SizingInput {
  accountEquity: number;
  riskPct: number;
  entryPrice: number;
  stopPrice: number;
  instrument: Pick<
    InstrumentSpec,
    "assetClass" | "minimumSize" | "maximumSize" | "sizeIncrement" | "contractMultiplier" | "leverageFactor"
  >;
  policy: RiskPolicyConfig;
  userLeverageCap?: number;
  regulatoryLeverageCap?: number;
}

export interface SizingResult {
  quantity: number;
  monetaryRisk: number;
  stopDistance: number;
  notionalValue: number;
  effectiveLeverage: number;
  estimatedMarginRequired: number;
  constrainedBy: string | null;
}

export function getAssetClassLeverageCap(assetClass: AssetClass, policy: RiskPolicyConfig): number {
  switch (assetClass) {
    case "CURRENCIES": return policy.leverageCapCurrencies;
    case "INDICES": return policy.leverageCapIndices;
    case "COMMODITIES": return policy.leverageCapCommodities;
    case "SHARES": return policy.leverageCapShares;
    case "CRYPTO": return policy.leverageCapCrypto;
    case "BONDS": return policy.leverageCapBonds;
    case "INTEREST_RATES": return policy.leverageCapRates;
  }
}

export function calculateEffectiveLeverage(params: {
  userCap?: number;
  assetClassCap: number;
  instrumentCap?: number | null;
  brokerCap?: number | null;
  regulatoryCap?: number;
}): number {
  const candidates = [
    params.userCap,
    params.assetClassCap,
    params.instrumentCap ?? undefined,
    params.brokerCap ?? undefined,
    params.regulatoryCap,
  ].filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
  if (candidates.length === 0) return 1;
  return Math.max(1, Math.min(...candidates));
}

function floorToIncrement(value: number, increment: number): number {
  if (!Number.isFinite(increment) || increment <= 0) return value;
  const steps = Math.floor(value / increment + 1e-12);
  const precision = Math.max(0, (increment.toString().split(".")[1] || "").length);
  return Number((steps * increment).toFixed(precision));
}

/**
 * Deterministic CFD position sizing: Q = R_money / (D_stop * V_price)
 * Never sizes from max available leverage; always constrained by risk budget and effective leverage.
 */
export function calculatePositionSize(input: SizingInput): SizingResult {
  const stopDistance = Math.abs(input.entryPrice - input.stopPrice);
  const multiplier = input.instrument.contractMultiplier && input.instrument.contractMultiplier > 0
    ? input.instrument.contractMultiplier
    : 1;
  const monetaryRisk = Math.max(0, input.accountEquity * (input.riskPct / 100));
  const effectiveLeverage = calculateEffectiveLeverage({
    userCap: input.userLeverageCap,
    assetClassCap: getAssetClassLeverageCap(input.instrument.assetClass, input.policy),
    instrumentCap: input.instrument.leverageFactor,
    brokerCap: input.instrument.leverageFactor,
    regulatoryCap: input.regulatoryLeverageCap,
  });

  if (stopDistance <= 0 || input.entryPrice <= 0 || input.accountEquity <= 0) {
    return {
      quantity: 0,
      monetaryRisk,
      stopDistance,
      notionalValue: 0,
      effectiveLeverage,
      estimatedMarginRequired: 0,
      constrainedBy: stopDistance <= 0 ? "INVALID_STOP_DISTANCE" : "INVALID_ACCOUNT_OR_PRICE",
    };
  }

  let rawQty = monetaryRisk / (stopDistance * multiplier);
  let constrainedBy: string | null = null;

  // Enforce effective leverage ceiling
  const maxNotional = input.accountEquity * effectiveLeverage;
  const maxQtyByLeverage = maxNotional / (input.entryPrice * multiplier);
  if (rawQty > maxQtyByLeverage) {
    rawQty = maxQtyByLeverage;
    constrainedBy = "EFFECTIVE_LEVERAGE_CAP";
  }

  if (input.instrument.maximumSize && rawQty > input.instrument.maximumSize) {
    rawQty = input.instrument.maximumSize;
    constrainedBy = "BROKER_MAX_SIZE";
  }

  const increment = input.instrument.sizeIncrement && input.instrument.sizeIncrement > 0
    ? input.instrument.sizeIncrement
    : 0.01;
  const qty = floorToIncrement(rawQty, increment);

  if (input.instrument.minimumSize && qty < input.instrument.minimumSize) {
    return {
      quantity: 0,
      monetaryRisk,
      stopDistance,
      notionalValue: 0,
      effectiveLeverage,
      estimatedMarginRequired: 0,
      constrainedBy: "BELOW_BROKER_MIN_SIZE",
    };
  }

  const notionalValue = qty * input.entryPrice * multiplier;
  const estimatedMarginRequired = notionalValue / effectiveLeverage;
  return {
    quantity: qty,
    monetaryRisk: qty * stopDistance * multiplier,
    stopDistance,
    notionalValue,
    effectiveLeverage,
    estimatedMarginRequired,
    constrainedBy,
  };
}

export interface RiskCheckInput {
  environment: BrokerEnvironment;
  automationMode: AutomationMode;
  isAutomated: boolean;
  killSwitchActive: boolean;
  account: BrokerAccountInfo;
  openPositions: BrokerPosition[];
  instrument: InstrumentSpec;
  direction: OrderDirection;
  size: number;
  entryPrice: number;
  stopLevel: number | null;
  limitLevel: number | null;
  currentSpread: number | null;
  dailyPnl: number;
  peakEquity: number;
  policy: RiskPolicyConfig;
  source?: "MANUAL" | "STRATEGY" | "AI_ADVISORY";
}

export interface RiskCheckResult {
  approved: boolean;
  policyVersion: number;
  reasons: string[];
  warnings: string[];
  metrics: {
    monetaryRisk: number;
    riskPctOfEquity: number;
    notionalValue: number;
    instrumentExposurePct: number;
    projectedMarginUtilizationPct: number;
    effectiveLeverage: number;
    dailyLossPct: number;
    drawdownPct: number;
  };
  positionModeEffect: "OPEN_NEW" | "OPPOSING_HEDGE" | "REDUCE_OR_CLOSE_NORMAL";
}

/**
 * Deterministic Layer A risk gate. Cannot be bypassed by UI, strategies, or AI outputs.
 */
export function evaluatePreTradeRisk(input: RiskCheckInput): RiskCheckResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const equity = Math.max(0, input.account.equity);
  const multiplier = input.instrument.contractMultiplier && input.instrument.contractMultiplier > 0
    ? input.instrument.contractMultiplier
    : 1;

  if (input.killSwitchActive) {
    reasons.push("KILL_SWITCH_ACTIVE: New order entries are halted for this account.");
  }

  if (input.environment === "LIVE" && !input.policy.liveConfirmed) {
    reasons.push("LIVE_CONFIRMATION_REQUIRED: Real-money execution must be explicitly enabled in Risk Center.");
  }

  if (input.isAutomated && input.automationMode !== "FULL_AUTO") {
    reasons.push(`AUTOMATION_MODE_BLOCKS_ENTRY: Current mode is ${input.automationMode}; FULL_AUTO required for new automated entries.`);
  }

  if (input.source === "AI_ADVISORY" && !input.isAutomated) {
    warnings.push("AI advisory proposal evaluated strictly under deterministic risk rules.");
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    reasons.push("INVALID_ORDER_SIZE: Size must be strictly positive.");
  }

  if (input.instrument.minimumSize && input.size < input.instrument.minimumSize) {
    reasons.push(`SIZE_BELOW_MINIMUM: ${input.size} < broker minimum ${input.instrument.minimumSize}.`);
  }

  if (input.instrument.maximumSize && input.size > input.instrument.maximumSize) {
    reasons.push(`SIZE_ABOVE_MAXIMUM: ${input.size} > broker maximum ${input.instrument.maximumSize}.`);
  }

  if (input.policy.requireStopLoss && (input.stopLevel === null || !Number.isFinite(input.stopLevel))) {
    reasons.push("STOP_LOSS_REQUIRED: Risk policy mandates a protective stop-loss on every entry.");
  }

  if (input.stopLevel !== null && Number.isFinite(input.stopLevel)) {
    if (input.direction === "BUY" && input.stopLevel >= input.entryPrice) {
      reasons.push("INVALID_STOP_DIRECTION: BUY stop-loss must be below entry price.");
    }
    if (input.direction === "SELL" && input.stopLevel <= input.entryPrice) {
      reasons.push("INVALID_STOP_DIRECTION: SELL stop-loss must be above entry price.");
    }
  }

  if (input.limitLevel !== null && Number.isFinite(input.limitLevel)) {
    if (input.direction === "BUY" && input.limitLevel <= input.entryPrice) {
      reasons.push("INVALID_TARGET_DIRECTION: BUY take-profit must be above entry price.");
    }
    if (input.direction === "SELL" && input.limitLevel >= input.entryPrice) {
      reasons.push("INVALID_TARGET_DIRECTION: SELL take-profit must be below entry price.");
    }
  }

  // PositionModePolicy: normal vs hedging semantics
  const sameInstrumentOpposing = input.openPositions.find(
    (p) => p.epic === input.instrument.epic && p.direction !== input.direction,
  );
  const positionModeEffect: RiskCheckResult["positionModeEffect"] = sameInstrumentOpposing
    ? input.account.hedgingMode
      ? "OPPOSING_HEDGE"
      : "REDUCE_OR_CLOSE_NORMAL"
    : "OPEN_NEW";

  if (positionModeEffect === "OPPOSING_HEDGE") {
    warnings.push("Hedging mode active: opposing order creates simultaneous gross exposure and potential dual funding.");
  } else if (positionModeEffect === "REDUCE_OR_CLOSE_NORMAL") {
    warnings.push("Normal mode active: opposing order may reduce or close the existing position.");
  }

  if (positionModeEffect !== "REDUCE_OR_CLOSE_NORMAL" && input.openPositions.length >= input.policy.maxOpenPositions) {
    reasons.push(`MAX_OPEN_POSITIONS: ${input.openPositions.length}/${input.policy.maxOpenPositions} limit reached.`);
  }

  const stopDistance = input.stopLevel !== null ? Math.abs(input.entryPrice - input.stopLevel) : input.entryPrice * 0.01;
  const monetaryRisk = Math.max(0, input.size * stopDistance * multiplier);
  const riskPctOfEquity = equity > 0 ? (monetaryRisk / equity) * 100 : 100;

  if (riskPctOfEquity > input.policy.maxRiskPerTradePct) {
    reasons.push(
      `RISK_PER_TRADE_EXCEEDED: ${riskPctOfEquity.toFixed(2)}% exceeds ceiling ${input.policy.maxRiskPerTradePct.toFixed(2)}%.`,
    );
  }

  const dailyLossPct = equity > 0 && input.dailyPnl < 0 ? (Math.abs(input.dailyPnl) / equity) * 100 : 0;
  if (dailyLossPct >= input.policy.maxDailyLossPct) {
    reasons.push(
      `MAX_DAILY_LOSS_REACHED: ${dailyLossPct.toFixed(2)}% >= ${input.policy.maxDailyLossPct.toFixed(2)}%.`,
    );
  }

  const peak = Math.max(equity, input.peakEquity);
  const drawdownPct = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
  if (drawdownPct >= input.policy.maxPortfolioDrawdownPct) {
    reasons.push(
      `MAX_PORTFOLIO_DRAWDOWN_REACHED: ${drawdownPct.toFixed(2)}% >= ${input.policy.maxPortfolioDrawdownPct.toFixed(2)}%.`,
    );
  }

  if (input.currentSpread !== null && input.currentSpread > input.policy.maxSpreadPoints) {
    reasons.push(
      `SPREAD_CEILING_EXCEEDED: Spread ${input.currentSpread.toFixed(5)} exceeds max ${input.policy.maxSpreadPoints}.`,
    );
  }

  const effectiveLeverage = calculateEffectiveLeverage({
    assetClassCap: getAssetClassLeverageCap(input.instrument.assetClass, input.policy),
    instrumentCap: input.instrument.leverageFactor,
    brokerCap: input.instrument.leverageFactor,
  });

  const notionalValue = input.size * input.entryPrice * multiplier;
  const existingInstrumentNotional = input.openPositions
    .filter((p) => p.epic === input.instrument.epic)
    .reduce((sum, p) => sum + p.size * (p.currentPrice ?? p.level) * (p.contractSize ?? multiplier), 0);

  const instrumentExposurePct = equity > 0 ? ((existingInstrumentNotional + notionalValue) / (equity * effectiveLeverage)) * 100 : 100;
  if (positionModeEffect !== "REDUCE_OR_CLOSE_NORMAL" && instrumentExposurePct > input.policy.maxInstrumentExposurePct * 5) {
    warnings.push(`Elevated instrument concentration (${instrumentExposurePct.toFixed(1)}% of leveraged capacity).`);
  }

  const estMargin = notionalValue / effectiveLeverage;
  const currentMargin = Math.max(0, input.account.deposit);
  const projectedMarginUtilizationPct = equity > 0 ? ((currentMargin + estMargin) / equity) * 100 : 100;
  if (projectedMarginUtilizationPct > input.policy.maxMarginUtilizationPct && positionModeEffect !== "REDUCE_OR_CLOSE_NORMAL") {
    reasons.push(
      `MARGIN_UTILIZATION_EXCEEDED: Projected ${projectedMarginUtilizationPct.toFixed(1)}% exceeds ceiling ${input.policy.maxMarginUtilizationPct.toFixed(1)}%.`,
    );
  }

  if (estMargin > input.account.available && positionModeEffect !== "REDUCE_OR_CLOSE_NORMAL") {
    reasons.push("INSUFFICIENT_AVAILABLE_MARGIN: Required margin exceeds broker available funds.");
  }

  return {
    approved: reasons.length === 0,
    policyVersion: input.policy.version,
    reasons,
    warnings,
    metrics: {
      monetaryRisk: Number(monetaryRisk.toFixed(2)),
      riskPctOfEquity: Number(riskPctOfEquity.toFixed(3)),
      notionalValue: Number(notionalValue.toFixed(2)),
      instrumentExposurePct: Number(instrumentExposurePct.toFixed(2)),
      projectedMarginUtilizationPct: Number(projectedMarginUtilizationPct.toFixed(2)),
      effectiveLeverage,
      dailyLossPct: Number(dailyLossPct.toFixed(3)),
      drawdownPct: Number(drawdownPct.toFixed(3)),
    },
    positionModeEffect,
  };
}
