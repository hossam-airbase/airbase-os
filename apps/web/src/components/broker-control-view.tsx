"use client";

import { useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { AlertTriangle, CheckCircle2, LogOut, RefreshCw, ShieldAlert } from "lucide-react";
import type { BrokerAccountInfo, BrokerEnvironment } from "@airbase/domain/types.ts";
import {
  activateBrokerAccount,
  connectBroker,
  disconnectBroker,
  fetchBrokerAccounts,
} from "@/lib/api/client";
import { fmtMoney } from "./format";

interface BrokerControlViewProps {
  user: User;
  environment: BrokerEnvironment;
  onEnvironmentChange: (env: BrokerEnvironment) => void;
  connected: boolean;
  activeAccount: BrokerAccountInfo | null;
  onBrokerUpdated: () => void;
}

export function BrokerControlView({
  user,
  environment,
  onEnvironmentChange,
  connected,
  activeAccount,
  onBrokerUpdated,
}: BrokerControlViewProps) {
  const [apiKey, setApiKey] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [apiPassword, setApiPassword] = useState("");
  const [saveToVault, setSaveToVault] = useState(false);
  const [liveAck, setLiveAck] = useState(false);

  const [accounts, setAccounts] = useState<BrokerAccountInfo[]>([]);
  const [verifiedAccountId, setVerifiedAccountId] = useState<string | null>(
    activeAccount?.accountId ?? null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error" | "warn"; text: string } | null>(
    null,
  );

  async function handleConnect(e: FormEvent) {
    e.preventDefault();
    if (environment === "LIVE" && !liveAck) {
      setFeedback({
        kind: "warn",
        text: "Confirm the real-money Capital.com LIVE execution acknowledgement before connecting.",
      });
      return;
    }
    setBusy("connect");
    setFeedback(null);
    try {
      const res = await connectBroker(user, {
        environment,
        apiKey,
        identifier,
        apiPassword,
        saveToVault,
      });
      setAccounts(res.accounts);
      setVerifiedAccountId(res.verifiedAccountId);
      setApiPassword("");
      setFeedback({
        kind: res.vaultNotice ? "warn" : "ok",
        text: res.vaultNotice
          ? `Connected to Capital.com ${environment} (${res.accounts.length} accounts discovered). ${res.vaultNotice}`
          : `Connected to Capital.com ${environment} (${res.accounts.length} accounts discovered). Select and verify an active account below.`,
      });
      onBrokerUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to connect to Capital.com.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleRefreshAccounts() {
    setBusy("refresh");
    setFeedback(null);
    try {
      const res = await fetchBrokerAccounts(user, environment);
      setAccounts(res.accounts);
      setVerifiedAccountId(res.verifiedAccountId);
      if (!res.connected) {
        setFeedback({ kind: "warn", text: `No active ${environment} session on the server.` });
      } else {
        setFeedback({
          kind: "ok",
          text: `Discovered ${res.accounts.length} Capital.com ${environment} account(s).`,
        });
      }
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Account refresh failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleActivate(accountId: string, hedgingMode?: boolean) {
    setBusy(`activate-${accountId}`);
    setFeedback(null);
    try {
      const res = await activateBrokerAccount(user, { environment, accountId, hedgingMode });
      setVerifiedAccountId(res.account.accountId);
      setAccounts((prev) =>
        prev.map((a) => (a.accountId === res.account.accountId ? res.account : a)),
      );
      setFeedback({
        kind: "ok",
        text: `Verified active account ${res.account.accountName} (${res.account.accountId}) via Capital.com read-back.`,
      });
      onBrokerUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Account activation failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleDisconnect() {
    setBusy("disconnect");
    setFeedback(null);
    try {
      await disconnectBroker(user, environment);
      setAccounts([]);
      setVerifiedAccountId(null);
      setFeedback({ kind: "ok", text: `Disconnected Capital.com ${environment} session.` });
      onBrokerUpdated();
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Disconnect failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  const displayedAccounts =
    accounts.length > 0 ? accounts : activeAccount ? [activeAccount] : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Broker & Platform Control
          </h1>
          <p className="mt-1 text-sm text-[var(--ab-muted)]">
            Authenticate segregated Capital.com DEMO and LIVE sessions server-side and verify your
            active sub-account before execution.
          </p>
        </div>
        <div className="inline-flex rounded-md border border-[var(--ab-border)] bg-[var(--ab-shell)] p-0.5">
          {(["DEMO", "LIVE"] as BrokerEnvironment[]).map((env) => (
            <button
              key={env}
              type="button"
              onClick={() => {
                onEnvironmentChange(env);
                setAccounts([]);
                setFeedback(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-mono font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                environment === env
                  ? env === "LIVE"
                    ? "bg-[var(--ab-negative)] text-white"
                    : "bg-[var(--ab-warning)] text-black"
                  : "text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
              }`}
            >
              {env}
            </button>
          ))}
        </div>
      </div>

      {environment === "LIVE" && (
        <div className="rounded-lg border border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[var(--ab-negative)] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <div className="font-semibold text-[var(--ab-negative)]">
              LIVE Real-Money Environment Selected
            </div>
            <p className="mt-1 text-[var(--ab-text-secondary)]">
              Authenticating connects to <code>api-capital.backend-capital.com</code>. Even after
              connecting, order dispatch remains blocked until you explicitly enable{" "}
              <strong>Live Confirmation</strong> in Risk & Portfolio.
            </p>
          </div>
        </div>
      )}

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

      <div className="grid xl:grid-cols-[400px_minmax(0,1fr)] gap-5">
        {/* Connection Form */}
        <form onSubmit={handleConnect} className="ab-panel rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">
              Capital.com {environment} Credentials
            </h2>
            <span className="font-mono text-[11px] text-[var(--ab-muted)]">
              {connected ? "SESSION ACTIVE" : "DISCONNECTED"}
            </span>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-[var(--ab-text-secondary)]">
              API Key (X-CAP-API-KEY)
              <input
                type="password"
                required
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter Capital.com API key"
                className="ab-input mt-1.5 w-full h-9 px-3 rounded-md text-xs font-mono"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--ab-text-secondary)]">
              Identifier (Capital.com login email)
              <input
                type="text"
                required
                autoComplete="off"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com"
                className="ab-input mt-1.5 w-full h-9 px-3 rounded-md text-xs"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--ab-text-secondary)]">
              API Custom Password
              <input
                type="password"
                required
                autoComplete="off"
                value={apiPassword}
                onChange={(e) => setApiPassword(e.target.value)}
                placeholder="Custom password for this API key"
                className="ab-input mt-1.5 w-full h-9 px-3 rounded-md text-xs font-mono"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--ab-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={saveToVault}
              onChange={(e) => setSaveToVault(e.target.checked)}
              className="mt-0.5 accent-[var(--ab-accent)]"
            />
            <span>
              Persist encrypted in PostgreSQL vault (AES-256-GCM; requires{" "}
              <code className="font-mono text-[11px]">AIRBASE_VAULT_MASTER_KEY</code>).
            </span>
          </label>

          {environment === "LIVE" && (
            <label className="flex items-start gap-2.5 text-xs text-[var(--ab-negative)] cursor-pointer">
              <input
                type="checkbox"
                checked={liveAck}
                onChange={(e) => setLiveAck(e.target.checked)}
                className="mt-0.5 accent-[var(--ab-negative)]"
              />
              <span>
                I acknowledge this authenticates against my real-money Capital.com LIVE account.
              </span>
            </label>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy !== null}
              className="flex-1 h-9 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy === "connect" ? "Authenticating…" : `Connect ${environment}`}
            </button>
            {connected && (
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={busy !== null}
                className="h-9 px-3 rounded-md border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect
              </button>
            )}
          </div>

          <p className="text-[11px] text-[var(--ab-muted)] leading-relaxed pt-2 border-t border-[var(--ab-border-soft)]">
            Credentials are sent solely to the same-origin Next.js server route and held in memory
            for your session (30 min idle TTL). Nothing is written to browser storage.
          </p>
        </form>

        {/* Account Discovery & Read-Back Verification */}
        <div className="ab-panel rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--ab-border)]">
            <div>
              <h2 className="font-display font-semibold text-base">Discovered Sub-Accounts</h2>
              <p className="text-xs text-[var(--ab-muted)] mt-0.5">
                Activate an account to perform verified broker read-back and configure hedging vs.
                normal netting mode.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefreshAccounts}
              disabled={busy !== null}
              className="h-8 px-3 rounded-md border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy === "refresh" ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {displayedAccounts.length === 0 ? (
            <div className="flex-1 min-h-[200px] flex flex-col items-center justify-center text-center p-6">
              <p className="text-sm font-medium">No broker accounts loaded</p>
              <p className="mt-1 text-xs text-[var(--ab-muted)] max-w-sm">
                Submit your Capital.com {environment} API credentials to discover your live
                sub-accounts and balances.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--ab-border)] text-[11px] font-mono uppercase tracking-wider text-[var(--ab-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Account</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Equity</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Available</th>
                    <th className="py-2.5 pr-4 font-medium">Position Mode</th>
                    <th className="py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ab-border-soft)] tabular-nums">
                  {displayedAccounts.map((acc) => {
                    const isActive =
                      verifiedAccountId === acc.accountId ||
                      activeAccount?.accountId === acc.accountId;
                    return (
                      <tr key={acc.accountId} className="hover:bg-[var(--ab-surface)]/50">
                        <td className="py-3 pr-4">
                          <div className="font-medium">{acc.accountName}</div>
                          <div className="font-mono text-[11px] text-[var(--ab-muted)]">
                            {acc.accountId} · {acc.currency}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-[11px]">{acc.status}</td>
                        <td className="py-3 pr-4 text-right font-mono">
                          {fmtMoney(acc.equity, acc.currency)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono">
                          {fmtMoney(acc.available, acc.currency)}
                        </td>
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => handleActivate(acc.accountId, !acc.hedgingMode)}
                            className="px-2 py-1 rounded border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] font-mono text-[11px] cursor-pointer disabled:opacity-40 whitespace-nowrap"
                          >
                            {acc.hedgingMode === null
                              ? "Unknown"
                              : acc.hedgingMode
                                ? "Hedging"
                                : "Normal"}
                          </button>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => handleActivate(acc.accountId)}
                            className={`h-7 px-3 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                              isActive
                                ? "border border-[var(--ab-positive)]/50 text-[var(--ab-positive)] bg-[var(--ab-positive-soft)]"
                                : "bg-[var(--ab-accent)] text-white hover:brightness-110"
                            }`}
                          >
                            {isActive ? "Verified Active" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
