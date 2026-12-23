"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { ArrowRight, RefreshCw } from "lucide-react";
import type { AutomationMode, BrokerEnvironment } from "@airbase/domain/types.ts";
import {
  fetchAuditBundle,
  type AuditBundlePayload,
  type BrokerStatePayload,
} from "@/lib/api/client";
import { fmtMoney, fmtSignedMoney, fmtTime } from "./format";

export type WorkspaceTab =
  | "command"
  | "markets"
  | "intelligence"
  | "strategies"
  | "execution"
  | "risk"
  | "broker";

interface CommandDeskViewProps {
  environment: BrokerEnvironment;
  automationMode: AutomationMode;
  brokerState: BrokerStatePayload | null;
  onNavigate: (tab: WorkspaceTab) => void;
}

export function CommandDeskView({
  environment,
  automationMode,
  brokerState,
  onNavigate,
}: CommandDeskViewProps) {
  const acc = brokerState?.account ?? null;
  const connected = Boolean(brokerState?.connected && acc);
  const currency = acc?.currency ?? "USD";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Command Desk</h1>
          <p className="mt-1 text-sm text-[var(--ab-muted)]">
            Live account integrity, reconciliation posture, and active exposure across your{" "}
            {environment} Capital.com environment.
          </p>
        </div>
        <span className="font-mono text-xs text-[var(--ab-muted)]">
          MODE: <strong className="text-[var(--ab-text)]">{automationMode}</strong>
          {brokerState?.capturedAt ? ` · Synced ${fmtTime(brokerState.capturedAt)}` : ""}
        </span>
      </div>

      {/* Zero-fake-KPI strip */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="ab-panel rounded-lg p-5">
          <div className="text-xs text-[var(--ab-muted)]">Account Equity</div>
          <div className="mt-2 font-mono text-2xl font-bold tracking-tight">
            {connected ? fmtMoney(acc?.equity, currency) : "—"}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[var(--ab-muted)]">
            {connected ? `${acc?.accountName} (${acc?.currency})` : "Connect Capital.com"}
          </div>
        </div>

        <div className="ab-panel rounded-lg p-5">
          <div className="text-xs text-[var(--ab-muted)]">Unrealized P&L</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tracking-tight ${
              !connected
                ? ""
                : (acc?.profitLoss ?? 0) >= 0
                  ? "text-[var(--ab-positive)]"
                  : "text-[var(--ab-negative)]"
            }`}
          >
            {connected ? fmtSignedMoney(acc?.profitLoss, currency) : "—"}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[var(--ab-muted)]">
            {connected
              ? `Balance ${fmtMoney(acc?.balance, currency)}`
              : "No broker feed active"}
          </div>
        </div>

        <div className="ab-panel rounded-lg p-5">
          <div className="text-xs text-[var(--ab-muted)]">Open Positions</div>
          <div className="mt-2 font-mono text-2xl font-bold tracking-tight">
            {connected ? brokerState?.positions.length ?? 0 : "—"}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[var(--ab-muted)]">
            {connected
              ? `${brokerState?.workingOrders.length ?? 0} working order(s)`
              : "Broker sync pending"}
          </div>
        </div>

        <div className="ab-panel rounded-lg p-5">
          <div className="text-xs text-[var(--ab-muted)]">Reconciliation</div>
          <div className="mt-2 font-mono text-2xl font-bold tracking-tight">
            {brokerState?.reconciliation?.status ?? "—"}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[var(--ab-muted)]">
            {brokerState?.reconciliation
              ? `${brokerState.reconciliation.discrepanciesCount} discrepancy(ies)`
              : "Awaiting first sync"}
          </div>
        </div>
      </div>

      {/* Onboarding / Operational Prompt */}
      {!connected ? (
        <section className="ab-panel rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="font-display font-semibold text-base">
              Connect Capital.com to activate live telemetry
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ab-muted)] leading-relaxed">
              Airbase OS v2.0 displays zero synthetic balances, quotes, or demo trades. Authenticate
              your DEMO or LIVE Capital.com account to populate real market feeds, run backtests,
              and enable risk-gated execution.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("broker")}
            className="h-10 px-5 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Broker Control
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <section className="ab-panel rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-sm">Active Positions Snapshot</h2>
              <button
                type="button"
                onClick={() => onNavigate("execution")}
                className="text-xs text-[var(--ab-accent)] hover:underline cursor-pointer"
              >
                Manage APME
              </button>
            </div>
            {brokerState && brokerState.positions.length > 0 ? (
              <div className="divide-y divide-[var(--ab-border-soft)] text-xs font-mono tabular-nums">
                {brokerState.positions.slice(0, 6).map((p) => (
                  <div key={p.dealId} className="py-2.5 flex items-center justify-between">
                    <span>
                      <strong>{p.epic}</strong>{" "}
                      <span
                        className={
                          p.direction === "BUY"
                            ? "text-[var(--ab-positive)]"
                            : "text-[var(--ab-negative)]"
                        }
                      >
                        {p.direction}
                      </span>{" "}
                      {p.size}
                    </span>
                    <span
                      className={
                        (p.unrealizedPnl ?? 0) >= 0
                          ? "text-[var(--ab-positive)]"
                          : "text-[var(--ab-negative)]"
                      }
                    >
                      {fmtSignedMoney(p.unrealizedPnl, p.currency || currency)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--ab-muted)] py-6 text-center">
                Flat — zero open positions on {environment}.
              </p>
            )}
          </section>

          <section className="ab-panel rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-sm">Safety & Control Posture</h2>
              <button
                type="button"
                onClick={() => onNavigate("risk")}
                className="text-xs text-[var(--ab-accent)] hover:underline cursor-pointer"
              >
                Open Risk Center
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="ab-surface rounded p-3">
                <dt className="text-[var(--ab-muted)]">Kill Switch</dt>
                <dd
                  className={`mt-1 font-mono font-semibold ${
                    brokerState?.killSwitch?.active
                      ? "text-[var(--ab-negative)]"
                      : "text-[var(--ab-positive)]"
                  }`}
                >
                  {brokerState?.killSwitch?.active ? "ENGAGED" : "CLEAR"}
                </dd>
              </div>
              <div className="ab-surface rounded p-3">
                <dt className="text-[var(--ab-muted)]">Position Mode</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {acc?.hedgingMode === null
                    ? "—"
                    : acc?.hedgingMode
                      ? "HEDGING"
                      : "NORMAL"}
                </dd>
              </div>
              <div className="ab-surface rounded p-3">
                <dt className="text-[var(--ab-muted)]">Available Margin</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {fmtMoney(acc?.available, currency)}
                </dd>
              </div>
              <div className="ab-surface rounded p-3">
                <dt className="text-[var(--ab-muted)]">LIVE Dispatch Gate</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {brokerState?.riskPolicy?.liveConfirmed ? "CONFIRMED" : "LOCKED"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}

export function AuditLogPanel({ user }: { user: User }) {
  const [bundle, setBundle] = useState<AuditBundlePayload | null>(null);
  const [tab, setTab] = useState<"audits" | "orders" | "apme" | "recon" | "safety">("audits");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAuditBundle(user);
      setBundle(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="ab-panel rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display font-semibold text-base">Immutable Audit & Activity Ledger</h2>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--ab-border)] bg-[var(--ab-canvas)] p-0.5 text-[11px] font-mono">
            {(
              [
                ["audits", "Events"],
                ["orders", "OMS Lifecycle"],
                ["apme", "APME"],
                ["recon", "Reconciliation"],
                ["safety", "Safety"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap ${
                  tab === k
                    ? "bg-[var(--ab-accent)] text-white"
                    : "text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="h-7 w-7 rounded border border-[var(--ab-border)] inline-flex items-center justify-center text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
        {tab === "audits" && (
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--ab-shell)] text-[var(--ab-muted)] border-b border-[var(--ab-border)]">
              <tr>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Env</th>
                <th className="py-2 pr-3 font-medium">Event</th>
                <th className="py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)]">
              {bundle?.audits.map((e) => (
                <tr key={e.eventId}>
                  <td className="py-2 pr-3 text-[var(--ab-muted)] whitespace-nowrap">{fmtTime(e.recordedAt)}</td>
                  <td className="py-2 pr-3">{e.environment}</td>
                  <td className="py-2 pr-3">{e.eventType}</td>
                  <td className="py-2 text-[var(--ab-muted)]">{e.source}</td>
                </tr>
              ))}
              {(!bundle || bundle.audits.length === 0) && (
                <tr><td colSpan={4} className="py-6 text-center text-[var(--ab-muted)]">No audit events recorded.</td></tr>
              )}
            </tbody>
          </table>
        )}

        {tab === "orders" && (
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--ab-shell)] text-[var(--ab-muted)] border-b border-[var(--ab-border)]">
              <tr>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Transition</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)]">
              {bundle?.orderEvents.map((e) => (
                <tr key={e.eventId}>
                  <td className="py-2 pr-3 text-[var(--ab-muted)] whitespace-nowrap">{fmtTime(e.recordedAt)}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{e.fromState ?? "∅"} → {e.toState}</td>
                  <td className="py-2">{e.reason}</td>
                </tr>
              ))}
              {(!bundle || bundle.orderEvents.length === 0) && (
                <tr><td colSpan={3} className="py-6 text-center text-[var(--ab-muted)]">No order lifecycle events yet.</td></tr>
              )}
            </tbody>
          </table>
        )}

        {tab === "apme" && (
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--ab-shell)] text-[var(--ab-muted)] border-b border-[var(--ab-border)]">
              <tr>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Epic</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">Score</th>
                <th className="py-2 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)]">
              {bundle?.apmeActions.map((a) => (
                <tr key={a.actionId}>
                  <td className="py-2 pr-3 text-[var(--ab-muted)] whitespace-nowrap">{fmtTime(a.createdAt)}</td>
                  <td className="py-2 pr-3">{a.instrument}</td>
                  <td className="py-2 pr-3">{a.recommendedAction}{a.executed ? " (EXEC)" : ""}</td>
                  <td className="py-2 pr-3">{a.healthScore ?? "—"}</td>
                  <td className="py-2">{a.outcomeNote ?? "—"}</td>
                </tr>
              ))}
              {(!bundle || bundle.apmeActions.length === 0) && (
                <tr><td colSpan={5} className="py-6 text-center text-[var(--ab-muted)]">No APME evaluations yet.</td></tr>
              )}
            </tbody>
          </table>
        )}

        {tab === "recon" && (
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--ab-shell)] text-[var(--ab-muted)] border-b border-[var(--ab-border)]">
              <tr>
                <th className="py-2 pr-3 font-medium">Ran At</th>
                <th className="py-2 pr-3 font-medium">Env</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium">Broker / Internal / Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)]">
              {bundle?.reconciliations.map((r) => (
                <tr key={r.runId}>
                  <td className="py-2 pr-3 text-[var(--ab-muted)] whitespace-nowrap">{fmtTime(r.ranAt)}</td>
                  <td className="py-2 pr-3">{r.environment}</td>
                  <td className="py-2 pr-3">{r.status}</td>
                  <td className="py-2">{r.brokerPositionsCount} / {r.internalPositionsCount} / {r.discrepanciesCount}</td>
                </tr>
              ))}
              {(!bundle || bundle.reconciliations.length === 0) && (
                <tr><td colSpan={4} className="py-6 text-center text-[var(--ab-muted)]">No reconciliation runs yet.</td></tr>
              )}
            </tbody>
          </table>
        )}

        {tab === "safety" && (
          <table className="w-full text-left text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-[var(--ab-shell)] text-[var(--ab-muted)] border-b border-[var(--ab-border)]">
              <tr>
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">Event</th>
                <th className="py-2 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ab-border-soft)]">
              {bundle?.safetyEvents.map((s) => (
                <tr key={s.eventId}>
                  <td className="py-2 pr-3 text-[var(--ab-muted)] whitespace-nowrap">{fmtTime(s.recordedAt)}</td>
                  <td className="py-2 pr-3">{s.eventType}</td>
                  <td className="py-2">{s.reason}</td>
                </tr>
              ))}
              {(!bundle || bundle.safetyEvents.length === 0) && (
                <tr><td colSpan={3} className="py-6 text-center text-[var(--ab-muted)]">No risk safety events recorded.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
