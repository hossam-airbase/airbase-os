import type { MarketRegimeType, OrderDirection } from "../domain/types.ts";
import { adx, atr, bollingerBands, ema, macd, rsi, type OHLCBar } from "./indicators.ts";

export interface StrategyDefinition {
  code: string;
  name: string;
  category: "TREND" | "BREAKOUT" | "MEAN_REVERSION" | "MOMENTUM" | "REGIME_ADAPTIVE";
  description: string;
  allowedRegimes: MarketRegimeType[];
  defaultParameters: Record<string, number>;
  defaultExitPolicy: string;
}

export interface StrategySignal {
  strategyCode: string;
  direction: OrderDirection;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  stopDistance: number;
  rewardToRisk: number;
  confidence: number;
  thesis: string;
}

export const BUILTIN_STRATEGIES: StrategyDefinition[] = [
  {
    code: "TREND_EMA_PULLBACK",
    name: "Trend Pullback EMA/ADX",
    category: "TREND",
    description: "Joins established ADX-confirmed trends when price pulls back toward the fast EMA with momentum resumption.",
    allowedRegimes: ["STRONG_BULLISH_TREND", "STRONG_BEARISH_TREND", "WEAK_BULLISH_TREND", "WEAK_BEARISH_TREND"],
    defaultParameters: {
      fastEma: 20,
      slowEma: 50,
      adxThreshold: 22,
      atrPeriod: 14,
      stopAtrMult: 1.8,
      targetR: 2.2,
    },
    defaultExitPolicy: "ATR_ADAPTIVE",
  },
  {
    code: "VOLATILITY_BB_BREAKOUT",
    name: "Volatility Squeeze Breakout",
    category: "BREAKOUT",
    description: "Captures directional expansion following Bollinger Band compression using ATR-scaled protective stops.",
    allowedRegimes: ["LOW_VOLATILITY_COMPRESSION", "HIGH_VOLATILITY_EXPANSION", "STRONG_BULLISH_TREND", "STRONG_BEARISH_TREND"],
    defaultParameters: {
      bbPeriod: 20,
      bbStdDev: 2.0,
      atrPeriod: 14,
      stopAtrMult: 1.5,
      targetR: 2.5,
      minBreakoutBodyRatio: 0.45,
    },
    defaultExitPolicy: "CHANDELIER_TRAILING",
  },
  {
    code: "MEAN_REV_RSI_BB",
    name: "Mean Reversion RSI/Bands",
    category: "MEAN_REVERSION",
    description: "Fades statistical extremes back toward the mean inside confirmed sideways or low-volatility consolidation.",
    allowedRegimes: ["SIDEWAYS_CONSOLIDATION", "LOW_VOLATILITY_COMPRESSION"],
    defaultParameters: {
      bbPeriod: 20,
      bbStdDev: 2.0,
      rsiPeriod: 14,
      rsiOversold: 32,
      rsiOverbought: 68,
      atrPeriod: 14,
      stopAtrMult: 1.6,
      targetR: 1.6,
    },
    defaultExitPolicy: "STRUCTURE_STOP",
  },
  {
    code: "REGIME_MACD_MOMENTUM",
    name: "Regime-Adaptive MACD Momentum",
    category: "REGIME_ADAPTIVE",
    description: "Follows fresh MACD histogram zero-crosses filtered by EMA trend alignment and ADX directional strength.",
    allowedRegimes: ["STRONG_BULLISH_TREND", "WEAK_BULLISH_TREND", "STRONG_BEARISH_TREND", "WEAK_BEARISH_TREND"],
    defaultParameters: {
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      trendEma: 50,
      atrPeriod: 14,
      stopAtrMult: 2.0,
      targetR: 2.0,
    },
    defaultExitPolicy: "PSAR_TRAILING",
  },
];

/**
 * Expected Value formula: EV = (Pw * AvgWin) - (Pl * AvgLoss) - Costs
 */
export function calculateExpectedValue(
  winProbability: number,
  avgWin: number,
  avgLoss: number,
  totalCosts: number,
): number {
  const pw = Math.max(0, Math.min(1, winProbability));
  const pl = 1 - pw;
  return pw * Math.abs(avgWin) - pl * Math.abs(avgLoss) - Math.max(0, totalCosts);
}

/**
 * Evaluates a single bar index strictly using data available at or before `index` (zero look-ahead bias).
 */
