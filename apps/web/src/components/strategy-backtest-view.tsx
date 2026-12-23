"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  AreaSeries,
  ColorType,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { AlertTriangle, CheckCircle2, Play } from "lucide-react";
import type {
  BrokerAccountInfo,
  BrokerEnvironment,
  CandleResolution,
  StrategyLifecycleStage,
} from "@airbase/domain/types.ts";
import {
  deployStrategy,
  fetchBacktestRuns,
  fetchStrategies,
  runBacktestRequest,
  updateStrategy,
  type BacktestHistoryRow,
  type BacktestResultPayload,
  type StrategyRecord,
} from "@/lib/api/client";
import { fmtMoney, fmtNum, fmtPct, fmtTime, RESOLUTION_OPTIONS } from "./format";

interface StrategyBacktestViewProps {
  user: User;
  environment: BrokerEnvironment;
  connected: boolean;
  account: BrokerAccountInfo | null;
  defaultEpic: string | null;
  theme: "dark" | "light";
}

const STAGES: StrategyLifecycleStage[] = [
  "RESEARCH",
  "BACKTESTED",
  "VALIDATED",
  "DEMO",
  "SHADOW",
  "LIVE_PILOT",
  "PRODUCTION",
  "SUSPENDED",
];

function EquityCurveChart({
  curve,
  theme,
}: {
  curve: Array<{ time: string | number; equity: number }>;
  theme: "dark" | "light";
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || curve.length === 0) return;
    const isDark = theme === "dark";
    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: isDark ? "#0b1220" : "#ffffff" },
        textColor: isDark ? "#94a3b8" : "#475569",
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? "#172235" : "#eef2f6" },
        horzLines: { color: isDark ? "#172235" : "#eef2f6" },
      },
      rightPriceScale: { borderColor: isDark ? "#22324a" : "#d4dce6" },
      timeScale: { borderColor: isDark ? "#22324a" : "#d4dce6", timeVisible: true },
      width: el.clientWidth,
      height: 240,
    });
    chartRef.current = chart;

    const series = chart.addSeries(AreaSeries, {
      lineColor: "#3b82f6",
      topColor: "rgba(59, 130, 246, 0.25)",
      bottomColor: "rgba(59, 130, 246, 0.01)",
      lineWidth: 2,
    });

    const seen = new Set<number>();
    const pts = curve
      .map((p) => {
        const unix =
          typeof p.time === "number" ? p.time : Math.floor(new Date(p.time).getTime() / 1000);
        return { unix, equity: p.equity };
      })
      .filter((p) => {
        if (!Number.isFinite(p.unix) || seen.has(p.unix)) return false;
        seen.add(p.unix);
        return true;
      })
      .sort((a, b) => a.unix - b.unix)
      .map((p) => ({ time: p.unix as UTCTimestamp, value: p.equity }));

    if (pts.length > 0) {
      series.setData(pts);
      chart.timeScale().fitContent();
    }

    let rafId: number | null = null;
    const obs = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) {
        if (rafId !== null) cancelAnimationFrame(rafId);
        const nextW = Math.floor(w);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          chart.applyOptions({ width: nextW });
        });
      }
    });
    obs.observe(el);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      obs.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [curve, theme]);

  return <div ref={ref} className="w-full h-[240px]" />;
}

