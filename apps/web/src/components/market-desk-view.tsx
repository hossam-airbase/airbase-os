"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, CheckCircle2, Search, ShieldCheck, Star } from "lucide-react";
import type {
  AssetClass,
  BrokerAccountInfo,
  BrokerEnvironment,
  BrokerPosition,
  CandleResolution,
  InstrumentSpec,
  OrderDirection,
  RiskPolicyConfig,
  WorkingOrder,
} from "@airbase/domain/types.ts";
import {
  fetchCandles,
  fetchMarketDetail,
  searchMarkets,
  submitOrder,
  type CandlesPayload,
} from "@/lib/api/client";
import { calculatePositionSize, DEFAULT_RISK_POLICY } from "@airbase/risk/engine.ts";
import { ChartPanel } from "./chart-panel";
import { ASSET_CLASS_LABELS, fmtMoney, fmtNum, fmtPrice } from "./format";

interface MarketDeskViewProps {
  user: User;
  environment: BrokerEnvironment;
  connected: boolean;
  account: BrokerAccountInfo | null;
  positions: BrokerPosition[];
  workingOrders: WorkingOrder[];
  riskPolicy: RiskPolicyConfig | null;
  watchlistEpics: string[];
  onToggleWatchlist: (epic: string) => void;
  selectedEpic: string | null;
  onSelectEpic: (epic: string) => void;
  onOrderExecuted: () => void;
  theme: "dark" | "light";
}