export function evaluateStrategyAtBar(
  code: string,
  bars: OHLCBar[],
  index: number,
  params?: Record<string, number>,
): StrategySignal | null {
  if (index < 55 || index >= bars.length) return null;
  const def = BUILTIN_STRATEGIES.find((s) => s.code === code);
  const p = { ...(def?.defaultParameters ?? {}), ...(params ?? {}) };

  const slice = bars.slice(0, index + 1);
  const closes = slice.map((b) => b.close);
  const cur = slice[index];
  const prev = slice[index - 1];
  const atrVals = atr(slice, p.atrPeriod ?? 14);
  const curAtr = atrVals[index];
  if (!curAtr || curAtr <= 0) return null;

  if (code === "TREND_EMA_PULLBACK") {
    const fast = ema(closes, p.fastEma ?? 20);
    const slow = ema(closes, p.slowEma ?? 50);
    const adxRes = adx(slice, 14);
    const f = fast[index];
    const s = slow[index];
    const a = adxRes.adx[index];
    if (f === null || s === null || a === null || a < (p.adxThreshold ?? 22)) return null;

    const stopDist = curAtr * (p.stopAtrMult ?? 1.8);
    const targetR = p.targetR ?? 2.2;

    if (f > s && prev.low <= f && cur.close > f && cur.close > cur.open) {
      return {
        strategyCode: code,
        direction: "BUY",
        entryPrice: cur.close,
        stopLoss: cur.close - stopDist,
        takeProfit: cur.close + stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: Math.min(0.9, 0.55 + (a - 22) * 0.012),
        thesis: `Bullish pullback bounce off EMA(${p.fastEma ?? 20}) above EMA(${p.slowEma ?? 50}) with ADX ${a.toFixed(1)}.`,
      };
    }
    if (f < s && prev.high >= f && cur.close < f && cur.close < cur.open) {
      return {
        strategyCode: code,
        direction: "SELL",
        entryPrice: cur.close,
        stopLoss: cur.close + stopDist,
        takeProfit: cur.close - stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: Math.min(0.9, 0.55 + (a - 22) * 0.012),
        thesis: `Bearish pullback rejection at EMA(${p.fastEma ?? 20}) below EMA(${p.slowEma ?? 50}) with ADX ${a.toFixed(1)}.`,
      };
    }
    return null;
  }

  if (code === "VOLATILITY_BB_BREAKOUT") {
    const bb = bollingerBands(closes, p.bbPeriod ?? 20, p.bbStdDev ?? 2.0);
    const upper = bb.upper[index];
    const lower = bb.lower[index];
    const prevUpper = bb.upper[index - 1];
    const prevLower = bb.lower[index - 1];
    if (upper === null || lower === null || prevUpper === null || prevLower === null) return null;
    const range = cur.high - cur.low;
    const bodyRatio = range > 0 ? Math.abs(cur.close - cur.open) / range : 0;
    if (bodyRatio < (p.minBreakoutBodyRatio ?? 0.45)) return null;

    const stopDist = curAtr * (p.stopAtrMult ?? 1.5);
    const targetR = p.targetR ?? 2.5;

    if (prev.close <= prevUpper && cur.close > upper) {
      return {
        strategyCode: code,
        direction: "BUY",
        entryPrice: cur.close,
        stopLoss: cur.close - stopDist,
        takeProfit: cur.close + stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: 0.64,
        thesis: `Upside volatility breakout above upper Bollinger Band (${upper.toFixed(5)}).`,
      };
    }
    if (prev.close >= prevLower && cur.close < lower) {
      return {
        strategyCode: code,
        direction: "SELL",
        entryPrice: cur.close,
        stopLoss: cur.close + stopDist,
        takeProfit: cur.close - stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: 0.64,
        thesis: `Downside volatility breakout below lower Bollinger Band (${lower.toFixed(5)}).`,
      };
    }
    return null;
  }

  if (code === "MEAN_REV_RSI_BB") {
    const bb = bollingerBands(closes, p.bbPeriod ?? 20, p.bbStdDev ?? 2.0);
    const rsiVals = rsi(closes, p.rsiPeriod ?? 14);
    const upper = bb.upper[index];
    const lower = bb.lower[index];
    const mid = bb.middle[index];
    const r = rsiVals[index];
    if (upper === null || lower === null || mid === null || r === null) return null;

    const stopDist = curAtr * (p.stopAtrMult ?? 1.6);
    if (cur.close <= lower && r <= (p.rsiOversold ?? 32)) {
      const targetDist = Math.max(stopDist * 1.2, mid - cur.close);
      return {
        strategyCode: code,
        direction: "BUY",
        entryPrice: cur.close,
        stopLoss: cur.close - stopDist,
        takeProfit: cur.close + targetDist,
        stopDistance: stopDist,
        rewardToRisk: Number((targetDist / stopDist).toFixed(2)),
        confidence: 0.62,
        thesis: `Oversold mean-reversion trigger at lower band with RSI ${r.toFixed(1)}.`,
      };
    }
    if (cur.close >= upper && r >= (p.rsiOverbought ?? 68)) {
      const targetDist = Math.max(stopDist * 1.2, cur.close - mid);
      return {
        strategyCode: code,
        direction: "SELL",
        entryPrice: cur.close,
        stopLoss: cur.close + stopDist,
        takeProfit: cur.close - targetDist,
        stopDistance: stopDist,
        rewardToRisk: Number((targetDist / stopDist).toFixed(2)),
        confidence: 0.62,
        thesis: `Overbought mean-reversion trigger at upper band with RSI ${r.toFixed(1)}.`,
      };
    }
    return null;
  }

  if (code === "REGIME_MACD_MOMENTUM") {
    const m = macd(closes, p.macdFast ?? 12, p.macdSlow ?? 26, p.macdSignal ?? 9);
    const trend = ema(closes, p.trendEma ?? 50);
    const h = m.histogram[index];
    const hPrev = m.histogram[index - 1];
    const t = trend[index];
    if (h === null || hPrev === null || t === null) return null;

    const stopDist = curAtr * (p.stopAtrMult ?? 2.0);
    const targetR = p.targetR ?? 2.0;
    if (hPrev <= 0 && h > 0 && cur.close > t) {
      return {
        strategyCode: code,
        direction: "BUY",
        entryPrice: cur.close,
        stopLoss: cur.close - stopDist,
        takeProfit: cur.close + stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: 0.66,
        thesis: `MACD histogram flipped positive above EMA(${p.trendEma ?? 50}) trend filter.`,
      };
    }
    if (hPrev >= 0 && h < 0 && cur.close < t) {
      return {
        strategyCode: code,
        direction: "SELL",
        entryPrice: cur.close,
        stopLoss: cur.close + stopDist,
        takeProfit: cur.close - stopDist * targetR,
        stopDistance: stopDist,
        rewardToRisk: targetR,
        confidence: 0.66,
        thesis: `MACD histogram flipped negative below EMA(${p.trendEma ?? 50}) trend filter.`,
      };
    }
  }

  return null;
}
