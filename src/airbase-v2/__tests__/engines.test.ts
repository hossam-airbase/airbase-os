import assert from "node:assert/strict";
import test from "node:test";
import { sma, ema, rsi, macd, bollingerBands, atr, adx, chandelierExit, parabolicSar, type OHLCBar } from "../quant/indicators.ts";
import { classifyMarketRegime } from "../quant/regime.ts";
import { calculateExpectedValue } from "../quant/strategies.ts";
import { calculateEffectiveLeverage, calculatePositionSize, evaluatePreTradeRisk, DEFAULT_RISK_POLICY } from "../risk/engine.ts";
import { assertOrderTransition, canTransitionOrderState, requiresReconciliation } from "../oms/state-machine.ts";
import { evaluateOpenPosition } from "../apme/engine.ts";
import { runBacktest } from "../quant/backtest.ts";
import { buildBarOhlcPath, MessageBus, TestClock } from "../kernel/index.ts";
import type { BrokerAccountInfo, BrokerPosition, InstrumentSpec, MarketCandle } from "../domain/types.ts";

// Deterministic numerical fixtures strictly inside unit test assertions
function makeTrendBars(count: number, start = 1.1, step = 0.001): OHLCBar[] {
  const bars: OHLCBar[] = [];
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.45) * 0.0008;
    const close = start + i * step + wave;
    const open = close - step * 0.6;
    bars.push({
      time: 1700000000 + i * 900,
      open,
      high: Math.max(open, close) + 0.0006,
      low: Math.min(open, close) - 0.0006,
      close,
      volume: 100 + i,
    });
  }
  return bars;
}

function makeCandles(bars: OHLCBar[], spread = 0.0002): MarketCandle[] {
  return bars.map((b) => ({
    time: b.time,
    isoTime: new Date(b.time * 1000).toISOString(),
    openBid: b.open,
    highBid: b.high,
    lowBid: b.low,
    closeBid: b.close,
    openAsk: b.open + spread,
    highAsk: b.high + spread,
    lowAsk: b.low + spread,
    closeAsk: b.close + spread,
    volume: b.volume,
    source: "capital_com",
  }));
}

test("indicators: SMA, EMA, RSI, MACD, BB, ATR, ADX, Chandelier, PSAR exactness", () => {
  const vals = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const sma3 = sma(vals, 3);
  assert.equal(sma3[0], null);
  assert.equal(sma3[1], null);
  assert.equal(sma3[2], 2);
  assert.equal(sma3[9], 9);

  const ema3 = ema(vals, 3);
  assert.equal(ema3[2], 2);
  assert.ok(ema3[9]! > 8.5 && ema3[9]! <= 10);

  const risingBars = makeTrendBars(80, 1.1, 0.0012);
  const closes = risingBars.map((b) => b.close);
  const rsiVals = rsi(closes, 14);
  assert.ok(rsiVals[79]! > 60 && rsiVals[79]! <= 100);

  const m = macd(closes);
  assert.ok(m.line[79] !== null && m.signal[79] !== null && m.histogram[79] !== null);

  const bb = bollingerBands(closes, 20, 2);
  assert.ok(bb.upper[79]! > bb.middle[79]! && bb.middle[79]! > bb.lower[79]!);

  const atrVals = atr(risingBars, 14);
  assert.ok(atrVals[79]! > 0);

  const adxVals = adx(risingBars, 14);
  assert.ok(adxVals.adx[79]! > 20);
  assert.ok(adxVals.plusDI[79]! > adxVals.minusDI[79]!);

  const ch = chandelierExit(risingBars, 22, 3);
  const windowLow = Math.min(...risingBars.slice(58, 80).map((b) => b.low));
  assert.ok(ch.longExit[79]! < risingBars[79].high);
  assert.ok(ch.shortExit[79]! > windowLow);

  const psar = parabolicSar(risingBars);
  assert.ok(psar[79] !== null);
});

test("regime classifier detects strong bullish trend with high confidence", () => {
  const bars = makeTrendBars(80, 1.05, 0.0015);
  const res = classifyMarketRegime(bars, 0.0002);
  assert.equal(res.regime, "STRONG_BULLISH_TREND");
  assert.ok(res.confidence > 0.65);
  assert.equal(Number((res.confidence + res.uncertainty).toFixed(4)), 1);
});

test("expected value formula computes net-of-cost expectancy", () => {
  const ev = calculateExpectedValue(0.55, 200, 100, 10);
  assert.ok(Math.abs(ev - 55) < 1e-9);
});

