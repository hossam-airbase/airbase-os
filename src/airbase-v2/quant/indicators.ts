import type { MarketCandle } from "../domain/types.ts";

export interface OHLCBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/**
 * Converts dual-sided Capital.com bid/ask candles to mid-price OHLC bars.
 */
export function candlesToMidBars(candles: MarketCandle[]): OHLCBar[] {
  return candles.map((c) => ({
    time: c.time,
    open: (c.openBid + c.openAsk) / 2,
    high: (c.highBid + c.highAsk) / 2,
    low: (c.lowBid + c.lowAsk) / 2,
    close: (c.closeBid + c.closeAsk) / 2,
    volume: c.volume,
  }));
}

export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i++) seed += values[i];
  let prev = seed / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function wma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let weighted = 0;
    for (let j = 0; j < period; j++) {
      weighted += values[i - j] * (period - j);
    }
    out[i] = weighted / denom;
  }
  return out;
}

export function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length <= period) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export interface MacdResult {
  line: (number | null)[];
  signal: (number | null)[];
  histogram: (number | null)[];
}

export function macd(values: number[], fast = 12, slow = 26, signalPeriod = 9): MacdResult {
  const fastEma = ema(values, fast);
  const slowEma = ema(values, slow);
  const line: (number | null)[] = values.map((_, i) =>
    fastEma[i] !== null && slowEma[i] !== null ? fastEma[i]! - slowEma[i]! : null,
  );
  const compact: number[] = [];
  const compactIndices: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== null) {
      compact.push(line[i]!);
      compactIndices.push(i);
    }
  }
  const signalCompact = ema(compact, signalPeriod);
  const signal: (number | null)[] = new Array(values.length).fill(null);
  const histogram: (number | null)[] = new Array(values.length).fill(null);
  for (let i = 0; i < compactIndices.length; i++) {
    const idx = compactIndices[i];
    signal[idx] = signalCompact[i];
    if (line[idx] !== null && signalCompact[i] !== null) {
      histogram[idx] = line[idx]! - signalCompact[i]!;
    }
  }
  return { line, signal, histogram };
}

export interface BollingerResult {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
  bandwidth: (number | null)[];
}

export function bollingerBands(values: number[], period = 20, stdDevMult = 2): BollingerResult {
  const middle = sma(values, period);
  const upper: (number | null)[] = new Array(values.length).fill(null);
  const lower: (number | null)[] = new Array(values.length).fill(null);
  const bandwidth: (number | null)[] = new Array(values.length).fill(null);

  for (let i = period - 1; i < values.length; i++) {
    const m = middle[i];
    if (m === null) continue;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = values[j] - m;
      variance += diff * diff;
    }
    const sd = Math.sqrt(variance / period);
    upper[i] = m + stdDevMult * sd;
    lower[i] = m - stdDevMult * sd;
    bandwidth[i] = m !== 0 ? (upper[i]! - lower[i]!) / Math.abs(m) : null;
  }
  return { upper, middle, lower, bandwidth };
}

