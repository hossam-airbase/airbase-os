import type { MarketCandle, OrderDirection } from "../domain/types.ts";
import {
  KernelCache,
  MessageBus,
  SimulatedExchange,
  TestClock,
  type BarOrderingMode,
  type JournaledEvent,
} from "../kernel/index.ts";
import { candlesToMidBars } from "./indicators.ts";
import { calculateExpectedValue, evaluateStrategyAtBar } from "./strategies.ts";

export interface BacktestConfig {
  strategyCode: string;
  initialEquity: number;
  riskPerTradePct: number;
  spreadPoints: number;
  slippagePoints: number;
  commissionPerUnit: number;
  parameters?: Record<string, number>;
  useBreakEvenAtR?: number;
  maxHoldingBars?: number;
  /** Nautilus-inspired deterministic simulation options */
  epic?: string;
  barOrderingMode?: BarOrderingMode;
  latencyMs?: number;
  probSlippage?: number;
  probFillOnLimit?: number;
  seed?: number;
}

export interface BacktestTrade {
  id: number;
  direction: OrderDirection;
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  size: number;
  stopLoss: number;
  takeProfit: number;
  grossPnl: number;
  costs: number;
  netPnl: number;
  rMultiple: number;
  maeR: number;
  mfeR: number;
  exitReason: "TAKE_PROFIT" | "STOP_LOSS" | "BREAK_EVEN" | "TIME_EXIT" | "END_OF_SERIES";
  barsHeld: number;
}

export interface EquityPoint {
  time: string;
  equity: number;
  drawdownPct: number;
}

export interface WalkForwardWindow {
  windowIndex: number;
  startTime: string;
  endTime: string;
  trades: number;
  netPnl: number;
  winRate: number;
  profitFactor: number | null;
  maxDrawdownPct: number;
}

export interface MonteCarloSummary {
  simulations: number;
  p5FinalEquity: number;
  p50FinalEquity: number;
  p95FinalEquity: number;
  p95MaxDrawdownPct: number;
}

export interface SimulationSummary {
  engineVersion: string;
  deterministicHash: string;
  barOrderingMode: BarOrderingMode;
  latencyMs: number;
  probSlippage: number;
  probFillOnLimit: number;
  eventsProcessed: number;
  orderEventsCount: number;
  ocoCancellations: number;
  latencyQueueReleases: number;
  sampleEvents: JournaledEvent[];
}

export interface BacktestResult {
  strategyCode: string;
  barCount: number;
  fromTime: string | null;
  toTime: string | null;
  initialEquity: number;
  finalEquity: number;
  netProfit: number;
  totalReturnPct: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number | null;
  expectancy: number;
  avgWin: number;
  avgLoss: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  calmarRatio: number | null;
  maxDrawdownPct: number;
  recoveryFactor: number | null;
  avgHoldingBars: number;
  maxConsecutiveLosses: number;
  avgMaeR: number;
  avgMfeR: number;
  trades: BacktestTrade[];
  equityCurve: EquityPoint[];
  walkForward: WalkForwardWindow[];
  monteCarlo: MonteCarloSummary;
  simulation: SimulationSummary;
}

function deterministicRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Runs a strictly causal, deterministic event-driven backtest powered by the
 * NautilusTrader-inspired Kernel (TestClock + MessageBus + KernelCache + SimulatedExchange).
 *
 * Guarantees bit-for-bit identical trades, equity curves, and `simulation.deterministicHash`
 * across repeated runs on the exact same real Capital.com candles and configuration.
 */
