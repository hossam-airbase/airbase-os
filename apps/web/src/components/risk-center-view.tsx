"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, CheckCircle2, OctagonAlert, ShieldAlert, ShieldCheck } from "lucide-react";
import type {
  BrokerAccountInfo,
  BrokerEnvironment,
  BrokerPosition,
  RiskPolicyConfig,
} from "@airbase/domain/types.ts";
import { fetchRiskConfig, toggleKillSwitch, updateRiskPolicy } from "@/lib/api/client";
import { DEFAULT_RISK_POLICY } from "@airbase/risk/engine.ts";
import { fmtMoney, fmtPct } from "./format";

interface RiskCenterViewProps {
  user: User;
  environment: BrokerEnvironment;
  account: BrokerAccountInfo | null;
  positions: BrokerPosition[];
  onUpdated: () => void;
}

export function RiskCenterView({
  user,
  environment,
  account,
  positions,
  onUpdated,
}: RiskCenterViewProps) {
  const accountId = account?.accountId ?? "DEFAULT";
  const [policy, setPolicy] = useState<RiskPolicyConfig>(DEFAULT_RISK_POLICY);
  const [killSwitch, setKillSwitch] = useState<{ active: boolean; reason: string }>({
    active: false,
    reason: "",
  });
  const [killReason, setKillReason] = useState("Manual operator safety halt");
  const [flattenChecked, setFlattenChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error" | "warn"; text: string } | null>(
    null,
  );

  const loadRisk = useCallback(async () => {
    try {
      const res = await fetchRiskConfig(user, environment, accountId);
      setPolicy(res.policy);
      setKillSwitch(res.killSwitch);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to load risk policy.",
      });
    }
  }, [user, environment, accountId]);

  useEffect(() => {
    void loadRisk();
  }, [loadRisk]);

  async function handleSavePolicy(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await updateRiskPolicy(user, {
        accountId,
        environment,
        maxRiskPerTradePct: Number(policy.maxRiskPerTradePct),
        maxDailyLossPct: Number(policy.maxDailyLossPct),
        maxPortfolioDrawdownPct: Number(policy.maxPortfolioDrawdownPct),
        maxOpenPositions: Number(policy.maxOpenPositions),
        maxInstrumentExposurePct: Number(policy.maxInstrumentExposurePct),
        maxMarginUtilizationPct: Number(policy.maxMarginUtilizationPct),
        maxSpreadPoints: Number(policy.maxSpreadPoints),
        requireStopLoss: policy.requireStopLoss,
        leverageCapCurrencies: Number(policy.leverageCapCurrencies),
        leverageCapIndices: Number(policy.leverageCapIndices),
        leverageCapCommodities: Number(policy.leverageCapCommodities),
        leverageCapShares: Number(policy.leverageCapShares),
        leverageCapCrypto: Number(policy.leverageCapCrypto),
        leverageCapBonds: Number(policy.leverageCapBonds),
        leverageCapRates: Number(policy.leverageCapRates),
        liveConfirmed: policy.liveConfirmed,
      });
      setPolicy(res.policy);
      setFeedback({
        kind: "ok",
        text: `Risk policy persisted as version v${res.policy.version}.`,
      });
      onUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Policy update failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleKillToggle(nextActive: boolean) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await toggleKillSwitch(user, {
        accountId,
        environment,
        active: nextActive,
        reason: killReason.trim() || "Operator action",
        flattenOpenPositions: nextActive && flattenChecked,
      });
      setKillSwitch(res.killSwitch);
      setFeedback({
        kind: nextActive ? "warn" : "ok",
        text: nextActive
          ? `Kill switch ENGAGED.${
              res.closedDeals.length > 0
                ? ` Flattened ${res.closedDeals.length} position(s).`
                : " New order entries blocked."
            }`
          : "Kill switch RELEASED. Standard risk checks remain active.",
      });
      setFlattenChecked(false);
      onUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Kill switch update failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  const marginUtilPct =
    account && account.equity > 0 ? (account.deposit / account.equity) * 100 : null;
  const dailyLossPct =
    account && account.equity > 0 && account.profitLoss < 0
      ? (Math.abs(account.profitLoss) / account.equity) * 100
      : account
        ? 0
        : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Risk & Portfolio Governance
          </h1>
          <p className="mt-1 text-sm text-[var(--ab-muted)]">
            Versioned Layer A hard limits enforced server-side on every order intent. Cannot be
            overridden by strategies or AI advisory models.
          </p>
        </div>
        <div className="font-mono text-xs text-[var(--ab-muted)]">
          Policy v{policy.version} · {environment} · {accountId}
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

      {/* Live Utilization Strip */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="ab-panel rounded-lg p-4">
          <div className="text-xs text-[var(--ab-muted)]">Open Positions</div>
          <div className="mt-1 font-mono text-xl font-bold">
            {account ? `${positions.length} / ${policy.maxOpenPositions}` : "—"}
          </div>
        </div>
        <div className="ab-panel rounded-lg p-4">
          <div className="text-xs text-[var(--ab-muted)]">Margin Utilization</div>
          <div className="mt-1 font-mono text-xl font-bold">
            {marginUtilPct !== null ? fmtPct(marginUtilPct, 1) : "—"}
          </div>
          <div className="text-[11px] font-mono text-[var(--ab-muted)]">
            Ceiling {fmtPct(policy.maxMarginUtilizationPct, 1)}
          </div>
        </div>
        <div className="ab-panel rounded-lg p-4">
          <div className="text-xs text-[var(--ab-muted)]">Session P&L Loss %</div>
          <div className="mt-1 font-mono text-xl font-bold">
            {dailyLossPct !== null ? fmtPct(dailyLossPct, 2) : "—"}
          </div>
          <div className="text-[11px] font-mono text-[var(--ab-muted)]">
            Limit {fmtPct(policy.maxDailyLossPct, 1)}
          </div>
        </div>
        <div className="ab-panel rounded-lg p-4">
          <div className="text-xs text-[var(--ab-muted)]">Available Equity</div>
          <div className="mt-1 font-mono text-xl font-bold">
            {account ? fmtMoney(account.available, account.currency) : "—"}
          </div>
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <form onSubmit={handleSavePolicy} className="ab-panel rounded-lg p-5 space-y-5 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--ab-border)] pb-3">
            <h2 className="font-display font-semibold text-base">Hard Risk Ceilings</h2>
            <ShieldCheck className="w-4 h-4 text-[var(--ab-accent)]" />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              ["maxRiskPerTradePct", "Max Risk % / Trade", 0.05],
              ["maxDailyLossPct", "Max Daily Loss %", 0.1],
              ["maxPortfolioDrawdownPct", "Max Drawdown %", 0.5],
              ["maxOpenPositions", "Max Open Positions", 1],
              ["maxInstrumentExposurePct", "Max Instrument Exposure %", 1],
              ["maxMarginUtilizationPct", "Max Margin Utilization %", 1],
              ["maxSpreadPoints", "Max Spread Points", 0.0001],
            ].map(([key, label, step]) => (
              <label key={key as string} className="block">
                <span className="text-[var(--ab-muted)]">{label as string}</span>
                <input
                  type="number"
                  step={step as number}
                  value={String(policy[key as keyof RiskPolicyConfig])}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      [key as string]: Number(e.target.value),
                    }))
                  }
                  className="ab-input mt-1 w-full h-9 px-3 rounded font-mono tabular-nums"
                />
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--ab-border-soft)]">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ab-muted)] mb-3">
              Per-Asset-Class Leverage Caps
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ["leverageCapCurrencies", "FX"],
                ["leverageCapIndices", "Indices"],
                ["leverageCapCommodities", "Commodities"],
                ["leverageCapShares", "Shares"],
                ["leverageCapCrypto", "Crypto"],
                ["leverageCapBonds", "Bonds"],
                ["leverageCapRates", "Rates"],
              ].map(([key, label]) => (
                <label key={key} className="block">
                  <span className="text-[var(--ab-muted)]">{label} (1:X)</span>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    value={String(policy[key as keyof RiskPolicyConfig])}
                    onChange={(e) =>
                      setPolicy((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="ab-input mt-1 w-full h-8 px-2.5 rounded font-mono tabular-nums"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[var(--ab-border-soft)]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={policy.requireStopLoss}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, requireStopLoss: e.target.checked }))
                }
                className="accent-[var(--ab-accent)]"
              />
              <span>Require protective stop-loss on every order entry</span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer rounded-md border border-[var(--ab-negative)]/35 bg-[var(--ab-negative-soft)] p-3">
              <input
                type="checkbox"
                checked={policy.liveConfirmed}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, liveConfirmed: e.target.checked }))
                }
                className="mt-0.5 accent-[var(--ab-negative)]"
              />
              <span className="text-[var(--ab-text-secondary)]">
                <strong className="text-[var(--ab-negative)]">
                  Explicit Real-Money LIVE Confirmation:
                </strong>{" "}
                Authorize Capital.com LIVE order dispatch for this account when all deterministic
                risk checks pass.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving…" : `Save Risk Policy (next v${policy.version + 1})`}
          </button>
        </form>

        {/* Kill Switch Control */}
        <section className="ab-panel rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--ab-border)] pb-3">
            <h2 className="font-display font-semibold text-base">Kill Switch</h2>
            <OctagonAlert
              className={`w-5 h-5 ${
                killSwitch.active ? "text-[var(--ab-negative)]" : "text-[var(--ab-muted)]"
              }`}
            />
          </div>

          <div
            className={`rounded-md p-3 border font-mono text-[11px] ${
              killSwitch.active
                ? "border-[var(--ab-negative)]/50 bg-[var(--ab-negative-soft)] text-[var(--ab-negative)]"
                : "border-[var(--ab-positive)]/40 bg-[var(--ab-positive-soft)] text-[var(--ab-positive)]"
            }`}
          >
            {killSwitch.active
              ? `ENGAGED — ${killSwitch.reason || "New entries halted"}`
              : "ARMED & CLEAR — Entries governed by policy"}
          </div>

          <label className="block">
            <span className="text-[var(--ab-muted)]">Audit Reason</span>
            <input
              type="text"
              value={killReason}
              onChange={(e) => setKillReason(e.target.value)}
              className="ab-input mt-1 w-full h-9 px-3 rounded"
            />
          </label>

          {!killSwitch.active ? (
            <>
              <label className="flex items-start gap-2 text-[var(--ab-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={flattenChecked}
                  onChange={(e) => setFlattenChecked(e.target.checked)}
                  className="mt-0.5 accent-[var(--ab-negative)]"
                />
                <span>
                  Also issue emergency close on all open positions ({positions.length} open).
                  Separate from halting new entries.
                </span>
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleKillToggle(true)}
                className="w-full h-10 rounded-md bg-[var(--ab-negative)] hover:brightness-110 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {flattenChecked ? "Engage Halt & Flatten Positions" : "Halt New Entries"}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleKillToggle(false)}
              className="w-full h-10 rounded-md border border-[var(--ab-positive)]/50 text-[var(--ab-positive)] hover:bg-[var(--ab-positive-soft)] font-semibold cursor-pointer disabled:opacity-50"
            >
              Release Kill Switch
            </button>
          )}

          <div className="pt-3 border-t border-[var(--ab-border-soft)] flex gap-2 text-[11px] text-[var(--ab-muted)] leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Kill switch state is persisted in PostgreSQL and fails closed: if the database cannot
              be queried, new orders are blocked automatically.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
