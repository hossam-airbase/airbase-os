"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Activity,
  BrainCircuit,
  CandlestickChart,
  ChevronDown,
  ChevronUp,
  Cpu,
  LayoutDashboard,
  LogOut,
  Moon,
  OctagonAlert,
  RefreshCw,
  Server,
  ShieldCheck,
  Sun,
} from "lucide-react";
import type { AutomationMode, BrokerEnvironment } from "@airbase/domain/types.ts";
import {
  fetchBrokerState,
  fetchSettings,
  runAutomationTick,
  toggleKillSwitch,
  updateSettings,
  type BrokerStatePayload,
} from "@/lib/api/client";
import {
  AuditLogPanel,
  CommandDeskView,
  type WorkspaceTab,
} from "./audit-command-views";
import { AiCenterView } from "./ai-center-view";
import { BrokerControlView } from "./broker-control-view";
import { ExecutionPositionsView } from "./execution-positions-view";
import { MarketDeskView } from "./market-desk-view";
import { RiskCenterView } from "./risk-center-view";
import { StrategyBacktestView } from "./strategy-backtest-view";
import { fmtMoney, fmtPrice, fmtSignedMoney, fmtTime } from "./format";

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "command", label: "Command Desk", icon: LayoutDashboard },
  { id: "markets", label: "Market Desk", icon: CandlestickChart },
  { id: "intelligence", label: "Intelligence", icon: BrainCircuit },
  { id: "strategies", label: "Strategies", icon: Cpu },
  { id: "execution", label: "Execution", icon: Activity },
  { id: "risk", label: "Risk & Portfolio", icon: ShieldCheck },
  { id: "broker", label: "Broker Control", icon: Server },
];

const AUTOMATION_MODES: AutomationMode[] = ["OFF", "MONITOR", "MANAGE", "FULL_AUTO"];

