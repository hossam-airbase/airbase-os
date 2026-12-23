
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "firebase/auth";
import { AirbaseApiError, airbaseRequest, verifyBackendIdentity } from "@/lib/api/client";
import { CapitalDemoAccountPanel } from "@/components/capital-demo-account-panel";
import { TradingWorkspace } from "@/components/trading/TradingWorkspace";

const secondaryNav = [
  ["Accounts", "▤"], ["Positions", "⌁"], ["Strategies", "⌘"],
  ["Research studio", "⌬"], ["Risk controls", "⛨"], ["Activity", "◷"],
] as const;

type BackendIdentityState = "checking" | "verified" | "unavailable" | "rejected";

export function WorkspaceShell({ user, onSignOut }: { user: User; onSignOut: () => Promise<void> }) {
  const identity = user.displayName || user.email || "Operator";
  const pathname = usePathname();
  const isTrader = pathname === "/trader";
  const [backendIdentity, setBackendIdentity] = useState<BackendIdentityState>("checking");

  useEffect(() => {
    let active = true;
    verifyBackendIdentity(user)
      .then(() => { if (active) setBackendIdentity("verified"); })
      .catch((error: unknown) => {
        if (!active) return;
        setBackendIdentity(error instanceof AirbaseApiError && error.status === 401 ? "rejected" : "unavailable");
      });
    return () => { active = false; };
  }, [user]);

  async function handleSignOut() {
    try { await airbaseRequest(user, "/api/v1/broker/capital/DEMO/disconnect", { method: "POST" }); }
    catch { /* Server-side TTL remains the fallback if disconnect is unavailable. */ }
    await onSignOut();
  }

  const backendLabel = backendIdentity === "verified" ? "API IDENTITY VERIFIED"
    : backendIdentity === "rejected" ? "API TOKEN REJECTED"
    : backendIdentity === "checking" ? "CHECKING API IDENTITY" : "API NOT CONNECTED";

  return (
    <main className="workspace">
      <aside className="sidebar">
        <div className="sidebar-brand"><span className="brand-mark">A</span><span className="wordmark">AIRBASE<span>TRADER PRO</span></span></div>
        <div className="workspace-label">WORKSPACE <span>DEMO</span></div>
        <nav aria-label="Primary navigation">
          <Link className={!isTrader ? "nav-item active" : "nav-item"} href="/" aria-current={!isTrader ? "page" : undefined}>
            <span className="nav-icon" aria-hidden="true">◫</span>Overview
          </Link>
          <Link className={isTrader ? "nav-item active" : "nav-item"} href="/trader" aria-current={isTrader ? "page" : undefined}>
            <span className="nav-icon" aria-hidden="true">⌁</span>Trading workspace
          </Link>
          {secondaryNav.map(([label, icon]) => (
            <button key={label} className="nav-item" type="button" disabled>
              <span className="nav-icon" aria-hidden="true">{icon}</span>{label}<span className="nav-soon">SOON</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="environment-chip"><span className="status-dot amber" />DEMO / EXECUTION DISABLED</div>
          <button className="sidebar-signout" onClick={() => void handleSignOut()}>↪ Sign out</button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> {isTrader ? "Trading workspace" : "Overview"}</div>
          <div className="topbar-right"><span className="api-state"><i />{backendLabel}</span><div className="user-chip"><span className="avatar">{identity.slice(0, 1).toUpperCase()}</span><span>{identity}</span></div></div>
        </header>
        <div className="dashboard-content">
          {isTrader ? (
            <TradingWorkspace />
          ) : (
            <>
              <div className="page-heading"><div><span className="eyebrow">OPERATIONS / OVERVIEW</span><h1>Good to have you here.</h1><p>Firebase identity is verified independently. Broker authentication and account activation are separate, explicit steps.</p></div><div className="status-pill"><span className="status-dot amber" />{backendIdentity === "verified" ? "IDENTITY VERIFIED / NO TRADING" : "SERVICES NOT READY"}</div></div>
              <div className="safety-banner"><span className="banner-icon">⛨</span><div><strong>Execution remains disabled</strong><p>Connecting a broker account and switching its active account do not grant trading permission. No order submission or LIVE execution path is exposed.</p></div><span className="banner-state">SAFE / IDLE</span></div>
              <div className="section-caption">SYSTEM READINESS <span>ONLY BACKEND-VERIFIED STATES ARE MARKED VERIFIED</span></div>
              <div className="readiness-grid">
                <article className="readiness-card"><div className="card-top"><span>FIREBASE IDENTITY</span><span className="card-icon">◈</span></div><div className="card-value good">AUTHENTICATED</div><p>Firebase accepted the identity for this in-memory browser session.</p><div className="card-foot"><span className="mini-dot good-dot" />CLIENT AUTHENTICATION</div></article>
                <article className="readiness-card"><div className="card-top"><span>BACKEND IDENTITY</span><span className="card-icon">⌘</span></div><div className={`card-value ${backendIdentity === "verified" ? "good" : ""}`}>{backendIdentity === "verified" ? "VERIFIED" : backendIdentity === "rejected" ? "TOKEN REJECTED" : backendIdentity === "checking" ? "CHECKING" : "UNAVAILABLE"}</div><p>Backend verifies the Firebase token independently; this does not grant account or execution permission.</p><div className="card-foot"><span className={`mini-dot ${backendIdentity === "verified" ? "good-dot" : "muted-dot"}`} />{backendIdentity === "verified" ? "TOKEN VERIFIED SERVER-SIDE" : "SERVER CHECK PENDING"}</div></article>
                <article className="readiness-card"><div className="card-top"><span>BROKER CONNECTION</span><span className="card-icon">⌁</span></div><div className="card-value">DEMO ONLY</div><p>Credentials are processed server-side; the account list comes from Capital.com.</p><div className="card-foot"><span className="mini-dot amber-dot" />USER-SELECTED ACCOUNT</div></article>
                <article className="readiness-card"><div className="card-top"><span>EXECUTION SCOPE</span><span className="card-icon">▣</span></div><div className="card-value">DISABLED</div><p>Account activation cannot authorize an order or enable LIVE trading.</p><div className="card-foot"><span className="mini-dot amber-dot" />NO EXECUTION PATH</div></article>
              </div>
              <div className="lower-grid">
                <CapitalDemoAccountPanel user={user} />
                <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">SYSTEM ACTIVITY</span><h2>Recent events</h2></div><span className="subtle-tag">NO FEED</span></div><div className="empty-state compact"><span className="empty-symbol">◷</span><strong>Activity stream not connected</strong><p>Audit events will appear here after the authenticated event feed is mounted.</p></div></section>
              </div>
              <footer className="dashboard-footer"><span>AIRBASE TRADER PRO · FOUNDATIONAL BUILD</span><span>Risk-first by architecture. No performance or capital protection is guaranteed.</span></footer>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