test("risk engine computes effective leverage and stop-budgeted CFD position size", () => {
  const eff = calculateEffectiveLeverage({
    userCap: 200,
    assetClassCap: 30,
    instrumentCap: 20,
    regulatoryCap: 30,
  });
  assert.equal(eff, 20);

  const sized = calculatePositionSize({
    accountEquity: 10000,
    riskPct: 1, // $100 risk budget
    entryPrice: 100,
    stopPrice: 95, // $5 stop distance
    instrument: {
      assetClass: "INDICES",
      minimumSize: 0.1,
      maximumSize: 1000,
      sizeIncrement: 0.1,
      contractMultiplier: 1,
      leverageFactor: 20,
    },
    policy: DEFAULT_RISK_POLICY,
  });
  assert.equal(sized.quantity, 20); // $100 / $5 = 20 units
  assert.equal(sized.monetaryRisk, 100);
});

test("risk engine blocks LIVE without confirmation and respects kill switch & mode", () => {
  const account: BrokerAccountInfo = {
    accountId: "ACC1",
    accountName: "Test",
    accountType: "CFD",
    status: "ENABLED",
    currency: "USD",
    preferred: true,
    balance: 10000,
    deposit: 500,
    profitLoss: 0,
    available: 9500,
    equity: 10000,
    hedgingMode: false,
    environment: "LIVE",
  };
  const instrument: InstrumentSpec = {
    epic: "EURUSD",
    name: "EUR/USD",
    assetClass: "CURRENCIES",
    baseCurrency: "EUR",
    quoteCurrency: "USD",
    marketStatus: "TRADEABLE",
    bid: 1.1,
    ask: 1.1002,
    spread: 0.0002,
    percentageChange: 0.1,
    minimumSize: 0.1,
    maximumSize: 5000,
    sizeIncrement: 0.1,
    contractMultiplier: 1,
    pricePrecision: 5,
    leverageFactor: 30,
    minStopDistance: 0.0005,
    scalingFactor: 10000,
  };

  const blockedLive = evaluatePreTradeRisk({
    environment: "LIVE",
    automationMode: "FULL_AUTO",
    isAutomated: true,
    killSwitchActive: true,
    account,
    openPositions: [],
    instrument,
    direction: "BUY",
    size: 10,
    entryPrice: 1.1002,
    stopLevel: null,
    limitLevel: 1.11,
    currentSpread: 0.0002,
    dailyPnl: 0,
    peakEquity: 10000,
    policy: { ...DEFAULT_RISK_POLICY, liveConfirmed: false },
  });
  assert.equal(blockedLive.approved, false);
  assert.ok(blockedLive.reasons.some((r) => r.includes("KILL_SWITCH_ACTIVE")));
  assert.ok(blockedLive.reasons.some((r) => r.includes("LIVE_CONFIRMATION_REQUIRED")));
  assert.ok(blockedLive.reasons.some((r) => r.includes("STOP_LOSS_REQUIRED")));
});

test("OMS state machine forbids blind retry from UNKNOWN", () => {
  assert.equal(canTransitionOrderState("UNKNOWN", "SUBMITTING"), false);
  assert.equal(canTransitionOrderState("UNKNOWN", "RECONCILING"), true);
  assert.equal(requiresReconciliation("UNKNOWN"), true);
  assert.throws(() => assertOrderTransition("UNKNOWN", "FILLED"));
});

test("APME mandates protective stop when position lacks stopLevel", () => {
  const bars = makeTrendBars(70, 1.1, 0.001);
  const candles = makeCandles(bars);
  const pos: BrokerPosition = {
    dealId: "DEAL-1",
    dealReference: null,
    epic: "EURUSD",
    instrumentName: "EUR/USD",
    direction: "BUY",
    size: 1,
    level: 1.12,
    currentBid: 1.16,
    currentAsk: 1.1602,
    currentPrice: 1.16,
    stopLevel: null,
    limitLevel: 1.2,
    trailingStop: false,
    guaranteedStop: false,
    currency: "USD",
    contractSize: 1,
    leverage: 20,
    unrealizedPnl: 0.04,
    createdDateUTC: new Date().toISOString(),
    marketStatus: "TRADEABLE",
    environment: "DEMO",
  };
  const health = evaluateOpenPosition({ position: pos, candles, currentSpread: 0.0002 });
  assert.equal(health.recommendedAction, "MOVE_STOP");
  assert.ok(health.proposedStopLevel !== null && health.proposedStopLevel < 1.16);
});