export function WorkstationShell({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("command");
  const [environment, setEnvironment] = useState<BrokerEnvironment>("DEMO");
  const [automationMode, setAutomationMode] = useState<AutomationMode>("OFF");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [watchlistEpics, setWatchlistEpics] = useState<string[]>([]);
  const [selectedEpic, setSelectedEpic] = useState<string | null>(null);

  const [brokerState, setBrokerState] = useState<BrokerStatePayload | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Bottom terminal drawer
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [terminalTab, setTerminalTab] = useState<
    "positions" | "orders" | "activity" | "transactions" | "account"
  >("positions");

  // Emergency stop modal
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopFlatten, setStopFlatten] = useState(false);
  const [stopBusy, setStopBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const applyTheme = useCallback((next: "dark" | "light") => {
    setTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  }, []);

  // Load persisted operator settings on mount
  useEffect(() => {
    let active = true;
    void fetchSettings(user)
      .then((res) => {
        if (!active) return;
        setEnvironment(res.settings.activeEnvironment);
        setAutomationMode(res.settings.automationMode);
        applyTheme(res.settings.theme);
        setWatchlistEpics(res.settings.watchlistEpics ?? []);
        if (res.settings.defaultEpic) setSelectedEpic(res.settings.defaultEpic);
      })
      .catch(() => {
        // Non-fatal: defaults remain active if first DB sync is still warming up.
      });
    return () => {
      active = false;
    };
  }, [user, applyTheme]);

  const syncInFlightRef = useRef(false);
  const tickInFlightRef = useRef(false);

  const refreshBrokerState = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncing(true);
    try {
      const next = await fetchBrokerState(user, environment);
      setBrokerState(next);
      setBannerError(null);
    } catch (err) {
      // Preserve last known state on transient blips instead of blanking the desk
      setBannerError(err instanceof Error ? err.message : "Failed to sync broker state.");
    } finally {
      syncInFlightRef.current = false;
      setSyncing(false);
    }
  }, [user, environment]);

  useEffect(() => {
    void refreshBrokerState();
  }, [refreshBrokerState]);

  // Poll live broker state every 20s only when actively connected and tab is visible
  useEffect(() => {
    if (!brokerState?.connected) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshBrokerState();
      }
    }, 20_000);
    return () => window.clearInterval(id);
  }, [brokerState?.connected, refreshBrokerState]);

  // Run autonomous APME / FULL_AUTO strategy tick every 60s when enabled and connected
  useEffect(() => {
    if (!brokerState?.connected) return;
    if (automationMode !== "MANAGE" && automationMode !== "FULL_AUTO") return;
    const runTick = async () => {
      if (tickInFlightRef.current || document.visibilityState !== "visible") return;
      tickInFlightRef.current = true;
      try {
        const res = await runAutomationTick(user, environment);
        if (res.ordersSubmitted > 0 || res.apmeActionsExecuted > 0) {
          void refreshBrokerState();
        }
      } catch {
        // Non-fatal: next cycle retries safely
      } finally {
        tickInFlightRef.current = false;
      }
    };
    const id = window.setInterval(() => void runTick(), 60_000);
    return () => window.clearInterval(id);
  }, [brokerState?.connected, automationMode, user, environment, refreshBrokerState]);

  async function handleModeChange(mode: AutomationMode) {
    setAutomationMode(mode);
    try {
      await updateSettings(user, { automationMode: mode });
    } catch {
      // Revert only if needed; surface softly
    }
  }

  async function handleEnvironmentChange(env: BrokerEnvironment) {
    setEnvironment(env);
    setBrokerState(null);
    try {
      await updateSettings(user, { activeEnvironment: env });
    } catch {
      // ignore
    }
  }

  async function handleToggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      await updateSettings(user, { theme: next });
    } catch {
      // ignore
    }
  }

  async function handleToggleWatchlist(epic: string) {
    const next = watchlistEpics.includes(epic)
      ? watchlistEpics.filter((e) => e !== epic)
      : [...watchlistEpics, epic];
    setWatchlistEpics(next);
    try {
      await updateSettings(user, { watchlistEpics: next });
    } catch {
      // ignore
    }
  }

  async function handleSelectEpic(epic: string) {
    setSelectedEpic(epic);
    try {
      await updateSettings(user, { defaultEpic: epic });
    } catch {
      // ignore
    }
  }

  async function handleEmergencyStop() {
    setStopBusy(true);
    try {
      const accountId = brokerState?.account?.accountId ?? "DEFAULT";
      await toggleKillSwitch(user, {
        accountId,
        environment,
        active: true,
        reason: "Emergency stop triggered from global workstation header",
        flattenOpenPositions: stopFlatten,
      });
      setAutomationMode("OFF");
      await updateSettings(user, { automationMode: "OFF" }).catch(() => {});
      setStopModalOpen(false);
      setStopFlatten(false);
      await refreshBrokerState();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Emergency stop failed.");
    } finally {
      setStopBusy(false);
    }
  }

  const connected = Boolean(brokerState?.connected && brokerState?.account);
  const currency = brokerState?.account?.currency ?? "USD";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ab-canvas)] text-[var(--ab-text)]">
      {/* Global Workstation Header */}
      <header className="sticky top-0 z-30 h-14 px-4 border-b border-[var(--ab-border)] bg-[var(--ab-shell)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-7 h-7 rounded-md border border-[var(--ab-accent)]/40 bg-[var(--ab-accent-soft)] flex items-center justify-center font-display font-bold text-sm text-[var(--ab-accent)]">
              A
            </div>
            <span className="font-display font-bold text-sm tracking-[0.08em] whitespace-nowrap">
              AIRBASE <span className="text-[var(--ab-accent)]">OS</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("broker")}
            className={`h-6 px-2 rounded font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
              environment === "LIVE"
                ? "border-[var(--ab-negative)]/50 text-[var(--ab-negative)] bg-[var(--ab-negative-soft)]"
                : "border-[var(--ab-warning)]/50 text-[var(--ab-warning)] bg-[var(--ab-warning-soft)]"
            }`}
          >
            {environment}
          </button>

          <div className="hidden lg:flex items-center gap-3 font-mono text-xs tabular-nums text-[var(--ab-muted)] whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connected ? "bg-[var(--ab-positive)]" : "bg-[var(--ab-muted)]"
                }`}
              />
              {connected ? "Capital.com Live" : "Disconnected"}
            </span>
            {connected && brokerState?.account && (
              <>
                <span className="text-[var(--ab-border)]">|</span>
                <span>
                  Equity{" "}
                  <strong className="text-[var(--ab-text)]">
                    {fmtMoney(brokerState.account.equity, currency)}
                  </strong>
                </span>
                <span>
                  P&L{" "}
                  <strong
                    className={
                      brokerState.account.profitLoss >= 0
                        ? "text-[var(--ab-positive)]"
                        : "text-[var(--ab-negative)]"
                    }
                  >
                    {fmtSignedMoney(brokerState.account.profitLoss, currency)}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Automation Mode Segmented Switch */}
          <div
            className="hidden md:inline-flex rounded-md border border-[var(--ab-border)] bg-[var(--ab-canvas)] p-0.5"
            role="group"
            aria-label="Automation Mode"
          >
            {AUTOMATION_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleModeChange(m)}
                className={`px-2 py-1 text-[10px] font-mono font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  automationMode === m
                    ? m === "FULL_AUTO"
                      ? "bg-[var(--ab-negative)] text-white"
                      : m === "MANAGE"
                        ? "bg-[var(--ab-warning)] text-black"
                        : m === "MONITOR"
                          ? "bg-[var(--ab-accent)] text-white"
                          : "bg-[var(--ab-surface)] text-[var(--ab-text)]"
                    : "text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                }`}
              >
                {m === "FULL_AUTO" ? "AUTO" : m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void refreshBrokerState()}
            aria-label="Sync broker state"
            className="h-8 w-8 rounded-md border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] inline-flex items-center justify-center text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => void handleToggleTheme()}
            aria-label="Toggle color theme"
            className="h-8 w-8 rounded-md border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] inline-flex items-center justify-center text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer shrink-0"
          >
            {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setStopModalOpen(true)}
            className="h-8 px-2.5 rounded-md border border-[var(--ab-negative)]/60 bg-[var(--ab-negative-soft)] text-[var(--ab-negative)] hover:bg-[var(--ab-negative)] hover:text-white transition-colors text-[11px] font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Emergency Stop</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            aria-label="Sign out"
            className="h-8 w-8 rounded-md border border-[var(--ab-border)] hover:bg-[var(--ab-surface)] inline-flex items-center justify-center text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Body Grid: Left Nav Rail + Main Canvas */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex w-52 shrink-0 flex-col border-r border-[var(--ab-border)] bg-[var(--ab-shell)] p-2.5">
          <nav className="space-y-0.5 flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full h-9 px-3 rounded-md flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[var(--ab-accent-soft)] text-[var(--ab-accent)]"
                      : "text-[var(--ab-muted)] hover:bg-[var(--ab-surface)] hover:text-[var(--ab-text)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 mt-3 border-t border-[var(--ab-border-soft)] px-2 space-y-1 text-[11px] font-mono text-[var(--ab-muted)]">
            <div className="truncate text-[var(--ab-text-secondary)]">
              {user.email ?? user.uid.slice(0, 10)}
            </div>
            <div>Airbase OS v2.0.0</div>
          </div>
        </aside>

        {/* Mobile Horizontal Nav */}
        <nav className="flex md:hidden overflow-x-auto gap-1 px-3 py-2 border-b border-[var(--ab-border)] bg-[var(--ab-shell)]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-8 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[var(--ab-accent-soft)] text-[var(--ab-accent)]"
                    : "text-[var(--ab-muted)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Main Workspace Canvas + Bottom Terminal */}
        <div className="flex-1 flex flex-col min-w-0">
          {bannerError && (
            <div className="mx-5 mt-4 rounded-md border border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] px-3.5 py-2.5 text-xs text-[var(--ab-negative)]">
              {bannerError}
            </div>
          )}

          {brokerState?.killSwitch?.active && (
            <div className="mx-5 mt-4 rounded-md border border-[var(--ab-negative)]/60 bg-[var(--ab-negative-soft)] px-3.5 py-2.5 text-xs text-[var(--ab-negative)] font-mono flex items-center justify-between gap-3">
              <span>
                KILL SWITCH ENGAGED: {brokerState.killSwitch.reason || "New entries are halted."}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("risk")}
                className="underline cursor-pointer whitespace-nowrap"
              >
                Manage in Risk Center
              </button>
            </div>
          )}

          <main className="flex-1 p-5 max-w-[1600px] w-full mx-auto space-y-6">
            {activeTab === "command" && (
              <>
                <CommandDeskView
                  environment={environment}
                  automationMode={automationMode}
                  brokerState={brokerState}
                  onNavigate={setActiveTab}
                />
                <AuditLogPanel user={user} />
              </>
            )}

            {activeTab === "markets" && (
              <MarketDeskView
                user={user}
                environment={environment}
                connected={connected}
                account={brokerState?.account ?? null}
                positions={brokerState?.positions ?? []}
                workingOrders={brokerState?.workingOrders ?? []}
                riskPolicy={brokerState?.riskPolicy ?? null}
                watchlistEpics={watchlistEpics}
                onToggleWatchlist={handleToggleWatchlist}
                selectedEpic={selectedEpic}
                onSelectEpic={handleSelectEpic}
                onOrderExecuted={() => void refreshBrokerState()}
                theme={theme}
              />
            )}

            {activeTab === "intelligence" && (
              <AiCenterView
                user={user}
                environment={environment}
                positions={brokerState?.positions ?? []}
                defaultEpic={selectedEpic}
              />
            )}

            {activeTab === "strategies" && (
              <StrategyBacktestView
                user={user}
                environment={environment}
                connected={connected}
                account={brokerState?.account ?? null}
                defaultEpic={selectedEpic}
                theme={theme}
              />
            )}

            {activeTab === "execution" && (
              <ExecutionPositionsView
                user={user}
                environment={environment}
                connected={connected}
                automationMode={automationMode}
                positions={brokerState?.positions ?? []}
                currency={currency}
                onUpdated={() => void refreshBrokerState()}
              />
            )}

            {activeTab === "risk" && (
              <RiskCenterView
                user={user}
                environment={environment}
                account={brokerState?.account ?? null}
                positions={brokerState?.positions ?? []}
                onUpdated={() => void refreshBrokerState()}
              />
            )}

            {activeTab === "broker" && (
              <BrokerControlView
                user={user}
                environment={environment}
                onEnvironmentChange={handleEnvironmentChange}
                connected={connected}
                activeAccount={brokerState?.account ?? null}
                onBrokerUpdated={() => void refreshBrokerState()}
              />
            )}
          </main>

          {/* Collapsible Bottom Trading Terminal */}
          <footer className="border-t border-[var(--ab-border)] bg-[var(--ab-shell)]">
            <div className="px-4 h-9 flex items-center justify-between gap-3 border-b border-[var(--ab-border-soft)]">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    ["positions", `Positions (${brokerState?.positions.length ?? 0})`],
                    ["orders", `Orders (${brokerState?.workingOrders.length ?? 0})`],
                    ["activity", `Activity (${brokerState?.activity.length ?? 0})`],
                    ["transactions", `Transactions (${brokerState?.transactions.length ?? 0})`],
                    ["account", "Account"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTerminalTab(key);
                      setTerminalOpen(true);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded cursor-pointer whitespace-nowrap shrink-0 ${
                      terminalTab === key && terminalOpen
                        ? "bg-[var(--ab-surface)] text-[var(--ab-text)] font-semibold"
                        : "text-[var(--ab-muted)] hover:text-[var(--ab-text)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTerminalOpen((v) => !v)}
                aria-label="Toggle trading terminal"
                className="text-[var(--ab-muted)] hover:text-[var(--ab-text)] cursor-pointer shrink-0"
              >
                {terminalOpen ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </div>

            {terminalOpen && (
              <div className="max-h-44 overflow-auto px-4 py-2 text-[11px] font-mono tabular-nums">
                {!connected ? (
                  <div className="py-5 text-center text-[var(--ab-muted)]">
                    Connect Capital.com to view authoritative positions, working orders, activity,
                    and ledger transactions.
                  </div>
                ) : terminalTab === "positions" ? (
                  brokerState && brokerState.positions.length > 0 ? (
                    <table className="w-full text-left">
                      <thead className="text-[var(--ab-muted)] border-b border-[var(--ab-border-soft)]">
                        <tr>
                          <th className="py-1.5 pr-3">Epic</th>
                          <th className="py-1.5 pr-3">Side</th>
                          <th className="py-1.5 pr-3 text-right">Size</th>
                          <th className="py-1.5 pr-3 text-right">Entry</th>
                          <th className="py-1.5 pr-3 text-right">SL / TP</th>
                          <th className="py-1.5 text-right">P&L</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ab-border-soft)]">
                        {brokerState.positions.map((p) => (
                          <tr key={p.dealId}>
                            <td className="py-1.5 pr-3 font-semibold">{p.epic}</td>
                            <td
                              className={`py-1.5 pr-3 ${
                                p.direction === "BUY"
                                  ? "text-[var(--ab-positive)]"
                                  : "text-[var(--ab-negative)]"
                              }`}
                            >
                              {p.direction}
                            </td>
                            <td className="py-1.5 pr-3 text-right">{p.size}</td>
                            <td className="py-1.5 pr-3 text-right">{fmtPrice(p.level)}</td>
                            <td className="py-1.5 pr-3 text-right">
                              {fmtPrice(p.stopLevel)} / {fmtPrice(p.limitLevel)}
                            </td>
                            <td
                              className={`py-1.5 text-right ${
                                (p.unrealizedPnl ?? 0) >= 0
                                  ? "text-[var(--ab-positive)]"
                                  : "text-[var(--ab-negative)]"
                              }`}
                            >
                              {fmtSignedMoney(p.unrealizedPnl, p.currency || currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="py-5 text-center text-[var(--ab-muted)]">No open positions.</div>
                  )
                ) : terminalTab === "orders" ? (
                  brokerState && brokerState.workingOrders.length > 0 ? (
                    <table className="w-full text-left">
                      <thead className="text-[var(--ab-muted)] border-b border-[var(--ab-border-soft)]">
                        <tr>
                          <th className="py-1.5 pr-3">Epic</th>
                          <th className="py-1.5 pr-3">Type</th>
                          <th className="py-1.5 pr-3 text-right">Size</th>
                          <th className="py-1.5 text-right">Trigger</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ab-border-soft)]">
                        {brokerState.workingOrders.map((o) => (
                          <tr key={o.dealId}>
                            <td className="py-1.5 pr-3">{o.epic}</td>
                            <td className="py-1.5 pr-3">
                              {o.direction} {o.orderType}
                            </td>
                            <td className="py-1.5 pr-3 text-right">{o.size}</td>
                            <td className="py-1.5 text-right">{fmtPrice(o.level)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="py-5 text-center text-[var(--ab-muted)]">No working orders.</div>
                  )
                ) : terminalTab === "activity" ? (
                  brokerState && brokerState.activity.length > 0 ? (
                    <div className="divide-y divide-[var(--ab-border-soft)]">
                      {brokerState.activity.slice(0, 15).map((a, i) => (
                        <div key={i} className="py-1.5 flex justify-between gap-4">
                          <span>
                            {a.epic ?? "—"} · {a.type ?? "—"} · {a.status ?? "—"}
                          </span>
                          <span className="text-[var(--ab-muted)]">{fmtTime(a.dateUTC)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 text-center text-[var(--ab-muted)]">
                      No recent broker activity.
                    </div>
                  )
                ) : terminalTab === "transactions" ? (
                  brokerState && brokerState.transactions.length > 0 ? (
                    <div className="divide-y divide-[var(--ab-border-soft)]">
                      {brokerState.transactions.slice(0, 15).map((t) => (
                        <div key={t.reference} className="py-1.5 flex justify-between gap-4">
                          <span>
                            {t.transactionType} · {t.instrumentName ?? "—"} ({t.status})
                          </span>
                          <span className="text-[var(--ab-muted)]">{fmtTime(t.dateUtc)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 text-center text-[var(--ab-muted)]">
                      No recent transactions.
                    </div>
                  )
                ) : brokerState?.account ? (
                  <div className="py-2 grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div>
                      <span className="text-[var(--ab-muted)]">Balance</span>
                      <div className="font-semibold">
                        {fmtMoney(brokerState.account.balance, currency)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Equity</span>
                      <div className="font-semibold">
                        {fmtMoney(brokerState.account.equity, currency)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Used Margin</span>
                      <div className="font-semibold">
                        {fmtMoney(brokerState.account.deposit, currency)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Available</span>
                      <div className="font-semibold">
                        {fmtMoney(brokerState.account.available, currency)}
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--ab-muted)]">Position Mode</span>
                      <div className="font-semibold">
                        {brokerState.account.hedgingMode ? "HEDGING" : "NORMAL"}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </footer>
        </div>
      </div>

      {/* Emergency Stop Confirmation Modal */}
      {stopModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4">
          <div className="ab-panel rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--ab-negative)]">
              <OctagonAlert className="w-5 h-5" />
              <h3 className="font-display font-bold text-lg">Emergency Stop ({environment})</h3>
            </div>
            <p className="text-xs text-[var(--ab-muted)] leading-relaxed">
              This immediately engages the PostgreSQL-backed kill switch, switches automation to{" "}
              <strong>OFF</strong>, and blocks all new order entries on{" "}
              <strong>{environment}</strong>.
            </p>
            <label className="flex items-start gap-2.5 text-xs text-[var(--ab-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={stopFlatten}
                onChange={(e) => setStopFlatten(e.target.checked)}
                className="mt-0.5 accent-[var(--ab-negative)]"
              />
              <span>
                Also issue emergency close on all{" "}
                <strong>{brokerState?.positions.length ?? 0}</strong> open position(s).
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStopModalOpen(false)}
                className="h-9 px-3 rounded-md border border-[var(--ab-border)] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={stopBusy}
                onClick={() => void handleEmergencyStop()}
                className="h-9 px-4 rounded-md bg-[var(--ab-negative)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {stopBusy ? "Engaging…" : "Engage Emergency Stop"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
