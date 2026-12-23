"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { RefreshCw } from "lucide-react";
import type { BrokerPosition, CandleResolution, WorkingOrder } from "@airbase/domain/types.ts";
import type { CandlesPayload } from "@/lib/api/client";
import { fmtNum, fmtPrice, fmtShortTime, REGIME_LABELS, RESOLUTION_OPTIONS } from "./format";

type OverlayKey = "sma20" | "ema20" | "ema50" | "bollinger" | "chandelier" | "psar";

interface ChartPanelProps {
  epic: string | null;
  resolution: CandleResolution;
  onResolutionChange: (res: CandleResolution) => void;
  candlesData: CandlesPayload | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  positions: BrokerPosition[];
  workingOrders: WorkingOrder[];
  pricePrecision?: number | null;
  theme: "dark" | "light";
  connected: boolean;
}

const OVERLAY_OPTIONS: Array<{ key: OverlayKey; label: string; color: string }> = [
  { key: "ema20", label: "EMA 20", color: "#3b82f6" },
  { key: "ema50", label: "EMA 50", color: "#f59e0b" },
  { key: "sma20", label: "SMA 20", color: "#94a3b8" },
  { key: "bollinger", label: "Bollinger", color: "#64748b" },
  { key: "chandelier", label: "Chandelier", color: "#10b981" },
  { key: "psar", label: "PSAR", color: "#a855f7" },
];