test("backtest engine runs causally and computes equity curve, walk-forward, and Monte Carlo", () => {
  const bars = makeTrendBars(180, 1.1, 0.0006);
  const candles = makeCandles(bars, 0.0002);
  const result = runBacktest(candles, {
    strategyCode: "TREND_EMA_PULLBACK",
    initialEquity: 10000,
    riskPerTradePct: 0.5,
    spreadPoints: 0.0002,
    slippagePoints: 0.00005,
    commissionPerUnit: 0,
  });
  assert.equal(result.barCount, 180);
  assert.ok(result.equityCurve.length > 100);
  assert.equal(result.monteCarlo.simulations, 200);
  assert.ok(result.simulation.deterministicHash.length === 16);
});

test("kernel TestClock & MessageBus dispatch timers and wildcard topics deterministically", () => {
  const fired: string[] = [];
  const clock = new TestClock(1_000);
  clock.setTimeAlert("B", 2_000, () => fired.push("B@2000"));
  clock.setTimeAlert("A", 2_000, () => fired.push("A@2000"));
  clock.setTimeAlert("C", 1_500, () => fired.push("C@1500"));
  const count = clock.advanceTo(2_500);
  assert.equal(count, 3);
  assert.deepEqual(fired, ["C@1500", "A@2000", "B@2000"]);

  const bus = new MessageBus({ clock });
  const seen: string[] = [];
  bus.subscribe("events.order.*", (ev) => seen.push(ev.type));
  bus.publish("events.order.submitted", "OrderSubmitted", { id: 1 });
  bus.publish("events.order.filled", "OrderFilled", { id: 1 });
  assert.deepEqual(seen, ["OrderSubmitted", "OrderFilled"]);
  assert.equal(bus.getOrderEventsCount(), 2);
});

test("SimulatedExchange adaptive OHLC path ordering mirrors Nautilus bar_adaptive_high_low_ordering", () => {
  const nearLowCandle: MarketCandle = {
    time: 1700000000,
    isoTime: new Date(1700000000 * 1000).toISOString(),
    openBid: 100.1,
    highBid: 102,
    lowBid: 100,
    closeBid: 101.8,
    openAsk: 100.2,
    highAsk: 102.1,
    lowAsk: 100.1,
    closeAsk: 101.9,
    volume: 100,
    source: "capital_com",
  };
  assert.deepEqual(
    buildBarOhlcPath(nearLowCandle, "ADAPTIVE").map((p) => p.label),
    ["O", "L", "H", "C"],
  );

  const nearHighCandle: MarketCandle = { ...nearLowCandle, openBid: 101.9, openAsk: 102.0 };
  assert.deepEqual(
    buildBarOhlcPath(nearHighCandle, "ADAPTIVE").map((p) => p.label),
    ["O", "H", "L", "C"],
  );
  assert.deepEqual(
    buildBarOhlcPath(nearHighCandle, "CONSERVATIVE_SL_FIRST", "BUY").map((p) => p.label),
    ["O", "L", "H", "C"],
  );
  assert.deepEqual(
    buildBarOhlcPath(nearLowCandle, "CONSERVATIVE_SL_FIRST", "SELL").map((p) => p.label),
    ["O", "H", "L", "C"],
  );
});

test("backtest kernel guarantees bit-for-bit replay determinism and tracks latency & OCO events", () => {
  const bars = makeTrendBars(220, 1.1, 0.0005);
  const candles = makeCandles(bars, 0.0002);

  const run1 = runBacktest(candles, {
    epic: "EURUSD",
    strategyCode: "VOLATILITY_BB_BREAKOUT",
    initialEquity: 10000,
    riskPerTradePct: 0.5,
    spreadPoints: 0.0002,
    slippagePoints: 0.00005,
    commissionPerUnit: 0.01,
    barOrderingMode: "ADAPTIVE",
    latencyMs: 250,
    probSlippage: 0.7,
    probFillOnLimit: 0.9,
    seed: 1337,
  });

  const run2 = runBacktest(candles, {
    epic: "EURUSD",
    strategyCode: "VOLATILITY_BB_BREAKOUT",
    initialEquity: 10000,
    riskPerTradePct: 0.5,
    spreadPoints: 0.0002,
    slippagePoints: 0.00005,
    commissionPerUnit: 0.01,
    barOrderingMode: "ADAPTIVE",
    latencyMs: 250,
    probSlippage: 0.7,
    probFillOnLimit: 0.9,
    seed: 1337,
  });

  assert.equal(run1.simulation.deterministicHash, run2.simulation.deterministicHash);
  assert.equal(run1.finalEquity, run2.finalEquity);
  assert.deepEqual(run1.trades, run2.trades);
  assert.ok(run1.simulation.eventsProcessed > 150);
  if (run1.totalTrades > 0) {
    assert.ok(run1.simulation.latencyQueueReleases >= 1);
    assert.ok(run1.simulation.ocoCancellations >= 1);
  }
});
