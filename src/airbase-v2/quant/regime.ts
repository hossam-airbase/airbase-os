import type { MarketRegimeResult, MarketRegimeType } from "../domain/types.ts";
import {
  adx,
  atr,
  bollingerBands,
  ema,
  macd,
  rateOfChange,
  realizedVolatility,
  rsi,
  type OHLCBar,
} from "./indicators.ts";

/**
 * Deterministic 9-state market regime classifier with confidence & uncertainty metrics.
 * Returns UNSTABLE_ABNORMAL if insufficient historical bars or abnormal volatility spikes exist.
 */
export function classifyMarketRegime(
  bars: OHLCBar[],
  spreadPoints?: number | null,
): MarketRegimeResult {
  const nowIso = new Date().toISOString();
  if (bars.length < 40) {
    return {
      regime: "UNSTABLE_ABNORMAL",
      confidence: 0,
      uncertainty: 1,
      adx: null,
      plusDI: null,
      minusDI: null,
      atr: null,
      atrPct: null,
      bbWidth: null,
      rsi: null,
      macdHistogram: null,
      maSlopePct: null,
      realizedVolPct: null,
      rocPct: null,
      rationale: [`Insufficient history (${bars.length} bars; minimum 40 required for reliable classification).`],
      classifiedAt: nowIso,
    };
  }

  const closes = bars.map((b) => b.close);
  const last = bars.length - 1;
  const price = closes[last];

  const adxData = adx(bars, 14);
  const atrVals = atr(bars, 14);
  const rsiVals = rsi(closes, 14);
  const macdData = macd(closes, 12, 26, 9);
  const bb = bollingerBands(closes, 20, 2);
  const emaFast = ema(closes, 20);
  const emaSlow = ema(closes, 50);
  const rv = realizedVolatility(closes, 20);
  const roc = rateOfChange(closes, 10);

  const curAdx = adxData.adx[last];
  const curPlusDI = adxData.plusDI[last];
  const curMinusDI = adxData.minusDI[last];
  const curAtr = atrVals[last];
  const curRsi = rsiVals[last];
  const curMacdHist = macdData.histogram[last];
  const curBbWidth = bb.bandwidth[last];
  const curRv = rv[last];
  const curRoc = roc[last];

  const atrPct = curAtr !== null && price > 0 ? (curAtr / price) * 100 : null;
  const prevFast = emaFast[Math.max(0, last - 5)];
  const curFast = emaFast[last];
  const curSlow = emaSlow[last];
  const maSlopePct =
    curFast !== null && prevFast !== null && prevFast > 0
      ? ((curFast - prevFast) / prevFast) * 100
      : null;

  // Baseline historical ATR & BB width percentiles for relative expansion/compression checks
  const recentAtrs = atrVals.slice(Math.max(0, last - 30), last).filter((v): v is number => v !== null);
  const meanAtr = recentAtrs.length ? recentAtrs.reduce((a, b) => a + b, 0) / recentAtrs.length : curAtr;
  const atrRatio = curAtr !== null && meanAtr && meanAtr > 0 ? curAtr / meanAtr : 1;

  const recentBb = bb.bandwidth.slice(Math.max(0, last - 30), last).filter((v): v is number => v !== null);
  const meanBb = recentBb.length ? recentBb.reduce((a, b) => a + b, 0) / recentBb.length : curBbWidth;
  const bbRatio = curBbWidth !== null && meanBb && meanBb > 0 ? curBbWidth / meanBb : 1;

  const rationale: string[] = [];
  let regime: MarketRegimeType = "SIDEWAYS_CONSOLIDATION";
  let confidence = 0.5;

  const lastRange = bars[last].high - bars[last].low;
  const spikeMultiple = curAtr && curAtr > 0 ? lastRange / curAtr : 1;

  if (spikeMultiple >= 3.0) {
    regime = "NEWS_DRIVEN_VOLATILITY";
    confidence = Math.min(0.95, 0.65 + (spikeMultiple - 3) * 0.08);
    rationale.push(`Single-bar range expansion ${spikeMultiple.toFixed(2)}x ATR indicates shock/news volatility.`);
  } else if (curAdx === null || curPlusDI === null || curMinusDI === null || curAtr === null) {
    regime = "UNSTABLE_ABNORMAL";
    confidence = 0.25;
    rationale.push("Core trend/volatility indicators not yet converged.");
  } else if (atrRatio >= 2.2 && spreadPoints !== undefined && spreadPoints !== null && spreadPoints > curAtr * 0.4) {
    regime = "UNSTABLE_ABNORMAL";
    confidence = 0.72;
    rationale.push("Extreme volatility combined with elevated spread relative to ATR.");
  } else if (bbRatio <= 0.62 && curAdx < 18) {
    regime = "LOW_VOLATILITY_COMPRESSION";
    confidence = Math.min(0.9, 0.58 + (0.62 - bbRatio) * 0.8);
    rationale.push(`Bollinger bandwidth compressed to ${(bbRatio * 100).toFixed(0)}% of baseline with weak ADX (${curAdx.toFixed(1)}).`);
  } else if (atrRatio >= 1.55 || bbRatio >= 1.65) {
    regime = "HIGH_VOLATILITY_EXPANSION";
    confidence = Math.min(0.92, 0.58 + Math.min(0.32, (Math.max(atrRatio, bbRatio) - 1.55) * 0.25));
    rationale.push(`Volatility expansion detected (ATR ${atrRatio.toFixed(2)}x, BBW ${bbRatio.toFixed(2)}x baseline).`);
  } else if (curAdx >= 25 && curPlusDI > curMinusDI) {
    const aligned = curFast !== null && curSlow !== null && curFast >= curSlow;
    regime = aligned && (curRsi ?? 50) >= 54 ? "STRONG_BULLISH_TREND" : "WEAK_BULLISH_TREND";
    confidence = Math.min(0.95, 0.55 + (curAdx - 25) * 0.012 + (aligned ? 0.12 : 0));
    rationale.push(`ADX ${curAdx.toFixed(1)} with +DI (${curPlusDI.toFixed(1)}) > -DI (${curMinusDI.toFixed(1)}).`);
    if (aligned) rationale.push("Fast EMA holds above slow EMA confirming directional structure.");
  } else if (curAdx >= 25 && curMinusDI > curPlusDI) {
    const aligned = curFast !== null && curSlow !== null && curFast <= curSlow;
    regime = aligned && (curRsi ?? 50) <= 46 ? "STRONG_BEARISH_TREND" : "WEAK_BEARISH_TREND";
    confidence = Math.min(0.95, 0.55 + (curAdx - 25) * 0.012 + (aligned ? 0.12 : 0));
    rationale.push(`ADX ${curAdx.toFixed(1)} with -DI (${curMinusDI.toFixed(1)}) > +DI (${curPlusDI.toFixed(1)}).`);
    if (aligned) rationale.push("Fast EMA holds below slow EMA confirming bearish structure.");
  } else if (curAdx >= 18 && curPlusDI > curMinusDI && (maSlopePct ?? 0) > 0) {
    regime = "WEAK_BULLISH_TREND";
    confidence = 0.56 + Math.min(0.18, (curAdx - 18) * 0.02);
    rationale.push(`Moderate upward drift (ADX ${curAdx.toFixed(1)}, positive EMA slope).`);
  } else if (curAdx >= 18 && curMinusDI > curPlusDI && (maSlopePct ?? 0) < 0) {
    regime = "WEAK_BEARISH_TREND";
    confidence = 0.56 + Math.min(0.18, (curAdx - 18) * 0.02);
    rationale.push(`Moderate downward drift (ADX ${curAdx.toFixed(1)}, negative EMA slope).`);
  } else {
    regime = "SIDEWAYS_CONSOLIDATION";
    confidence = Math.min(0.88, 0.54 + Math.max(0, 22 - curAdx) * 0.015);
    rationale.push(`ADX ${curAdx.toFixed(1)} below directional threshold; range-bound regime.`);
  }

  return {
    regime,
    confidence: Number(Math.max(0, Math.min(1, confidence)).toFixed(4)),
    uncertainty: Number(Math.max(0, Math.min(1, 1 - confidence)).toFixed(4)),
    adx: curAdx !== null ? Number(curAdx.toFixed(2)) : null,
    plusDI: curPlusDI !== null ? Number(curPlusDI.toFixed(2)) : null,
    minusDI: curMinusDI !== null ? Number(curMinusDI.toFixed(2)) : null,
    atr: curAtr !== null ? Number(curAtr.toFixed(6)) : null,
    atrPct: atrPct !== null ? Number(atrPct.toFixed(4)) : null,
    bbWidth: curBbWidth !== null ? Number(curBbWidth.toFixed(6)) : null,
    rsi: curRsi !== null ? Number(curRsi.toFixed(2)) : null,
    macdHistogram: curMacdHist !== null ? Number(curMacdHist.toFixed(6)) : null,
    maSlopePct: maSlopePct !== null ? Number(maSlopePct.toFixed(4)) : null,
    realizedVolPct: curRv !== null ? Number(curRv.toFixed(2)) : null,
    rocPct: curRoc !== null ? Number(curRoc.toFixed(3)) : null,
    rationale,
    classifiedAt: nowIso,
  };
}
