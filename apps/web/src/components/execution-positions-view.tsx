"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import { Activity, AlertTriangle, CheckCircle2, Edit3, X } from "lucide-react";
import type {
  AutomationMode,
  BrokerEnvironment,
  BrokerPosition,
  PositionHealthAssessment,
} from "@airbase/domain/types.ts";
import {
  closeBrokerPosition,
  evaluateApmeCycle,
  modifyPositionStop,
} from "@/lib/api/client";
import { fmtMoney, fmtNum, fmtPrice, fmtSignedMoney, REGIME_LABELS } from "./format";

interface ExecutionPositionsViewProps {
  user: User;
  environment: BrokerEnvironment;
  connected: boolean;
  automationMode: AutomationMode;
  positions: BrokerPosition[];
  currency: string;
  onUpdated: () => void;
}

export function ExecutionPositionsView({
  user,
  environment,
  connected,
  automationMode,
  positions,
  currency,
  onUpdated,
}: ExecutionPositionsViewProps) {
  const [assessments, setAssessments] = useState<Record<string, PositionHealthAssessment>>({});
  const [evaluating, setEvaluating] = useState(false);
  const [autoExecute, setAutoExecute] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error" | "warn"; text: string } | null>(
    null,
  );
  const [editing, setEditing] = useState<BrokerPosition | null>(null);
  const [editStop, setEditStop] = useState("");
  const [editLimit, setEditLimit] = useState("");
  const [editTrailing, setEditTrailing] = useState(false);
  const [closingTarget, setClosingTarget] = useState<{ pos: BrokerPosition; emergency: boolean } | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  const canAutoMutate = automationMode === "MANAGE" || automationMode === "FULL_AUTO";

  async function handleEvaluateCycle() {
    setEvaluating(true);
    setFeedback(null);
    try {
      const res = await evaluateApmeCycle(user, environment, autoExecute && canAutoMutate);
      const map: Record<string, PositionHealthAssessment> = {};
      for (const a of res.assessments) map[a.dealId] = a;
      setAssessments(map);
      setFeedback({
        kind: res.executedActions.length > 0 ? "warn" : "ok",
        text: `APME evaluated ${res.assessments.length} position(s). Executed ${res.executedActions.length} automated action(s).`,
      });
      if (res.executedActions.length > 0) onUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "APME cycle failed.",
      });
    } finally {
      setEvaluating(false);
    }
  }

  async function handleSaveModify() {
    if (!editing) return;
    setModalBusy(true);
    try {
      await modifyPositionStop(user, {
        environment,
        dealId: editing.dealId,
        epic: editing.epic,
        stopLevel: editStop ? Number(editStop) : null,
        profitLevel: editLimit ? Number(editLimit) : null,
        trailingStop: editTrailing,
      });
      setFeedback({
        kind: "ok",
        text: `Updated protection on ${editing.epic} (${editing.dealId}).`,
      });
      setEditing(null);
      onUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Modify stop failed.",
      });
    } finally {
      setModalBusy(false);
    }
  }

  async function handleConfirmClose() {
    if (!closingTarget) return;
    setModalBusy(true);
    try {
      await closeBrokerPosition(user, {
        environment,
        dealId: closingTarget.pos.dealId,
        epic: closingTarget.pos.epic,
        emergency: closingTarget.emergency,
      });
      setFeedback({
        kind: "ok",
        text: `Closed ${closingTarget.pos.epic} (${closingTarget.pos.dealId}).`,
      });
      setClosingTarget(null);
      onUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Close position failed.",
      });
    } finally {
      setModalBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Execution & Active Position Management
          </h1>
          <p className="mt-1 text-sm text-[var(--ab-muted)]">
            Real-time Capital.com positions paired with APME health diagnostics, net-of-cost
            break-even evaluation, trailing protection, and manual override controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--ab-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoExecute && canAutoMutate}
              disabled={!canAutoMutate}
              onChange={(e) => setAutoExecute(e.target.checked)}
              className="accent-[var(--ab-accent)]"
            />
            <span>Auto-apply ({canAutoMutate ? automationMode : "needs MANAGE/FULL_AUTO"})</span>
          </label>
          <button
            type="button"
            disabled={!connected || positions.length === 0 || evaluating}
            onClick={handleEvaluateCycle}
            className="h-9 px-4 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Activity className="w-3.5 h-3.5" />
            {evaluating ? "Evaluating…" : "Run APME Cycle"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border p-3.5 text-xs flex items-start gap-2.5 ${
            feedback.kind === "ok"
              ? "border-[var(--ab-positive)]/40 bg-[var(--ab-positive-soft)] text-[var(--ab-positive)]"
              : feedback.kind === "warn"
                ? "border-[var(--ab-warning)]/40 bg-[var(--ab-warning-soft)] text-[var(--ab-warning)]"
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

      <section className="ab-panel rounded-lg overflow-hidden">
        {!connected ? (
          <div className="p-10 text-center text-sm text-[var(--ab-muted)]">
            Connect Capital.com in Broker Control to monitor and manage open positions.
          </div>
        ) : positions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium">No open positions on {environment}</p>
            <p className="mt-1 text-xs text-[var(--ab-muted)]">
              Positions opened manually in Market Desk or directly on Capital.com will appear here
              after broker sync.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--ab-border)] bg-[var(--ab-shell)] text-[11px] font-mono uppercase tracking-wider text-[var(--ab-muted)]">
                  <th className="py-3 px-4 font-medium">Instrument</th>
                  <th className="py-3 px-3 font-medium">Side / Size</th>
                  <th className="py-3 px-3 font-medium text-right">Entry</th>
                  <th className="py-3 px-3 font-medium text-right">Current</th>
                  <th className="py-3 px-3 font-medium text-right">SL / TP</th>
                  <th className="py-3 px-3 font-medium text-right">Unrealized P&L</th>
                  <th className="py-3 px-3 font-medium">APME Assessment</th>
                  <th className="py-3 px-4 font-medium text-right">Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ab-border-soft)]">
                {positions.map((pos) => {
                  const a = assessments[pos.dealId];
                  const pnl = pos.unrealizedPnl ?? 0;
                  return (
                    <tr key={pos.dealId} className="hover:bg-[var(--ab-surface)]/40 align-top">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold">{pos.epic}</div>
                        <div className="text-[11px] text-[var(--ab-muted)]">{pos.instrumentName}</div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span
                          className={
                            pos.direction === "BUY"
                              ? "text-[var(--ab-positive)] font-semibold"
                              : "text-[var(--ab-negative)] font-semibold"
                          }
                        >
                          {pos.direction}
                        </span>{" "}
                        {pos.size}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">{fmtPrice(pos.level)}</td>
                      <td className="py-3 px-3 text-right font-mono">
                        {fmtPrice(pos.currentPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[11px]">
                        <div className="text-[var(--ab-negative)]">
                          SL: {fmtPrice(pos.stopLevel)}
                        </div>
                        <div className="text-[var(--ab-positive)]">
                          TP: {fmtPrice(pos.limitLevel)}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-semibold ${
                          pnl >= 0 ? "text-[var(--ab-positive)]" : "text-[var(--ab-negative)]"
                        }`}
                      >
                        {fmtSignedMoney(pos.unrealizedPnl, pos.currency || currency)}
                      </td>
                      <td className="py-3 px-3">
                        {a ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 font-mono text-[11px]">
                              <span className="font-semibold">{a.recommendedAction}</span>
                              <span className="text-[var(--ab-muted)]">
                                Score {a.score} · R {a.rMultiple !== null ? fmtNum(a.rMultiple, 2) : "—"}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--ab-muted)]">
                              {REGIME_LABELS[a.regime]} · Initial Risk{" "}
                              {a.initialRiskMoney !== null
                                ? fmtMoney(a.initialRiskMoney, pos.currency || currency)
                                : "—"}
                            </div>
                            {a.evidence.slice(0, 2).map((ev, i) => (
                              <div key={i} className="text-[11px] text-[var(--ab-text-secondary)]">
                                {ev}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--ab-muted)]">
                            Run APME cycle to assess
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(pos);
                              setEditStop(pos.stopLevel !== null ? String(pos.stopLevel) : "");
                              setEditLimit(pos.limitLevel !== null ? String(pos.limitLevel) : "");
                              setEditTrailing(pos.trailingStop);
                            }}
                            className="h-7 px-2.5 rounded border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Modify
                          </button>
                          <button
                            type="button"
                            onClick={() => setClosingTarget({ pos, emergency: false })}
                            className="h-7 px-2.5 rounded border border-[var(--ab-negative)]/40 text-[var(--ab-negative)] hover:bg-[var(--ab-negative-soft)] text-[11px] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* APME Dimension Breakdown Cards */}
      {Object.keys(assessments).length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.values(assessments).map((a) => (
            <div key={a.dealId} className="ab-panel rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--ab-border-soft)] pb-2">
                <span className="font-mono font-semibold text-xs">{a.epic}</span>
                <span className="font-mono text-[11px] text-[var(--ab-accent)]">
                  {a.recommendedAction}
                </span>
              </div>
              <div className="space-y-2 text-[11px] tabular-nums">
                {[
                  ["Trend Alignment", a.trendAlignment],
                  ["Momentum Quality", a.momentumQuality],
                  ["Structural Integrity", a.structuralIntegrity],
                  ["Liquidity Quality", a.liquidityQuality],
                  ["Risk Deterioration", a.riskDeterioration],
                ].map(([label, val]) => (
                  <div key={label as string}>
                    <div className="flex justify-between text-[var(--ab-muted)] mb-1">
                      <span>{label}</span>
                      <span className="font-mono text-[var(--ab-text)]">
                        {Math.round((val as number) * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--ab-surface)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          label === "Risk Deterioration"
                            ? "bg-[var(--ab-negative)]"
                            : "bg-[var(--ab-accent)]"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, (val as number) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modify Stop/TP Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4">
          <div className="ab-panel rounded-lg max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base">
                Modify {editing.epic} ({editing.direction} {editing.size})
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="text-[var(--ab-muted)]">Stop-Loss Level</span>
                <input
                  type="number"
                  step="any"
                  value={editStop}
                  onChange={(e) => setEditStop(e.target.value)}
                  className="ab-input mt-1 w-full h-9 px-3 rounded font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[var(--ab-muted)]">Take-Profit Level</span>
                <input
                  type="number"
                  step="any"
                  value={editLimit}
                  onChange={(e) => setEditLimit(e.target.value)}
                  className="ab-input mt-1 w-full h-9 px-3 rounded font-mono tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-[var(--ab-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editTrailing}
                  onChange={(e) => setEditTrailing(e.target.checked)}
                  className="accent-[var(--ab-accent)]"
                />
                <span>Enable broker trailing stop</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-3 rounded-md border border-[var(--ab-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={handleSaveModify}
                className="h-9 px-4 rounded-md bg-[var(--ab-accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {modalBusy ? "Applying…" : "Apply Modification"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Confirmation Modal */}
      {closingTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4">
          <div className="ab-panel rounded-lg max-w-md w-full p-5 space-y-4">
            <h3 className="font-display font-semibold text-base text-[var(--ab-negative)]">
              Confirm Position Close
            </h3>
            <p className="text-xs text-[var(--ab-muted)] leading-relaxed">
              Close <strong>{closingTarget.pos.epic}</strong> ({closingTarget.pos.direction}{" "}
              {closingTarget.pos.size}) at current Capital.com market price on{" "}
              <strong>{environment}</strong>? Current P&L:{" "}
              <span className="font-mono">
                {fmtSignedMoney(
                  closingTarget.pos.unrealizedPnl,
                  closingTarget.pos.currency || currency,
                )}
              </span>
              .
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClosingTarget(null)}
                className="h-9 px-3 rounded-md border border-[var(--ab-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={handleConfirmClose}
                className="h-9 px-4 rounded-md bg-[var(--ab-negative)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {modalBusy ? "Closing…" : "Close Position"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