export function runBacktest(candles: MarketCandle[], config: BacktestConfig): BacktestResult {
  if (candles.length < 60) {
    throw new Error(
      `At least 60 real Capital.com candles are required for backtesting (received ${candles.length}).`,
    );
  }

  const epic = config.epic?.trim().toUpperCase() || "INSTRUMENT";
  const barOrderingMode: BarOrderingMode = config.barOrderingMode ?? "ADAPTIVE";
  const latencyMs = Math.max(0, Math.floor(config.latencyMs ?? 0));
  const probSlippage = Math.max(0, Math.min(1, config.probSlippage ?? 1));
  const probFillOnLimit = Math.max(0, Math.min(1, config.probFillOnLimit ?? 1));
  const spreadPoints = Math.max(0, config.spreadPoints);
  const slippagePoints = Math.max(0, config.slippagePoints);
  const commissionPerUnit = Math.max(0, config.commissionPerUnit);
  const seed = config.seed ?? 20261223;

  const bars = candlesToMidBars(candles);
  const initialTimeMs = candles[0].time * 1000;

  // Boot the deterministic event-driven kernel
  const clock = new TestClock(initialTimeMs);
  const bus = new MessageBus({
    clock,
    recordJournal: true,
    maxJournalEntries: 120,
    journalDataEvents: false,
  });
  const cache = new KernelCache(config.initialEquity);
  const exchange = new SimulatedExchange(clock, bus, cache, {
    epic,
    barOrderingMode,
    fillModel: {
      spreadPoints,
      slippagePoints,
      commissionPerUnit,
      probSlippage,
      probFillOnLimit,
    },
    latencyModel: { latencyMs },
    seed,
  });

  const equityCurve: EquityPoint[] = [];
  const halfSpread = spreadPoints / 2;

  // Register causal strategy subscriber on the MessageBus
  bus.subscribe<{ barIndex: number; candle: MarketCandle }>(`data.bar.${epic}`, (event) => {
    const { barIndex, candle } = event.payload;
    if (barIndex < 55) return;

    const openPositions = cache.getOpenPositions(epic);
    const hasPendingEntry = cache
      .getOpenOrders(epic)
      .some((o) => !o.reduceOnly && (o.status === "SUBMITTED" || o.status === "ACCEPTED"));

    if (openPositions.length > 0) {
      const pos = openPositions[0];
      const stopDist = Math.abs(pos.entryPrice - pos.initialStop);

      // Break-even protective stop move (emits OrderUpdated event)
      if (config.useBreakEvenAtR && !pos.movedBreakEven && stopDist > 0 && pos.stopOrderId) {
        if (pos.direction === "BUY") {
          if (candle.highBid - pos.entryPrice >= stopDist * config.useBreakEvenAtR) {
            const newStop = pos.entryPrice + Math.max(halfSpread * 2, slippagePoints);
            if (exchange.modifyOrderStop(pos.stopOrderId, newStop, "BREAK_EVEN")) {
              pos.stopLoss = newStop;
              pos.movedBreakEven = true;
            }
          }
        } else {
          const lowAsk = candle.lowAsk > 0 ? candle.lowAsk : candle.lowBid + spreadPoints;
          if (pos.entryPrice - lowAsk >= stopDist * config.useBreakEvenAtR) {
            const newStop = pos.entryPrice - Math.max(halfSpread * 2, slippagePoints);
            if (exchange.modifyOrderStop(pos.stopOrderId, newStop, "BREAK_EVEN")) {
              pos.stopLoss = newStop;
              pos.movedBreakEven = true;
            }
          }
        }
      }

      const barsHeld = barIndex - pos.entryIndex;
      if (config.maxHoldingBars && barsHeld >= config.maxHoldingBars) {
        exchange.closePositionAtMarket(pos.positionId, candle, "TIME_EXIT");
      }
      return;
    }

    if (hasPendingEntry) return;

    const equity = cache.getCashBalance();
    const signal = evaluateStrategyAtBar(config.strategyCode, bars, barIndex, config.parameters);
    if (signal && signal.stopDistance > 0 && equity > 0) {
      const bar = bars[barIndex];
      const estEntry =
        signal.direction === "BUY"
          ? (candle.closeAsk > 0 ? candle.closeAsk : bar.close + halfSpread) + slippagePoints
          : (candle.closeBid > 0 ? candle.closeBid : bar.close - halfSpread) - slippagePoints;
      const stopDistance = Math.abs(estEntry - signal.stopLoss);
      if (stopDistance <= 0) return;

      const riskMoney = equity * (config.riskPerTradePct / 100);
      const quantity = Math.max(0.01, riskMoney / stopDistance);

      bus.publish("signal.generated", "StrategySignal", {
        strategyCode: config.strategyCode,
        epic,
        direction: signal.direction,
        confidence: Number(signal.confidence.toFixed(3)),
        stopLoss: Number(signal.stopLoss.toFixed(5)),
        takeProfit: Number(signal.takeProfit.toFixed(5)),
      });

      const ord = bus.send<
        Parameters<SimulatedExchange["enqueueSubmitOrder"]>[0],
        ReturnType<SimulatedExchange["enqueueSubmitOrder"]>
      >("exec.submit_order", {
        epic,
        direction: signal.direction,
        orderType: "MARKET",
        quantity,
        reduceOnly: false,
        tag: config.strategyCode,
      });

      exchange.setPendingBracket(ord.clientOrderId, {
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
        initialRiskMoney: riskMoney,
      });
    }
  });

  // Strict 3-Phase Nautilus-style Event Loop
  for (let i = 55; i < bars.length; i++) {
    const candle = candles[i];

    // Phase 1: Exchange releases latency-matured commands & matches resting orders
    exchange.processBar(i, candle);

    // Phase 2: Strategy receives bar event & emits commands through MessageBus
    bus.publish(`data.bar.${epic}`, "BarEvent", { barIndex: i, candle });

    // Phase 3: Venue settles zero-latency orders on the same bar timestamp
    exchange.settleImmediateOrders();

    // Terminal bar liquidation so all metrics reflect closed equity cleanly
    if (i === bars.length - 1) {
      for (const pos of cache.getOpenPositions(epic)) {
        exchange.closePositionAtMarket(pos.positionId, candle, "END_OF_SERIES");
      }
    }

    const eq = cache.getCashBalance();
    const ddPct = cache.updateEquityMetrics(eq);
    equityCurve.push({
      time: candle.isoTime,
      equity: Number(eq.toFixed(2)),
      drawdownPct: Number(ddPct.toFixed(3)),
    });
  }

  const trades: BacktestTrade[] = exchange.getClosedTrades().map((t, idx) => {
    const stopDist = Math.abs(t.entryPrice - t.initialStop);
    return {
      id: idx + 1,
      direction: t.direction,
      entryTime: t.entryTime,
      exitTime: t.exitTime,
      entryPrice: t.entryPrice,
      exitPrice: t.exitPrice,
      size: t.quantity,
      stopLoss: t.stopLoss,
      takeProfit: t.takeProfit,
      grossPnl: t.grossPnl,
      costs: t.costs,
      netPnl: t.netPnl,
      rMultiple: t.initialRiskMoney > 0 ? t.netPnl / t.initialRiskMoney : 0,
      maeR: stopDist > 0 ? t.maePrice / stopDist : 0,
      mfeR: stopDist > 0 ? t.mfePrice / stopDist : 0,
      exitReason: t.exitReason,
      barsHeld: t.barsHeld,
    };
  });

  const equity = cache.getCashBalance();
  const maxDrawdownPct = cache.getMaxDrawdownPct();

  const wins = trades.filter((t) => t.netPnl > 0);
  const losses = trades.filter((t) => t.netPnl < 0);
  const grossProfit = wins.reduce((s, t) => s + t.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netPnl, 0));
  const totalCosts = trades.reduce((s, t) => s + t.costs, 0);
  const avgWin = wins.length ? grossProfit / wins.length : 0;
  const avgLoss = losses.length ? grossLoss / losses.length : 0;
  const winRate = trades.length ? wins.length / trades.length : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0;
  const expectancy = calculateExpectedValue(
    winRate,
    avgWin,
    avgLoss,
    trades.length ? totalCosts / trades.length : 0,
  );

  const returns = trades.map((t) => t.rMultiple);
  let sharpeRatio: number | null = null;
  let sortinoRatio: number | null = null;
  if (returns.length >= 2) {
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / returns.length;
    const std = Math.sqrt(variance);
    if (std > 0) sharpeRatio = Number(((mean / std) * Math.sqrt(returns.length)).toFixed(3));
    const down = returns.filter((r) => r < 0);
    if (down.length > 0) {
      const downVar = down.reduce((a, r) => a + r * r, 0) / returns.length;
      const downStd = Math.sqrt(downVar);
      if (downStd > 0) sortinoRatio = Number(((mean / downStd) * Math.sqrt(returns.length)).toFixed(3));
    }
  }

  const netProfit = equity - config.initialEquity;
  const totalReturnPct = config.initialEquity > 0 ? (netProfit / config.initialEquity) * 100 : 0;
  const calmarRatio = maxDrawdownPct > 0 ? Number((totalReturnPct / maxDrawdownPct).toFixed(3)) : null;
  const recoveryFactor =
    maxDrawdownPct > 0
      ? Number((netProfit / ((maxDrawdownPct / 100) * config.initialEquity)).toFixed(3))
      : null;

  let streak = 0;
  let maxConsecutiveLosses = 0;
  for (const t of trades) {
    if (t.netPnl < 0) {
      streak++;
      if (streak > maxConsecutiveLosses) maxConsecutiveLosses = streak;
    } else streak = 0;
  }

  // 3-window Walk-Forward segmentation over chronological real trades
  const walkForward: WalkForwardWindow[] = [];
  if (trades.length >= 3) {
    const wSize = Math.ceil(trades.length / 3);
    for (let w = 0; w < 3; w++) {
      const slice = trades.slice(w * wSize, (w + 1) * wSize);
      if (!slice.length) continue;
      const wWins = slice.filter((t) => t.netPnl > 0);
      const wLosses = slice.filter((t) => t.netPnl < 0);
      const wp = wWins.reduce((s, t) => s + t.netPnl, 0);
      const wl = Math.abs(wLosses.reduce((s, t) => s + t.netPnl, 0));
      let eq = config.initialEquity;
      let pk = eq;
      let mdd = 0;
      for (const t of slice) {
        eq += t.netPnl;
        if (eq > pk) pk = eq;
        const dd = pk > 0 ? ((pk - eq) / pk) * 100 : 0;
        if (dd > mdd) mdd = dd;
      }
      walkForward.push({
        windowIndex: w + 1,
        startTime: slice[0].entryTime,
        endTime: slice[slice.length - 1].exitTime,
        trades: slice.length,
        netPnl: Number(slice.reduce((s, t) => s + t.netPnl, 0).toFixed(2)),
        winRate: Number((wWins.length / slice.length).toFixed(4)),
        profitFactor: wl > 0 ? Number((wp / wl).toFixed(3)) : null,
        maxDrawdownPct: Number(mdd.toFixed(2)),
      });
    }
  }

  // Deterministic Monte Carlo resampling of actual trade outcomes (200 paths)
  const simulations = 200;
  const rng = deterministicRandom(42 + trades.length * 997);
  const mcFinals: number[] = [];
  const mcDds: number[] = [];
  for (let s = 0; s < simulations; s++) {
    let eq = config.initialEquity;
    let pk = eq;
    let mdd = 0;
    for (let k = 0; k < trades.length; k++) {
      const pick = trades[Math.floor(rng() * trades.length)];
      eq += pick.netPnl;
      if (eq > pk) pk = eq;
      const dd = pk > 0 ? ((pk - eq) / pk) * 100 : 0;
      if (dd > mdd) mdd = dd;
    }
    mcFinals.push(eq);
    mcDds.push(mdd);
  }
  mcFinals.sort((a, b) => a - b);
  mcDds.sort((a, b) => a - b);
  const pct = (arr: number[], q: number) =>
    arr.length
      ? Number(arr[Math.min(arr.length - 1, Math.floor(q * arr.length))].toFixed(2))
      : config.initialEquity;

  return {
    strategyCode: config.strategyCode,
    barCount: candles.length,
    fromTime: candles[0]?.isoTime ?? null,
    toTime: candles[candles.length - 1]?.isoTime ?? null,
    initialEquity: config.initialEquity,
    finalEquity: Number(equity.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    totalReturnPct: Number(totalReturnPct.toFixed(2)),
    totalTrades: trades.length,
    winningTrades: wins.length,
    losingTrades: losses.length,
    winRate: Number(winRate.toFixed(4)),
    profitFactor: profitFactor !== null ? Number(profitFactor.toFixed(3)) : null,
    expectancy: Number(expectancy.toFixed(4)),
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
    sharpeRatio,
    sortinoRatio,
    calmarRatio,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    recoveryFactor,
    avgHoldingBars: trades.length
      ? Number((trades.reduce((s, t) => s + t.barsHeld, 0) / trades.length).toFixed(1))
      : 0,
    maxConsecutiveLosses,
    avgMaeR: trades.length
      ? Number((trades.reduce((s, t) => s + t.maeR, 0) / trades.length).toFixed(3))
      : 0,
    avgMfeR: trades.length
      ? Number((trades.reduce((s, t) => s + t.mfeR, 0) / trades.length).toFixed(3))
      : 0,
    trades,
    equityCurve,
    walkForward,
    monteCarlo: {
      simulations,
      p5FinalEquity: pct(mcFinals, 0.05),
      p50FinalEquity: pct(mcFinals, 0.5),
      p95FinalEquity: pct(mcFinals, 0.95),
      p95MaxDrawdownPct: mcDds.length
        ? Number(mcDds[Math.min(mcDds.length - 1, Math.floor(0.95 * mcDds.length))].toFixed(2))
        : 0,
    },
    simulation: {
      engineVersion: "airbase-event-kernel/2.1-nautilus",
      deterministicHash: bus.getDeterministicHash(),
      barOrderingMode,
      latencyMs,
      probSlippage,
      probFillOnLimit,
      eventsProcessed: bus.getEventsProcessed(),
      orderEventsCount: bus.getOrderEventsCount(),
      ocoCancellations: exchange.getOcoCancellations(),
      latencyQueueReleases: exchange.getLatencyQueueReleases(),
      sampleEvents: bus.getJournal(),
    },
  };
}