export function MarketDeskView({
  user,
  environment,
  connected,
  account,
  positions,
  workingOrders,
  riskPolicy,
  watchlistEpics,
  onToggleWatchlist,
  selectedEpic,
  onSelectEpic,
  onOrderExecuted,
  theme,
}: MarketDeskViewProps) {
  const [query, setQuery] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetClass | "ALL">("ALL");
  const [markets, setMarkets] = useState<InstrumentSpec[]>([]);
  const [searching, setSearching] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);

  const [detail, setDetail] = useState<InstrumentSpec | null>(null);
  const [resolution, setResolution] = useState<CandleResolution>("MINUTE_15");
  const [candlesData, setCandlesData] = useState<CandlesPayload | null>(null);
  const [candlesLoading, setCandlesLoading] = useState(false);
  const [candlesError, setCandlesError] = useState<string | null>(null);

  // Order ticket state
  const [direction, setDirection] = useState<OrderDirection>("BUY");
  const [riskPctInput, setRiskPctInput] = useState("0.5");
  const [sizeInput, setSizeInput] = useState("");
  const [stopInput, setStopInput] = useState("");
  const [profitInput, setProfitInput] = useState("");
  const [thesis, setThesis] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const runSearch = useCallback(
    async (term: string) => {
      if (!connected) return;
      setSearching(true);
      setMarketError(null);
      try {
        const res = await searchMarkets(user, environment, {
          q: term.trim() || undefined,
          epics: !term.trim() && watchlistEpics.length > 0 ? watchlistEpics : undefined,
        });
        setMarkets(res.markets);
      } catch (err) {
        setMarketError(err instanceof Error ? err.message : "Failed to search markets.");
      } finally {
        setSearching(false);
      }
    },
    [user, environment, connected, watchlistEpics],
  );

  useEffect(() => {
    if (connected) void runSearch(query);
    else setMarkets([]);
  }, [connected, environment]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadSymbolData = useCallback(
    async (epic: string, res: CandleResolution) => {
      if (!connected) return;
      setCandlesLoading(true);
      setCandlesError(null);
      try {
        const [detailRes, candleRes] = await Promise.all([
          fetchMarketDetail(user, environment, epic),
          fetchCandles(user, environment, epic, res, 220),
        ]);
        setDetail(detailRes.detail);
        setCandlesData(candleRes);
      } catch (err) {
        setCandlesError(err instanceof Error ? err.message : "Failed to load symbol data.");
      } finally {
        setCandlesLoading(false);
      }
    },
    [user, environment, connected],
  );

  useEffect(() => {
    if (connected && selectedEpic) {
      void loadSymbolData(selectedEpic, resolution);
    } else {
      setDetail(null);
      setCandlesData(null);
    }
  }, [connected, selectedEpic, resolution, loadSymbolData]);

  const filteredMarkets = useMemo(() => {
    if (assetFilter === "ALL") return markets;
    return markets.filter((m) => m.assetClass === assetFilter);
  }, [markets, assetFilter]);

  const activePolicy = riskPolicy ?? DEFAULT_RISK_POLICY;
  const entryPrice =
    detail !== null
      ? direction === "BUY"
        ? (detail.ask ?? detail.bid ?? 0)
        : (detail.bid ?? detail.ask ?? 0)
      : 0;
  const stopPrice = stopInput ? Number(stopInput) : NaN;
  const profitPrice = profitInput ? Number(profitInput) : NaN;

  const sizing = useMemo(() => {
    if (!account || !detail || !Number.isFinite(stopPrice) || entryPrice <= 0) return null;
    return calculatePositionSize({
      accountEquity: account.equity,
      riskPct: Math.max(0.05, Number(riskPctInput) || 0.5),
      entryPrice,
      stopPrice,
      instrument: detail,
      policy: activePolicy,
    });
  }, [account, detail, stopPrice, entryPrice, riskPctInput, activePolicy]);

  const opposingPos = useMemo(
    () =>
      selectedEpic
        ? positions.find((p) => p.epic === selectedEpic && p.direction !== direction)
        : undefined,
    [positions, selectedEpic, direction],
  );

  async function handleSubmitOrder() {
    if (!selectedEpic || !connected) return;
    const sizeVal = Number(sizeInput || sizing?.quantity || 0);
    if (!Number.isFinite(sizeVal) || sizeVal <= 0) {
      setOrderFeedback({ kind: "error", text: "Enter a positive order size or valid stop-loss to auto-size." });
      return;
    }
    setSubmitting(true);
    setOrderFeedback(null);
    try {
      const res = await submitOrder(user, {
        environment,
        epic: selectedEpic,
        direction,
        size: sizeVal,
        stopLevel: Number.isFinite(stopPrice) && stopPrice > 0 ? stopPrice : null,
        profitLevel: Number.isFinite(profitPrice) && profitPrice > 0 ? profitPrice : null,
        isAutomated: false,
        thesis: thesis.trim() || undefined,
      });
      if (res.approved) {
        setOrderFeedback({
          kind: "ok",
          text: `Order confirmed (${res.state ?? "FILLED"}). Deal ref: ${res.dealReference ?? res.orderId}`,
        });
        setThesis("");
        onOrderExecuted();
      } else {
        setOrderFeedback({
          kind: "error",
          text: res.risk?.reasons.join(" · ") || res.error || "Order rejected by risk gate.",
        });
      }
    } catch (err) {
      setOrderFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Order dispatch failed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid xl:grid-cols-[260px_minmax(0,1fr)_310px] gap-4 items-start">
        {/* Left Market Explorer */}
        <section className="ab-panel rounded-lg overflow-hidden flex flex-col">
          <div className="p-3 border-b border-[var(--ab-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm">Markets</h2>
              <span className="font-mono text-[10px] text-[var(--ab-muted)]">
                {markets.length} LIVE
              </span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="relative"
            >
              <Search className="w-3.5 h-3.5 text-[var(--ab-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                disabled={!connected}
                placeholder="Search EURUSD, GOLD, US500…"
                className="ab-input w-full h-8 pl-8 pr-2 rounded text-xs"
              />
            </form>
            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value as AssetClass | "ALL")}
              className="ab-input w-full h-8 px-2 rounded text-xs"
            >
              {Object.entries(ASSET_CLASS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-[430px] overflow-y-auto divide-y divide-[var(--ab-border-soft)]">
            {!connected ? (
              <div className="p-5 text-center text-xs text-[var(--ab-muted)]">
                Connect Capital.com in Broker Control to browse live instruments.
              </div>
            ) : marketError ? (
              <div className="p-4 text-xs text-[var(--ab-negative)]">{marketError}</div>
            ) : searching ? (
              <div className="p-5 text-center font-mono text-xs text-[var(--ab-muted)]">
                Querying Capital.com…
              </div>
            ) : filteredMarkets.length === 0 ? (
              <div className="p-5 text-center text-xs text-[var(--ab-muted)]">
                Search by epic or instrument name to load live broker quotes.
              </div>
            ) : (
              filteredMarkets.map((m) => {
                const isSelected = m.epic === selectedEpic;
                const isWatched = watchlistEpics.includes(m.epic);
                return (
                  <div
                    key={m.epic}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected ? "bg-[var(--ab-accent-soft)]" : "hover:bg-[var(--ab-surface)]/70"
                    }`}
                    onClick={() => onSelectEpic(m.epic)}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold truncate">{m.epic}</span>
                      </div>
                      <div className="text-[11px] text-[var(--ab-muted)] truncate">{m.name}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-xs">{fmtPrice(m.bid, m.pricePrecision)}</div>
                        <div
                          className={`text-[10px] ${
                            (m.percentageChange ?? 0) >= 0
                              ? "text-[var(--ab-positive)]"
                              : "text-[var(--ab-negative)]"
                          }`}
                        >
                          {m.percentageChange !== null
                            ? `${m.percentageChange > 0 ? "+" : ""}${m.percentageChange.toFixed(2)}%`
                            : "—"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(m.epic);
                        }}
                        aria-label="Toggle watchlist"
                        className="text-[var(--ab-muted)] hover:text-[var(--ab-warning)] cursor-pointer"
                      >
                        <Star
                          className="w-3.5 h-3.5"
                          fill={isWatched ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Central Chart & Specs */}
        <div className="space-y-4 min-w-0">
          <ChartPanel
            epic={selectedEpic}
            resolution={resolution}
            onResolutionChange={setResolution}
            candlesData={candlesData}
            loading={candlesLoading}
            error={candlesError}
            onRefresh={() => {
              if (selectedEpic) void loadSymbolData(selectedEpic, resolution);
            }}
            positions={positions}
            workingOrders={workingOrders}
            pricePrecision={detail?.pricePrecision}
            theme={theme}
            connected={connected}
          />

          {detail && (
            <div className="ab-panel rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs tabular-nums">
              <div>
                <div className="text-[11px] text-[var(--ab-muted)]">Asset Class</div>
                <div className="font-mono font-medium mt-0.5">{ASSET_CLASS_LABELS[detail.assetClass]}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ab-muted)]">Size Min / Max / Inc</div>
                <div className="font-mono font-medium mt-0.5">
                  {fmtNum(detail.minimumSize, 2)} / {fmtNum(detail.maximumSize, 0)} / {fmtNum(detail.sizeIncrement, 2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ab-muted)]">Min Stop Distance</div>
                <div className="font-mono font-medium mt-0.5">
                  {detail.minStopDistance !== null ? fmtNum(detail.minStopDistance, 4) : "—"}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ab-muted)]">Broker Max Leverage</div>
                <div className="font-mono font-medium mt-0.5">
                  {detail.leverageFactor !== null ? `1:${Math.round(detail.leverageFactor)}` : "—"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Deterministic Order Ticket */}
        <section className="ab-panel rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--ab-border)] pb-3">
            <div>
              <h2 className="font-display font-semibold text-sm">Order Ticket</h2>
              <div className="font-mono text-[11px] text-[var(--ab-muted)]">
                {selectedEpic ?? "No symbol"} · {environment}
              </div>
            </div>
            <ShieldCheck className="w-4 h-4 text-[var(--ab-accent)]" />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(["BUY", "SELL"] as OrderDirection[]).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setDirection(side)}
                className={`h-9 rounded-md font-mono text-xs font-bold transition-colors cursor-pointer ${
                  direction === side
                    ? side === "BUY"
                      ? "bg-[var(--ab-positive)] text-black"
                      : "bg-[var(--ab-negative)] text-white"
                    : "border border-[var(--ab-border)] text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                }`}
              >
                {side} {detail ? fmtPrice(side === "BUY" ? detail.ask : detail.bid, detail.pricePrecision) : ""}
              </button>
            ))}
          </div>

          {opposingPos && (
            <div className="rounded-md border border-[var(--ab-warning)]/40 bg-[var(--ab-warning-soft)] p-2.5 text-[11px] text-[var(--ab-warning)]">
              {account?.hedgingMode
                ? `Hedging active: opposing ${opposingPos.direction} ${opposingPos.size} position remains open.`
                : `Normal mode: opposing order may reduce or close ${opposingPos.direction} ${opposingPos.size}.`}
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[var(--ab-muted)]">Risk % / Trade</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  max="5"
                  value={riskPctInput}
                  onChange={(e) => setRiskPctInput(e.target.value)}
                  className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[var(--ab-muted)]">Size (override)</span>
                <input
                  type="number"
                  step="0.01"
                  value={sizeInput}
                  onChange={(e) => setSizeInput(e.target.value)}
                  placeholder={sizing ? String(sizing.quantity) : "Auto"}
                  className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ab-muted)]">
                  Stop-Loss {activePolicy.requireStopLoss ? "(required)" : "(optional)"}
                </span>
                <button
                  type="button"
                  disabled={!detail || !candlesData?.regime?.atr || entryPrice <= 0}
                  onClick={() => {
                    const curAtr = candlesData?.regime?.atr;
                    if (!curAtr || !detail || entryPrice <= 0) return;
                    const p = detail.pricePrecision ?? 5;
                    const sl =
                      direction === "BUY" ? entryPrice - curAtr * 1.5 : entryPrice + curAtr * 1.5;
                    const tp =
                      direction === "BUY" ? entryPrice + curAtr * 2.5 : entryPrice - curAtr * 2.5;
                    setStopInput(sl.toFixed(p));
                    setProfitInput(tp.toFixed(p));
                  }}
                  className="font-mono text-[10px] text-[var(--ab-accent)] hover:underline cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Use 1.5× ATR
                </button>
              </div>
              <input
                type="number"
                step="any"
                value={stopInput}
                onChange={(e) => setStopInput(e.target.value)}
                placeholder={entryPrice > 0 ? `Entry ${fmtPrice(entryPrice, detail?.pricePrecision)}` : "Price"}
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </div>

            <label className="block">
              <span className="text-[var(--ab-muted)]">Take-Profit (optional)</span>
              <input
                type="number"
                step="any"
                value={profitInput}
                onChange={(e) => setProfitInput(e.target.value)}
                placeholder="Target level"
                className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-[var(--ab-muted)]">Entry Thesis (audit log)</span>
              <textarea
                rows={2}
                value={thesis}
                onChange={(e) => setThesis(e.target.value)}
                placeholder="Document setup & invalidation condition…"
                className="ab-input mt-1 w-full p-2 rounded text-xs resize-none"
              />
            </label>
          </div>

          {/* Deterministic Pre-Trade Sizing Preview */}
          <div className="rounded-md bg-[var(--ab-canvas)] border border-[var(--ab-border-soft)] p-3 space-y-1.5 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-[var(--ab-muted)]">Risk-sized qty</span>
              <span>{sizing ? sizing.quantity : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ab-muted)]">Monetary risk</span>
              <span>
                {sizing ? fmtMoney(sizing.monetaryRisk, account?.currency) : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ab-muted)]">Effective leverage</span>
              <span>{sizing ? `1:${sizing.effectiveLeverage}` : "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ab-muted)]">Est. margin</span>
              <span>
                {sizing ? fmtMoney(sizing.estimatedMarginRequired, account?.currency) : "—"}
              </span>
            </div>
            {sizing?.constrainedBy && (
              <div className="text-[var(--ab-warning)] pt-1 border-t border-[var(--ab-border-soft)]">
                Constrained by: {sizing.constrainedBy}
              </div>
            )}
          </div>

          {orderFeedback && (
            <div
              role="alert"
              className={`rounded-md border p-2.5 text-[11px] flex items-start gap-2 ${
                orderFeedback.kind === "ok"
                  ? "border-[var(--ab-positive)]/40 bg-[var(--ab-positive-soft)] text-[var(--ab-positive)]"
                  : "border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] text-[var(--ab-negative)]"
              }`}
            >
              {orderFeedback.kind === "ok" ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{orderFeedback.text}</span>
            </div>
          )}

          {connected &&
            detail &&
            (() => {
              const hints: string[] = [];
              const effSize = Number(sizeInput || sizing?.quantity || 0);
              if (activePolicy.requireStopLoss && (!stopInput || !Number.isFinite(stopPrice) || stopPrice <= 0)) {
                hints.push("Stop-loss is required by risk policy — click 'Use 1.5× ATR' above.");
              } else if (Number.isFinite(stopPrice) && stopPrice > 0 && entryPrice > 0) {
                if (direction === "BUY" && stopPrice >= entryPrice) {
                  hints.push("BUY stop-loss must be below entry price.");
                } else if (direction === "SELL" && stopPrice <= entryPrice) {
                  hints.push("SELL stop-loss must be above entry price.");
                }
              }
              if (detail.minimumSize !== null && effSize > 0 && effSize < detail.minimumSize) {
                hints.push(`Minimum size for ${detail.epic} is ${detail.minimumSize}.`);
              }
              if (hints.length === 0) return null;
              return (
                <div className="rounded-md border border-[var(--ab-warning)]/35 bg-[var(--ab-warning)]/10 p-2 text-[11px] text-[var(--ab-warning)]">
                  {hints.join(" ")}
                </div>
              );
            })()}

          <button
            type="button"
            disabled={!connected || !selectedEpic || submitting}
            onClick={handleSubmitOrder}
            className={`w-full h-10 rounded-md font-semibold text-xs transition cursor-pointer disabled:opacity-40 ${
              direction === "BUY"
                ? "bg-[var(--ab-positive)] text-black hover:brightness-105"
                : "bg-[var(--ab-negative)] text-white hover:brightness-110"
            }`}
          >
            {submitting
              ? "Validating & Dispatching…"
              : `Submit ${direction} Order (${environment})`}
          </button>
        </section>
      </div>
    </div>
  );
}
