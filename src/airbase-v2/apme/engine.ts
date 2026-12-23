import type {
  ApmeActionType,
  BrokerPosition,
  MarketCandle,
  MarketRegimeResult,
  PositionHealthAssessment,
} from "../domain/types.ts";
import { atr, candlesToMidBars, chandelierExit, parabolicSar } from "../quant/indicators.ts";
import { classifyMarketRegime } from "../quant/regime.ts";

export interface ApmePolicyConfig {
  policyVersion: string;
  breakEvenAtR: number;
  partialProfitAtR: number;
  partialProfitFraction: number;
  trailingMethod: "ATR_ADAPTIVE" | "CHANDELIER" | "PSAR" | "NONE";
  atrTrailMultiplier: number;
  minStopImprovementFraction: number; // Prevents rate-limit spam on tick noise
  maxHoldingMinutes: number | null;
}

export const DEFAULT_APME_POLICY: ApmePolicyConfig = {
  policyVersion: "apme-2.0.0",
  breakEvenAtR: 1.0,
  partialProfitAtR: 1.8,
  partialProfitFraction: 0.25,
  trailingMethod: "CHANDELIER",
  atrTrailMultiplier: 2.2,
  minStopImprovementFraction: 0.08, // Stop must improve by at least 8% of ATR
  maxHoldingMinutes: 480,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Autonomous Position Management Engine (APME).
 * Evaluates a live broker position independently across direction, structure,
 * momentum, volatility, liquidity, profitability (R-multiple), and holding time.
 */
export function evaluateOpenPosition(params: {
  position: BrokerPosition;
  candles: MarketCandle[];
  currentSpread: number | null;
  minDealSize?: number | null;
  policy?: ApmePolicyConfig;
  nowMs?: number;
}): PositionHealthAssessment {
  const { position, candles, currentSpread } = params;
  const policy = params.policy ?? DEFAULT_APME_POLICY;
  const nowMs = params.nowMs ?? Date.now();
  const expiresAt = new Date(nowMs + 5 * 60 * 1000).toISOString();
  const isLong = position.direction === "BUY";
  const currentPrice =
    position.currentPrice ??
    (isLong ? position.currentBid : position.currentAsk) ??
    position.level;

  const bars = candlesToMidBars(candles);
  const regimeRes: MarketRegimeResult = classifyMarketRegime(bars, currentSpread);
  const evidence: string[] = [...regimeRes.rationale];

  const atrVals = atr(bars, 14);
  const curAtr = atrVals[bars.length - 1] ?? null;
  const ch = chandelierExit(bars, 22, 3);
  const psarVals = parabolicSar(bars);

  const multiplier = position.contractSize && position.contractSize > 0 ? position.contractSize : 1;
  const stopDist = position.stopLevel !== null ? Math.abs(position.level - position.stopLevel) : null;
  const initialRiskMoney = stopDist !== null ? stopDist * position.size * multiplier : null;
  const remainingRiskMoney =
    position.stopLevel !== null
      ? Math.max(
          0,
          (isLong ? currentPrice - position.stopLevel : position.stopLevel - currentPrice) *
            position.size *
            multiplier,
        )
      : null;

  const unrealized =
    position.unrealizedPnl !== null
      ? position.unrealizedPnl
      : (isLong ? currentPrice - position.level : position.level - currentPrice) * position.size * multiplier;

  const rMultiple =
    initialRiskMoney && initialRiskMoney > 0 ? Number((unrealized / initialRiskMoney).toFixed(3)) : null;

  const holdingMinutes = position.createdDateUTC
    ? Math.max(0, Math.round((nowMs - new Date(position.createdDateUTC).getTime()) / 60000))
    : null;

  // Dimension 1: Trend Alignment
  let trendAlignment = 0.5;
  if (regimeRes.regime === "STRONG_BULLISH_TREND") trendAlignment = isLong ? 0.95 : 0.08;
  else if (regimeRes.regime === "WEAK_BULLISH_TREND") trendAlignment = isLong ? 0.72 : 0.3;
  else if (regimeRes.regime === "STRONG_BEARISH_TREND") trendAlignment = isLong ? 0.08 : 0.95;
  else if (regimeRes.regime === "WEAK_BEARISH_TREND") trendAlignment = isLong ? 0.3 : 0.72;
  else if (regimeRes.regime === "SIDEWAYS_CONSOLIDATION") trendAlignment = 0.48;
  else if (regimeRes.regime === "NEWS_DRIVEN_VOLATILITY" || regimeRes.regime === "UNSTABLE_ABNORMAL") {
    trendAlignment = 0.2;
  }

  // Dimension 2: Momentum Quality
  let momentumQuality = 0.5;
  if (regimeRes.macdHistogram !== null) {
    const favorable = isLong ? regimeRes.macdHistogram > 0 : regimeRes.macdHistogram < 0;
    momentumQuality = favorable ? 0.76 : 0.28;
  }
  if (regimeRes.rsi !== null) {
    if (isLong && regimeRes.rsi > 78) momentumQuality -= 0.15;
    if (!isLong && regimeRes.rsi < 22) momentumQuality -= 0.15;
  }
  momentumQuality = clamp01(momentumQuality);

  // Dimension 3: Structural Integrity (stop placement & adverse movement)
  let structuralIntegrity = position.stopLevel !== null ? 0.72 : 0.25;
  if (position.stopLevel === null) {
    evidence.push("CRITICAL: Position has no broker-side stop-loss attached.");
  }
  if (rMultiple !== null) {
    if (rMultiple >= 0.5) structuralIntegrity = Math.max(structuralIntegrity, 0.85);
    else if (rMultiple <= -0.75) structuralIntegrity = Math.min(structuralIntegrity, 0.25);
  }

  // Dimension 4: Liquidity Quality (spread vs ATR)
  let liquidityQuality = 0.8;
  if (currentSpread !== null && curAtr && curAtr > 0) {
    const spreadRatio = currentSpread / curAtr;
    liquidityQuality = clamp01(1 - spreadRatio * 2.2);
    if (spreadRatio > 0.35) {
      evidence.push(`Spread is ${(spreadRatio * 100).toFixed(0)}% of ATR; execution efficiency degraded.`);
    }
  }

  // Dimension 5: Risk Deterioration
  let riskDeterioration = 0.15;
  if (position.stopLevel === null) riskDeterioration += 0.5;
  if (regimeRes.regime === "NEWS_DRIVEN_VOLATILITY") riskDeterioration += 0.4;
  if (regimeRes.regime === "UNSTABLE_ABNORMAL") riskDeterioration += 0.35;
  if ((isLong && regimeRes.regime === "STRONG_BEARISH_TREND") || (!isLong && regimeRes.regime === "STRONG_BULLISH_TREND")) {
    riskDeterioration += 0.38;
  }
  if (policy.maxHoldingMinutes && holdingMinutes !== null && holdingMinutes > policy.maxHoldingMinutes) {
    riskDeterioration += 0.2;
    evidence.push(`Holding duration (${holdingMinutes}m) exceeds intraday policy ceiling (${policy.maxHoldingMinutes}m).`);
  }
  riskDeterioration = clamp01(riskDeterioration);

  // Illustrative composite health metric H = 100 * (0.28T + 0.22M + 0.25S + 0.15L - 0.55R)
  const rawScore =
    100 * (0.3 * trendAlignment + 0.22 * momentumQuality + 0.28 * structuralIntegrity + 0.2 * liquidityQuality - 0.65 * riskDeterioration);
  const score = Number(Math.max(-100, Math.min(100, rawScore)).toFixed(1));

  // Determine highest-priority management action (risk precedes optimization)
  let recommendedAction: ApmeActionType = "HOLD";
  let proposedStopLevel: number | null = null;
  let partialCloseSize: number | null = null;
  let confidence = 0.68;

  const minImprovement = curAtr ? curAtr * policy.minStopImprovementFraction : 0;
  const spreadBuffer = currentSpread ? currentSpread * 1.5 : 0;

  if (position.stopLevel === null && curAtr && curAtr > 0) {
    recommendedAction = "MOVE_STOP";
    proposedStopLevel = isLong ? currentPrice - curAtr * 2.0 : currentPrice + curAtr * 2.0;
    confidence = 0.92;
    evidence.push("Attach mandatory ATR-scaled protective stop immediately.");
  } else if (
    (regimeRes.regime === "NEWS_DRIVEN_VOLATILITY" && trendAlignment < 0.3) ||
    (riskDeterioration >= 0.85 && (rMultiple ?? 0) < 0.2)
  ) {
    recommendedAction = "CLOSE_POSITION";
    confidence = 0.86;
    evidence.push("Thesis invalidated under adverse high-volatility regime.");
  } else if (
    (isLong && regimeRes.regime === "STRONG_BEARISH_TREND") ||
    (!isLong && regimeRes.regime === "STRONG_BULLISH_TREND")
  ) {
    recommendedAction = "REDUCE_POSITION";
    partialCloseSize = Number((position.size * 0.5).toFixed(4));
    if (params.minDealSize && partialCloseSize < params.minDealSize) {
      recommendedAction = "CLOSE_POSITION";
      partialCloseSize = null;
    }
    confidence = 0.8;
    evidence.push("Strong opposing trend detected; reduce exposure to preserve capital.");
  } else if (rMultiple !== null && rMultiple >= policy.partialProfitAtR) {
    const candidatePartial = Number((position.size * policy.partialProfitFraction).toFixed(4));
    if (!params.minDealSize || candidatePartial >= params.minDealSize) {
      recommendedAction = "TAKE_PARTIAL_PROFIT";
      partialCloseSize = candidatePartial;
      confidence = 0.78;
      evidence.push(`Trade reached ${rMultiple.toFixed(2)}R >= ${policy.partialProfitAtR}R partial realization target.`);
    }
  } else if (
    rMultiple !== null &&
    rMultiple >= policy.breakEvenAtR &&
    position.stopLevel !== null &&
    ((isLong && position.stopLevel < position.level) || (!isLong && position.stopLevel > position.level))
  ) {
    const beLevel = isLong ? position.level + spreadBuffer : position.level - spreadBuffer;
    recommendedAction = "MOVE_STOP";
    proposedStopLevel = Number(beLevel.toFixed(6));
    confidence = 0.82;
    evidence.push(`Eligible for net-of-cost break-even protection (${rMultiple.toFixed(2)}R reached).`);
  } else if (policy.trailingMethod !== "NONE" && position.stopLevel !== null && curAtr) {
    const lastIdx = bars.length - 1;
    let candidateStop: number | null = null;
    if (policy.trailingMethod === "CHANDELIER") {
      candidateStop = isLong ? ch.longExit[lastIdx] : ch.shortExit[lastIdx];
    } else if (policy.trailingMethod === "PSAR") {
      candidateStop = psarVals[lastIdx];
    } else {
      candidateStop = isLong
        ? currentPrice - curAtr * policy.atrTrailMultiplier
        : currentPrice + curAtr * policy.atrTrailMultiplier;
    }
    if (candidateStop !== null && Number.isFinite(candidateStop)) {
      const improves = isLong
        ? candidateStop > position.stopLevel + minImprovement && candidateStop < currentPrice
        : candidateStop < position.stopLevel - minImprovement && candidateStop > currentPrice;
      if (improves) {
        recommendedAction = "TRAIL_STOP";
        proposedStopLevel = Number(candidateStop.toFixed(6));
        confidence = 0.74;
        evidence.push(`${policy.trailingMethod} trailing stop improves protection beyond noise threshold.`);
      }
    }
  } else if (policy.maxHoldingMinutes && holdingMinutes !== null && holdingMinutes >= policy.maxHoldingMinutes && (rMultiple ?? 0) < 0.5) {
    recommendedAction = "CLOSE_POSITION";
    confidence = 0.7;
    evidence.push("Time-based exit triggered: unproductive intraday exposure.");
  }

  return {
    dealId: position.dealId,
    epic: position.epic,
    score,
    trendAlignment: Number(trendAlignment.toFixed(3)),
    momentumQuality: Number(momentumQuality.toFixed(3)),
    structuralIntegrity: Number(structuralIntegrity.toFixed(3)),
    liquidityQuality: Number(liquidityQuality.toFixed(3)),
    riskDeterioration: Number(riskDeterioration.toFixed(3)),
    rMultiple,
    initialRiskMoney: initialRiskMoney !== null ? Number(initialRiskMoney.toFixed(2)) : null,
    remainingRiskMoney: remainingRiskMoney !== null ? Number(remainingRiskMoney.toFixed(2)) : null,
    holdingMinutes,
    regime: regimeRes.regime,
    recommendedAction,
    proposedStopLevel,
    partialCloseSize,
    confidence: Number(confidence.toFixed(3)),
    evidence,
    expiresAt,
    policyVersion: policy.policyVersion,
  };
}