export function ChartPanel({
  epic,
  resolution,
  onResolutionChange,
  candlesData,
  loading,
  error,
  onRefresh,
  positions,
  workingOrders,
  pricePrecision,
  theme,
  connected,
}: ChartPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [overlays, setOverlays] = useState<Record<OverlayKey, boolean>>({
    ema20: true,
    ema50: true,
    sma20: false,
    bollinger: false,
    chandelier: false,
    psar: false,
  });

  const matchingPositions = useMemo(
    () => (epic ? positions.filter((p) => p.epic === epic) : []),
    [epic, positions],
  );
  const matchingOrders = useMemo(
    () => (epic ? workingOrders.filter((o) => o.epic === epic) : []),
    [epic, workingOrders],
  );

  const lastCandle = candlesData?.candles[candlesData.candles.length - 1] ?? null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !candlesData || candlesData.candles.length === 0) {
      chartRef.current?.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      return;
    }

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
      rightPriceScale: {
        borderColor: isDark ? "#22324a" : "#d4dce6",
      },
      timeScale: {
        borderColor: isDark ? "#22324a" : "#d4dce6",
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        vertLine: { color: isDark ? "#334155" : "#94a3b8", style: LineStyle.Dashed },
        horzLine: { color: isDark ? "#334155" : "#94a3b8", style: LineStyle.Dashed },
      },
      width: el.clientWidth,
      height: 390,
    });
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#ef4444",
      borderUpColor: "#10b981",
      borderDownColor: "#ef4444",
      wickUpColor: "#10b981",
      wickDownColor: "#ef4444",
      priceFormat: {
        type: "price",
        precision: pricePrecision ?? 5,
        minMove: Number((1 / 10 ** (pricePrecision ?? 5)).toFixed(6)),
      },
    });
    candleSeriesRef.current = candleSeries;

    // Deduplicate & sort candles strictly ascending by UTC second
    const seen = new Set<number>();
    const seriesBars: Array<{
      time: UTCTimestamp;
      open: number;
      high: number;
      low: number;
      close: number;
      idx: number;
    }> = [];
    candlesData.candles.forEach((c, idx) => {
      if (seen.has(c.time)) return;
      seen.add(c.time);
      seriesBars.push({
        time: c.time as UTCTimestamp,
        open: (c.openBid + c.openAsk) / 2,
        high: (c.highBid + c.highAsk) / 2,
        low: (c.lowBid + c.lowAsk) / 2,
        close: (c.closeBid + c.closeAsk) / 2,
        idx,
      });
    });
    seriesBars.sort((a, b) => a.time - b.time);

    candleSeries.setData(
      seriesBars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })),
    );

    const addLineOverlay = (
      values: Array<number | null>,
      color: string,
      lineWidth: 1 | 2 = 1,
      style: LineStyle = LineStyle.Solid,
    ) => {
      const s = chart.addSeries(LineSeries, {
        color,
        lineWidth,
        lineStyle: style,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      const pts = seriesBars
        .map((b) => {
          const val = values[b.idx];
          return typeof val === "number" && Number.isFinite(val)
            ? { time: b.time, value: val }
            : null;
        })
        .filter((p): p is { time: UTCTimestamp; value: number } => p !== null);
      if (pts.length > 0) s.setData(pts);
    };

    if (overlays.ema20) addLineOverlay(candlesData.indicators.ema20, "#3b82f6", 2);
    if (overlays.ema50) addLineOverlay(candlesData.indicators.ema50, "#f59e0b", 2);
    if (overlays.sma20) addLineOverlay(candlesData.indicators.sma20, "#94a3b8", 1);
    if (overlays.bollinger) {
      addLineOverlay(candlesData.indicators.bollinger.upper, "#64748b", 1, LineStyle.Dotted);
      addLineOverlay(candlesData.indicators.bollinger.lower, "#64748b", 1, LineStyle.Dotted);
    }
    if (overlays.chandelier) {
      addLineOverlay(candlesData.indicators.chandelier.longExit, "#10b981", 1, LineStyle.Dashed);
      addLineOverlay(candlesData.indicators.chandelier.shortExit, "#ef4444", 1, LineStyle.Dashed);
    }
    if (overlays.psar) {
      addLineOverlay(candlesData.indicators.psar, "#a855f7", 1, LineStyle.SparseDotted);
    }

    // Broker-confirmed position & working order price lines
    for (const p of matchingPositions) {
      candleSeries.createPriceLine({
        price: p.level,
        color: p.direction === "BUY" ? "#3b82f6" : "#f97316",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: `${p.direction} ${p.size}`,
      });
      if (p.stopLevel !== null) {
        candleSeries.createPriceLine({
          price: p.stopLevel,
          color: "#ef4444",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "SL",
        });
      }
      if (p.limitLevel !== null) {
        candleSeries.createPriceLine({
          price: p.limitLevel,
          color: "#10b981",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "TP",
        });
      }
    }
    for (const o of matchingOrders) {
      candleSeries.createPriceLine({
        price: o.level,
        color: "#f59e0b",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: `ORD ${o.direction} ${o.size}`,
      });
    }

    chart.timeScale().fitContent();

    let rafId: number | null = null;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0) {
        if (rafId !== null) cancelAnimationFrame(rafId);
        const nextWidth = Math.floor(rect.width);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          chart.applyOptions({ width: nextWidth });
        });
      }
    });
    observer.observe(el);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
    };
  }, [candlesData, overlays, theme, matchingPositions, matchingOrders, pricePrecision]);

  return (
    <div className="ab-panel rounded-lg overflow-hidden flex flex-col">
      {/* Chart Header */}
      <div className="px-4 py-3 border-b border-[var(--ab-border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display font-semibold text-base whitespace-nowrap">
                {epic ?? "No Instrument Selected"}
              </h2>
              {candlesData?.source && (
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ab-muted)]">
                  CAPITAL.COM
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-[var(--ab-muted)]">
              <span>
                Bid{" "}
                <strong className="text-[var(--ab-text)]">
                  {fmtPrice(lastCandle?.closeBid, pricePrecision)}
                </strong>
              </span>
              <span>
                Ask{" "}
                <strong className="text-[var(--ab-text)]">
                  {fmtPrice(lastCandle?.closeAsk, pricePrecision)}
                </strong>
              </span>
              <span>
                Spread{" "}
                <strong className="text-[var(--ab-text)]">
                  {candlesData?.latestSpread !== null && candlesData?.latestSpread !== undefined
                    ? fmtNum(candlesData.latestSpread, Math.min(5, pricePrecision ?? 5))
                    : "—"}
                </strong>
              </span>
              {candlesData?.receivedAt && (
                <span>Updated {fmtShortTime(candlesData.receivedAt)} UTC</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--ab-border)] bg-[var(--ab-canvas)] p-0.5">
            {RESOLUTION_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onResolutionChange(opt.value)}
                className={`px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  resolution === opt.value
                    ? "bg-[var(--ab-accent)] text-white"
                    : "text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={!connected || !epic || loading}
            aria-label="Refresh candles"
            className="h-8 w-8 rounded-md border border-[var(--ab-border)] bg-[var(--ab-canvas)] hover:bg-[var(--ab-surface)] inline-flex items-center justify-center text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Indicator & Regime Strip */}
      <div className="px-4 py-2 border-b border-[var(--ab-border-soft)] bg-[var(--ab-shell)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {OVERLAY_OPTIONS.map((item) => {
            const active = overlays[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setOverlays((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                className={`px-2 py-0.5 rounded border font-mono text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "border-[var(--ab-border)] bg-[var(--ab-surface)] text-[var(--ab-text)]"
                    : "border-transparent text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: item.color, opacity: active ? 1 : 0.35 }}
                />
                {item.label}
              </button>
            );
          })}
        </div>

        {candlesData?.regime && (
          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="text-[var(--ab-muted)]">
              Regime:{" "}
              <strong className="text-[var(--ab-text)]">
                {REGIME_LABELS[candlesData.regime.regime]}
              </strong>
            </span>
            <span className="text-[var(--ab-muted)]">
              Conf{" "}
              <strong className="text-[var(--ab-text)]">
                {Math.round(candlesData.regime.confidence * 100)}%
              </strong>
            </span>
            <span className="text-[var(--ab-muted)]">
              ADX{" "}
              <strong className="text-[var(--ab-text)]">
                {fmtNum(candlesData.regime.adx, 1)}
              </strong>
            </span>
            <span className="text-[var(--ab-muted)]">
              RSI{" "}
              <strong className="text-[var(--ab-text)]">
                {fmtNum(candlesData.regime.rsi, 1)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Chart Canvas */}
      <div className="relative min-h-[390px] bg-[var(--ab-canvas)]">
        {!connected ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display font-semibold text-sm">Broker feed disconnected</p>
            <p className="mt-1.5 text-xs text-[var(--ab-muted)] max-w-sm">
              Connect Capital.com in Broker Control to stream authentic historical candles and
              bid/ask spreads. No synthetic series are rendered.
            </p>
          </div>
        ) : !epic ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display font-semibold text-sm">Select an instrument</p>
            <p className="mt-1.5 text-xs text-[var(--ab-muted)] max-w-sm">
              Search live Capital.com markets on the left to load price bars, regime diagnostics,
              and overlay indicators.
            </p>
          </div>
        ) : error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display font-semibold text-sm text-[var(--ab-negative)]">
              Market data unavailable
            </p>
            <p className="mt-1.5 text-xs text-[var(--ab-muted)] max-w-md">{error}</p>
          </div>
        ) : loading && !candlesData ? (
          <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-[var(--ab-muted)]">
            Loading Capital.com candles…
          </div>
        ) : candlesData && candlesData.candles.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-[var(--ab-muted)]">
            No historical bars returned by Capital.com for {epic}.
          </div>
        ) : null}

        <div
          ref={containerRef}
          className={`w-full h-[390px] ${
            !connected || !epic || error || !candlesData || candlesData.candles.length === 0
              ? "invisible"
              : "visible"
          }`}
        />
      </div>
    </div>
  );
}