export function StrategyBacktestView({
  user,
  environment,
  connected,
  account,
  defaultEpic,
  theme,
}: StrategyBacktestViewProps) {
  const [strategies, setStrategies] = useState<StrategyRecord[]>([]);
  const [history, setHistory] = useState<BacktestHistoryRow[]>([]);
  const [selectedCode, setSelectedCode] = useState("TREND_EMA_PULLBACK");
  const [epic, setEpic] = useState(defaultEpic ?? "");
  const [resolution, setResolution] = useState<CandleResolution>("MINUTE_15");
  const [barCount, setBarCount] = useState("300");
  const [initialEquity, setInitialEquity] = useState("10000");
  const [riskPct, setRiskPct] = useState("0.5");
  const [spreadPts, setSpreadPts] = useState("0.0002");
  const [slippagePts, setSlippagePts] = useState("0.00005");
  const [breakEvenR, setBreakEvenR] = useState("1.0");
  const [maxHold, setMaxHold] = useState("48");
  const [barOrderingMode, setBarOrderingMode] = useState<
    "ADAPTIVE" | "CONSERVATIVE_SL_FIRST" | "O_L_H_C" | "O_H_L_C"
  >("ADAPTIVE");
  const [latencyMs, setLatencyMs] = useState("0");
  const [probSlippage, setProbSlippage] = useState("1.0");
  const [probFillOnLimit, setProbFillOnLimit] = useState("1.0");
  const [showEventTape, setShowEventTape] = useState(false);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<BacktestResultPayload | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [sRes, bRes] = await Promise.all([fetchStrategies(user), fetchBacktestRuns(user)]);
      setStrategies(sRes.strategies);
      setHistory(bRes.runs);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to load strategy studio data.",
      });
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!epic && defaultEpic) setEpic(defaultEpic);
  }, [defaultEpic, epic]);

  async function handleRunBacktest() {
    if (!epic.trim()) {
      setFeedback({ kind: "error", text: "Enter a live Capital.com epic (e.g. EURUSD, GOLD)." });
      return;
    }
    setRunning(true);
    setFeedback(null);
    try {
      const res = await runBacktestRequest(user, {
        environment,
        strategyCode: selectedCode,
        epic: epic.trim().toUpperCase(),
        resolution,
        barCount: Math.max(80, Math.min(1000, Number(barCount) || 300)),
        initialEquity: Math.max(100, Number(initialEquity) || 10000),
        riskPerTradePct: Math.max(0.05, Math.min(5, Number(riskPct) || 0.5)),
        spreadPoints: Math.max(0, Number(spreadPts) || 0),
        slippagePoints: Math.max(0, Number(slippagePts) || 0),
        commissionPerUnit: 0,
        useBreakEvenAtR: Number(breakEvenR) > 0 ? Number(breakEvenR) : undefined,
        maxHoldingBars: Number(maxHold) > 0 ? Number(maxHold) : undefined,
        barOrderingMode,
        latencyMs: Math.max(0, Math.floor(Number(latencyMs) || 0)),
        probSlippage: Math.max(0, Math.min(1, Number(probSlippage) || 0)),
        probFillOnLimit: Math.max(0, Math.min(1, Number(probFillOnLimit) || 0)),
      });
      setResult(res);
      setFeedback({
        kind: "ok",
        text: `Backtest saved (${res.result.barCount} real Capital.com bars, ${res.result.totalTrades} trades).`,
      });
      void refresh();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Backtest failed.",
      });
    } finally {
      setRunning(false);
    }
  }

  async function handleStageChange(strategyId: string, stage: StrategyLifecycleStage) {
    try {
      await updateStrategy(user, { strategyId, lifecycleStage: stage });
      await refresh();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to update strategy stage.",
      });
    }
  }

  async function handleDeploy(strategy: StrategyRecord) {
    if (!account) {
      setFeedback({ kind: "error", text: "Activate a Capital.com account before deploying." });
      return;
    }
    if (!epic.trim()) {
      setFeedback({ kind: "error", text: "Enter an epic to attach to the deployment." });
      return;
    }
    try {
      await deployStrategy(user, {
        strategyId: strategy.strategyId,
        accountId: account.accountId,
        environment,
        epics: [epic.trim().toUpperCase()],
        resolution,
        riskBudgetPct: Math.min(2, Math.max(0.05, Number(riskPct) || 0.5)),
        enabled: true,
      });
      setFeedback({
        kind: "ok",
        text: `Created deployment of ${strategy.name} on ${account.accountName} (${environment}).`,
      });
      await refresh();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Deployment failed.",
      });
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Strategy Studio & Research Lab
        </h1>
        <p className="mt-1 text-sm text-[var(--ab-muted)]">
          Manage strategy lifecycle stages and run cost-aware backtests, walk-forward windows, and
          Monte Carlo stress simulations exclusively on real Capital.com candle history.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border p-3.5 text-xs flex items-start gap-2.5 ${
            feedback.kind === "ok"
              ? "border-[var(--ab-positive)]/40 bg-[var(--ab-positive-soft)] text-[var(--ab-positive)]"
              : "border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] text-[var(--ab-negative)]"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Strategy Fleet */}
      <section className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {strategies.map((s) => (
          <div
            key={s.strategyId}
            className={`ab-panel rounded-lg p-4 flex flex-col justify-between gap-3 ${
              selectedCode === s.code ? "border-[var(--ab-accent)]" : ""
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCode(s.code)}
                  className="font-display font-semibold text-sm text-left hover:text-[var(--ab-accent)] cursor-pointer"
                >
                  {s.name}
                </button>
                <span className="font-mono text-[10px] text-[var(--ab-muted)]">
                  v{s.activeVersion}
                </span>
              </div>
              <div className="font-mono text-[10px] text-[var(--ab-muted)] mt-0.5">
                {s.code} · {s.category}
              </div>
              <p className="mt-2 text-xs text-[var(--ab-muted)] leading-relaxed">{s.description}</p>
            </div>
            <div className="space-y-2 pt-2 border-t border-[var(--ab-border-soft)]">
              <select
                value={s.lifecycleStage}
                onChange={(e) =>
                  handleStageChange(s.strategyId, e.target.value as StrategyLifecycleStage)
                }
                className="ab-input w-full h-8 px-2 rounded text-[11px] font-mono"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-[var(--ab-muted)]">
                  {s.deployments.length} deploy(s)
                </span>
                <button
                  type="button"
                  disabled={!account}
                  onClick={() => handleDeploy(s)}
                  className="h-7 px-2.5 rounded border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] text-[11px] font-medium cursor-pointer disabled:opacity-40"
                >
                  Deploy
                </button>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Real-History Backtest Runner */}
      <div className="grid xl:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
        <section className="ab-panel rounded-lg p-4 space-y-3 text-xs">
          <h2 className="font-display font-semibold text-base pb-2 border-b border-[var(--ab-border)]">
            Backtest Runner
          </h2>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Strategy</span>
            <select
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono"
            >
              {strategies.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[var(--ab-muted)]">Broker Epic</span>
              <input
                type="text"
                value={epic}
                onChange={(e) => setEpic(e.target.value)}
                placeholder="EURUSD"
                className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono uppercase"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ab-muted)]">Timeframe</span>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as CandleResolution)}
                className="ab-input mt-1 w-full h-9 px-2.5 rounded font-mono"
              >
                {RESOLUTION_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[var(--ab-muted)]">Bars (80–1000)</span>
              <input
                type="number"
                value={barCount}
                onChange={(e) => setBarCount(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ab-muted)]">Initial Equity</span>
              <input
                type="number"
                value={initialEquity}
                onChange={(e) => setInitialEquity(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[var(--ab-muted)]">Risk % / Trade</span>
              <input
                type="number"
                step="0.05"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ab-muted)]">Spread (pts)</span>
              <input
                type="number"
                step="0.0001"
                value={spreadPts}
                onChange={(e) => setSpreadPts(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[var(--ab-muted)]">Slippage (pts)</span>
              <input
                type="number"
                step="0.00001"
                value={slippagePts}
                onChange={(e) => setSlippagePts(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ab-muted)]">Break-Even R</span>
              <input
                type="number"
                step="0.1"
                value={breakEvenR}
                onChange={(e) => setBreakEvenR(e.target.value)}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-[var(--ab-muted)]">Max Holding Bars</span>
            <input
              type="number"
              value={maxHold}
              onChange={(e) => setMaxHold(e.target.value)}
              className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
            />
          </label>
          <div className="pt-2 border-t border-[var(--ab-border-soft)] space-y-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ab-muted)]">
              Event-Driven Kernel & Fill Model
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[var(--ab-muted)]">OHLC Path</span>
                <select
                  value={barOrderingMode}
                  onChange={(e) =>
                    setBarOrderingMode(
                      e.target.value as
                        | "ADAPTIVE"
                        | "CONSERVATIVE_SL_FIRST"
                        | "O_L_H_C"
                        | "O_H_L_C",
                    )
                  }
                  className="ab-input mt-1 w-full h-8 px-2 rounded font-mono text-[11px]"
                >
                  <option value="ADAPTIVE">Adaptive</option>
                  <option value="CONSERVATIVE_SL_FIRST">SL First</option>
                  <option value="O_L_H_C">O→L→H→C</option>
                  <option value="O_H_L_C">O→H→L→C</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[var(--ab-muted)]">Latency (ms)</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={latencyMs}
                  onChange={(e) => setLatencyMs(e.target.value)}
                  className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[var(--ab-muted)]">Slippage Prob</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  value={probSlippage}
                  onChange={(e) => setProbSlippage(e.target.value)}
                  className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[var(--ab-muted)]">Limit Fill Prob</span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  value={probFillOnLimit}
                  onChange={(e) => setProbFillOnLimit(e.target.value)}
                  className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                />
              </label>
            </div>
          </div>
          <button
            type="button"
            disabled={!connected || running}
            onClick={handleRunBacktest}
            className="w-full h-9 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? "Running on Broker History…" : "Run Cost-Aware Backtest"}
          </button>
          {!connected && (
            <p className="text-[11px] text-[var(--ab-warning)]">
              Connect Capital.com first — backtests strictly refuse synthetic series.
            </p>
          )}
        </section>

        {/* Results */}
        <section className="ab-panel rounded-lg p-5 space-y-5 min-w-0">
          {!result ? (
            <div className="min-h-[280px] flex flex-col items-center justify-center text-center">
              <p className="font-display font-semibold text-sm">No active backtest output</p>
              <p className="mt-1 text-xs text-[var(--ab-muted)] max-w-sm">
                Execute a backtest against authentic Capital.com historical bars to inspect equity
                curve, expectancy, walk-forward windows, and Monte Carlo drawdowns.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ab-border)]">
                <div>
                  <h2 className="font-display font-semibold text-base">
                    Equity Curve & Risk-Adjusted Performance
                  </h2>
                  <div className="font-mono text-[11px] text-[var(--ab-muted)]">
                    {result.result.barCount} bars · {fmtTime(result.result.fromTime)} →{" "}
                    {fmtTime(result.result.toTime)}
                  </div>
                </div>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    result.result.netProfit >= 0
                      ? "text-[var(--ab-positive)]"
                      : "text-[var(--ab-negative)]"
                  }`}
                >
                  {fmtMoney(result.result.netProfit)} ({fmtPct(result.result.totalReturnPct)})
                </span>
              </div>

              <EquityCurveChart curve={result.result.equityCurve} theme={theme} />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                {[
                  ["Trades", String(result.result.totalTrades)],
                  ["Win Rate", fmtPct(result.result.winRate * 100)],
                  ["Profit Factor", fmtNum(result.result.profitFactor, 2)],
                  ["Expectancy / Trade", fmtMoney(result.result.expectancy)],
                  ["Sharpe Ratio", fmtNum(result.result.sharpeRatio, 2)],
                  ["Sortino Ratio", fmtNum(result.result.sortinoRatio, 2)],
                  ["Max Drawdown", fmtPct(result.result.maxDrawdownPct)],
                  ["Avg MAE / MFE (R)", `${fmtNum(result.result.avgMaeR, 2)} / ${fmtNum(result.result.avgMfeR, 2)}`],
                ].map(([label, value]) => (
                  <div key={label} className="ab-surface rounded-md p-3">
                    <div className="text-[11px] text-[var(--ab-muted)]">{label}</div>
                    <div className="mt-1 font-mono font-semibold text-sm">{value}</div>
                  </div>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs tabular-nums">
                <div className="ab-surface rounded-md p-3.5">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ab-muted)] mb-2">
                    Walk-Forward Windows
                  </div>
                  <div className="space-y-1.5">
                    {result.result.walkForward.map((w) => (
                      <div key={w.windowIndex} className="flex justify-between font-mono text-[11px]">
                        <span>Window {w.windowIndex} ({w.trades}t)</span>
                        <span
                          className={
                            (w.netPnl ?? w.netProfit ?? 0) >= 0
                              ? "text-[var(--ab-positive)]"
                              : "text-[var(--ab-negative)]"
                          }
                        >
                          {fmtMoney(w.netPnl ?? w.netProfit ?? 0)} · PF {fmtNum(w.profitFactor, 2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ab-surface rounded-md p-3.5">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ab-muted)] mb-2">
                    Monte Carlo ({result.result.monteCarlo.simulations} paths)
                  </div>
                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[var(--ab-muted)]">P5 Final Equity</span>
                      <span>{fmtMoney(result.result.monteCarlo.p5FinalEquity)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--ab-muted)]">P50 Final Equity</span>
                      <span>{fmtMoney(result.result.monteCarlo.p50FinalEquity)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--ab-muted)]">P95 Final Equity</span>
                      <span>{fmtMoney(result.result.monteCarlo.p95FinalEquity)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--ab-muted)]">P95 Max Drawdown</span>
                      <span className="text-[var(--ab-negative)]">
                        {fmtPct(result.result.monteCarlo.p95MaxDrawdownPct)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {result.result.simulation && (
                <div className="ab-surface rounded-md p-3.5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ab-muted)]">
                        Deterministic Kernel Replay ({result.result.simulation.barOrderingMode})
                      </div>
                      <div className="font-mono text-[11px] mt-0.5 text-[var(--ab-text-secondary)]">
                        SHA-256 Fingerprint:{" "}
                        <strong className="text-[var(--ab-accent)]">
                          {result.result.simulation.deterministicHash}
                        </strong>{" "}
                        · Latency {result.result.simulation.latencyMs}ms
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEventTape((v) => !v)}
                      className="h-7 px-2.5 rounded border border-[var(--ab-border)] hover:bg-[var(--ab-panel)] font-mono text-[11px] cursor-pointer"
                    >
                      {showEventTape
                        ? "Hide Event Tape"
                        : `Inspect Event Tape (${result.result.simulation.sampleEvents.length})`}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-[11px] tabular-nums">
                    <div>
                      <span className="text-[var(--ab-muted)]">Bus Events: </span>
                      <strong>{result.result.simulation.eventsProcessed}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Order Events: </span>
                      <strong>{result.result.simulation.orderEventsCount}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">OCO Cancels: </span>
                      <strong>{result.result.simulation.ocoCancellations}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Latency Releases: </span>
                      <strong>{result.result.simulation.latencyQueueReleases}</strong>
                    </div>
                  </div>

                  {showEventTape && result.result.simulation.sampleEvents.length > 0 && (
                    <div className="max-h-60 overflow-y-auto border-t border-[var(--ab-border-soft)] pt-2">
                      <table className="w-full text-left font-mono text-[10px] tabular-nums">
                        <thead>
                          <tr className="text-[var(--ab-muted)] border-b border-[var(--ab-border-soft)]">
                            <th className="py-1 pr-2">#</th>
                            <th className="py-1 pr-2">Event</th>
                            <th className="py-1 pr-2">Topic</th>
                            <th className="py-1">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ab-border-soft)]">
                          {result.result.simulation.sampleEvents.map((ev) => (
                            <tr key={ev.seq}>
                              <td className="py-1 pr-2 text-[var(--ab-muted)]">{ev.seq}</td>
                              <td className="py-1 pr-2 font-semibold">{ev.type}</td>
                              <td className="py-1 pr-2 text-[var(--ab-muted)]">{ev.topic}</td>
                              <td className="py-1 text-[var(--ab-muted)]">{fmtTime(ev.isoTime)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Persisted Backtest History */}
      {history.length > 0 && (
        <section className="ab-panel rounded-lg p-4 overflow-x-auto">
          <h2 className="font-display font-semibold text-sm mb-3">Persisted Research Runs</h2>
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ab-border)] text-[11px] font-mono uppercase tracking-wider text-[var(--ab-muted)]">
                <th className="py-2 pr-3 font-medium">Strategy</th>
                <th className="py-2 pr-3 font-medium">Epic / TF</th>
                <th className="py-2 pr-3 font-medium text-right">Trades</th>
                <th className="py-2 pr-3 font-medium text-right">Win %</th>
                <th className="py-2 pr-3 font-medium text-right">PF</th>
                <th className="py-2 pr-3 font-medium text-right">Sharpe</th>
                <th className="py-2 pr-3 font-medium text-right">Max DD</th>
                <th className="py-2 font-medium text-right">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)] font-mono text-[11px]">
              {history.map((r) => (
                <tr key={r.runId}>
                  <td className="py-2 pr-3">{r.strategyCode}</td>
                  <td className="py-2 pr-3">
                    {r.epic} · {r.resolution}
                  </td>
                  <td className="py-2 pr-3 text-right">{r.totalTrades}</td>
                  <td className="py-2 pr-3 text-right">{fmtPct(Number(r.winRate) * 100)}</td>
                  <td className="py-2 pr-3 text-right">{fmtNum(r.profitFactor, 2)}</td>
                  <td className="py-2 pr-3 text-right">{fmtNum(r.sharpeRatio, 2)}</td>
                  <td className="py-2 pr-3 text-right">{fmtPct(r.maxDrawdownPct)}</td>
                  <td className="py-2 text-right text-[var(--ab-muted)]">{fmtTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