export function atr(bars: OHLCBar[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(bars.length).fill(null);
  if (period <= 0 || bars.length <= period) return out;
  const tr: number[] = new Array(bars.length).fill(0);
  tr[0] = bars[0].high - bars[0].low;
  for (let i = 1; i < bars.length; i++) {
    const hl = bars[i].high - bars[i].low;
    const hc = Math.abs(bars[i].high - bars[i - 1].close);
    const lc = Math.abs(bars[i].low - bars[i - 1].close);
    tr[i] = Math.max(hl, hc, lc);
  }
  let sum = 0;
  for (let i = 1; i <= period; i++) sum += tr[i];
  let prev = sum / period;
  out[period] = prev;
  for (let i = period + 1; i < bars.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

export interface AdxResult {
  adx: (number | null)[];
  plusDI: (number | null)[];
  minusDI: (number | null)[];
}

export function adx(bars: OHLCBar[], period = 14): AdxResult {
  const n = bars.length;
  const adxOut: (number | null)[] = new Array(n).fill(null);
  const plusDI: (number | null)[] = new Array(n).fill(null);
  const minusDI: (number | null)[] = new Array(n).fill(null);
  if (period <= 0 || n < period * 2 + 1) {
    return { adx: adxOut, plusDI, minusDI };
  }

  const tr: number[] = new Array(n).fill(0);
  const dmPlus: number[] = new Array(n).fill(0);
  const dmMinus: number[] = new Array(n).fill(0);

  for (let i = 1; i < n; i++) {
    const upMove = bars[i].high - bars[i - 1].high;
    const downMove = bars[i - 1].low - bars[i].low;
    dmPlus[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    dmMinus[i] = downMove > upMove && downMove > 0 ? downMove : 0;
    tr[i] = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - bars[i - 1].close),
      Math.abs(bars[i].low - bars[i - 1].close),
    );
  }

  let sTr = 0;
  let sDmP = 0;
  let sDmM = 0;
  for (let i = 1; i <= period; i++) {
    sTr += tr[i];
    sDmP += dmPlus[i];
    sDmM += dmMinus[i];
  }

  const dx: (number | null)[] = new Array(n).fill(null);
  const calc = (i: number) => {
    const pdi = sTr === 0 ? 0 : (100 * sDmP) / sTr;
    const mdi = sTr === 0 ? 0 : (100 * sDmM) / sTr;
    plusDI[i] = pdi;
    minusDI[i] = mdi;
    const denom = pdi + mdi;
    dx[i] = denom === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / denom;
  };
  calc(period);

  for (let i = period + 1; i < n; i++) {
    sTr = sTr - sTr / period + tr[i];
    sDmP = sDmP - sDmP / period + dmPlus[i];
    sDmM = sDmM - sDmM / period + dmMinus[i];
    calc(i);
  }

  let dxSeed = 0;
  for (let i = period; i < period * 2; i++) dxSeed += dx[i] ?? 0;
  let prevAdx = dxSeed / period;
  adxOut[period * 2 - 1] = prevAdx;
  for (let i = period * 2; i < n; i++) {
    prevAdx = (prevAdx * (period - 1) + (dx[i] ?? 0)) / period;
    adxOut[i] = prevAdx;
  }

  return { adx: adxOut, plusDI, minusDI };
}

export function stochastic(bars: OHLCBar[], kPeriod = 14, dPeriod = 3): {
  k: (number | null)[];
  d: (number | null)[];
} {
  const k: (number | null)[] = new Array(bars.length).fill(null);
  for (let i = kPeriod - 1; i < bars.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (bars[j].high > hi) hi = bars[j].high;
      if (bars[j].low < lo) lo = bars[j].low;
    }
    const range = hi - lo;
    k[i] = range === 0 ? 50 : ((bars[i].close - lo) / range) * 100;
  }
  const compactK: number[] = [];
  const idxs: number[] = [];
  k.forEach((v, i) => {
    if (v !== null) {
      compactK.push(v);
      idxs.push(i);
    }
  });
  const dCompact = sma(compactK, dPeriod);
  const d: (number | null)[] = new Array(bars.length).fill(null);
  idxs.forEach((idx, i) => {
    d[idx] = dCompact[i];
  });
  return { k, d };
}

export function parabolicSar(bars: OHLCBar[], step = 0.02, maxStep = 0.2): (number | null)[] {
  const n = bars.length;
  const out: (number | null)[] = new Array(n).fill(null);
  if (n < 2) return out;

  let isUp = bars[1].close >= bars[0].close;
  let af = step;
  let ep = isUp ? bars[1].high : bars[1].low;
  let sar = isUp ? bars[0].low : bars[0].high;
  out[1] = sar;

  for (let i = 2; i < n; i++) {
    sar = sar + af * (ep - sar);
    if (isUp) {
      sar = Math.min(sar, bars[i - 1].low, bars[i - 2].low);
      if (bars[i].low < sar) {
        isUp = false;
        sar = ep;
        ep = bars[i].low;
        af = step;
      } else if (bars[i].high > ep) {
        ep = bars[i].high;
        af = Math.min(af + step, maxStep);
      }
    } else {
      sar = Math.max(sar, bars[i - 1].high, bars[i - 2].high);
      if (bars[i].high > sar) {
        isUp = true;
        sar = ep;
        ep = bars[i].high;
        af = step;
      } else if (bars[i].low < ep) {
        ep = bars[i].low;
        af = Math.min(af + step, maxStep);
      }
    }
    out[i] = sar;
  }
  return out;
}

export function chandelierExit(bars: OHLCBar[], period = 22, multiplier = 3): {
  longExit: (number | null)[];
  shortExit: (number | null)[];
} {
  const atrVals = atr(bars, period);
  const longExit: (number | null)[] = new Array(bars.length).fill(null);
  const shortExit: (number | null)[] = new Array(bars.length).fill(null);

  for (let i = period; i < bars.length; i++) {
    const a = atrVals[i];
    if (a === null) continue;
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (bars[j].high > hh) hh = bars[j].high;
      if (bars[j].low < ll) ll = bars[j].low;
    }
    longExit[i] = hh - a * multiplier;
    shortExit[i] = ll + a * multiplier;
  }
  return { longExit, shortExit };
}

export function realizedVolatility(closes: number[], period = 20): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  const logReturns: number[] = new Array(closes.length).fill(0);
  for (let i = 1; i < closes.length; i++) {
    logReturns[i] = closes[i - 1] > 0 && closes[i] > 0 ? Math.log(closes[i] / closes[i - 1]) : 0;
  }
  for (let i = period; i < closes.length; i++) {
    const slice = logReturns.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, r) => a + (r - mean) ** 2, 0) / slice.length;
    out[i] = Math.sqrt(variance) * Math.sqrt(252) * 100; // annualized %
  }
  return out;
}

export function rateOfChange(closes: number[], period = 10): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  for (let i = period; i < closes.length; i++) {
    const base = closes[i - period];
    out[i] = base !== 0 ? ((closes[i] - base) / base) * 100 : null;
  }
  return out;
}

export interface SwingPoint {
  index: number;
  time: number;
  price: number;
  type: "HIGH" | "LOW";
}

export function detectSwingPoints(bars: OHLCBar[], lookback = 3): SwingPoint[] {
  const points: SwingPoint[] = [];
  for (let i = lookback; i < bars.length - lookback; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j === i) continue;
      if (bars[j].high >= bars[i].high) isHigh = false;
      if (bars[j].low <= bars[i].low) isLow = false;
    }
    if (isHigh) points.push({ index: i, time: bars[i].time, price: bars[i].high, type: "HIGH" });
    if (isLow) points.push({ index: i, time: bars[i].time, price: bars[i].low, type: "LOW" });
  }
  return points;
}
