"use client";

import type { User } from "firebase/auth";

const navItems = [
  ["Overview", "◫", true],
  ["Accounts", "▤", false],
  ["Positions", "⌁", false],
  ["Strategies", "⌘", false],
  ["Research studio", "⌬", false],
  ["Risk controls", "⛨", false],
  ["Activity", "◷", false],
] as const;

export function WorkspaceShell({ user, onSignOut }: { user: User; onSignOut: () => Promise<void> }) {
  const identity = user.displayName || user.email || "Operator";
  return (
    <main className="workspace">
      <aside className="sidebar">
        <div className="sidebar-brand"><span className="brand-mark">A</span><span className="wordmark">AIRBASE<span>OS</span></span></div>
        <div className="workspace-label">WORKSPACE <span>DEV</span></div>
        <nav aria-label="Primary navigation">
          {navItems.map(([label, icon, active]) => active
            ? <a key={label} className="nav-item active" href="/" aria-current="page"><span className="nav-icon" aria-hidden="true">{icon}</span>{label}</a>
            : <button key={label} className="nav-item" type="button" disabled><span className="nav-icon" aria-hidden="true">{icon}</span>{label}<span className="nav-soon">SOON</span></button>)}
        </nav>
        <div className="sidebar-bottom"><div className="environment-chip"><span className="status-dot amber" />DEVELOPMENT MODE</div><button className="sidebar-signout" onClick={() => void onSignOut()}>↪ Sign out</button></div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> Overview</div>
          <div className="topbar-right"><span className="api-state"><i /> API NOT CONNECTED</span><div className="user-chip"><span className="avatar">{identity.slice(0, 1).toUpperCase()}</span><span>{identity}</span></div></div>
        </header>
        <div className="dashboard-content">
          <div className="page-heading"><div><span className="eyebrow">OPERATIONS / OVERVIEW</span><h1>Good to have you here.</h1><p>Your identity is verified. Trading services are not connected to this workspace yet.</p></div><div className="status-pill"><span className="status-dot amber" /> SERVICES DISCONNECTED</div></div>

          <div className="safety-banner"><span className="banner-icon">⛨</span><div><strong>Execution is unavailable by design</strong><p>No broker connection is available to this workspace, no trading service is exposed by this frontend, and this interface cannot grant LIVE entry authorization.</p></div><span className="banner-state">SAFE / IDLE</span></div>

          <div className="section-caption">SYSTEM READINESS <span>LIVE DATA WILL APPEAR AFTER API INTEGRATION</span></div>
          <div className="readiness-grid">
            <article className="readiness-card"><div className="card-top"><span>IDENTITY</span><span className="card-icon">◈</span></div><div className="card-value good">VERIFIED</div><p>Firebase identity accepted for this browser session.</p><div className="card-foot"><span className="mini-dot good-dot" />AUTHENTICATED</div></article>
            <article className="readiness-card"><div className="card-top"><span>BROKER CONNECTION</span><span className="card-icon">⌁</span></div><div className="card-value">NOT CONNECTED</div><p>Capital.com account discovery is not yet wired to this UI.</p><div className="card-foot"><span className="mini-dot muted-dot" />AWAITING API</div></article>
            <article className="readiness-card"><div className="card-top"><span>RISK ENGINE</span><span className="card-icon">⛨</span></div><div className="card-value">NOT REPORTED</div><p>No backend risk-health snapshot is available.</p><div className="card-foot"><span className="mini-dot muted-dot" />AWAITING API</div></article>
            <article className="readiness-card"><div className="card-top"><span>EXECUTION SCOPE</span><span className="card-icon">▣</span></div><div className="card-value">DISABLED</div><p>This frontend does not submit orders or authorize LIVE trading.</p><div className="card-foot"><span className="mini-dot amber-dot" />NO EXECUTION PATH</div></article>
          </div>

          <div className="lower-grid">
            <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">ACCOUNT CONTROL</span><h2>Broker accounts</h2></div><span className="subtle-tag">0 CONNECTED</span></div><div className="empty-state"><span className="empty-symbol">⌁</span><strong>Waiting for a secure broker connection</strong><p>DEMO and LIVE accounts will be discovered and identified independently by the backend. Connecting credentials will not authorize trading.</p></div></section>
            <section className="panel-card"><div className="panel-heading"><div><span className="eyebrow">SYSTEM ACTIVITY</span><h2>Recent events</h2></div><span className="subtle-tag">NO FEED</span></div><div className="empty-state compact"><span className="empty-symbol">◷</span><strong>Activity stream not connected</strong><p>Audit events will appear here after the authenticated API and event feed are mounted.</p></div></section>
          </div>
          <footer className="dashboard-footer"><span>AIRBASE OS · FOUNDATIONAL BUILD</span><span>Risk-first by architecture. Not financial advice or a promise of performance.</span></footer>
        </div>
      </section>
    </main>
  );
}
