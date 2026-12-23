
"use client";

import { useState } from "react";
import { OrderEntryTicket } from "./OrderEntryTicket";

type Density = "focused" | "command";
type Theme = "dark" | "light" | "hc-dark" | "hc-light";
type Transparency = "ultraclear" | "default" | "fully-tinted" | "high-contrast";

function EmptyMarketState({ title, detail }: { title: string; detail: string }) {
  return <div className="atp-empty-state"><span className="atp-empty-state__glyph" aria-hidden="true">⌁</span><strong>{title}</strong><p>{detail}</p></div>;
}

function WatchlistPanel() {
  return (
    <section className="atp-panel atp-watchlist" aria-labelledby="atp-watchlist-title">
      <header className="atp-panel-heading"><div><span className="atp-eyebrow">MARKET MONITOR</span><h2 id="atp-watchlist-title">Watchlist</h2></div><span className="atp-badge atp-badge--muted">0 SYMBOLS</span></header>
      <div className="atp-watchlist__columns" aria-hidden="true"><span>INSTRUMENT</span><span>LAST</span></div>
      <EmptyMarketState title="No instruments loaded" detail="Connect an approved market-data source before displaying tradable instruments or prices." />
      <button className="atp-button atp-button--quiet" type="button" disabled>Add instrument unavailable</button>
    </section>
  );
}

function ChartPanel() {
  return (
    <section className="atp-panel atp-chart-panel" aria-labelledby="atp-chart-title">
      <header className="atp-panel-heading"><div><span className="atp-eyebrow">PRICE ANALYSIS</span><h2 id="atp-chart-title">Instrument chart</h2></div><span className="atp-badge atp-badge--warning">NO MARKET DATA</span></header>
      <div className="atp-chart-toolbar">
        <div className="atp-instrument-placeholder">Select instrument <span>·</span> No quote</div>
        <div className="atp-timeframes" aria-label="Timeframe controls">
          {["1m", "5m", "15m", "1h", "4h", "1D"].map((frame) => <button key={frame} type="button" disabled>{frame}</button>)}
        </div>
      </div>
      <div className="atp-chart-canvas" role="img" aria-label="Price chart unavailable because no authorized market-data feed is connected">
        <div className="atp-chart-grid" aria-hidden="true" />
        <div className="atp-chart-empty"><span className="atp-chart-crosshair" aria-hidden="true">＋</span><strong>Chart feed not connected</strong><p>Price candles, indicators, and crosshair values will appear after market-data authorization and freshness checks.</p><span className="atp-chart-legend">NO QUOTE · NO SYNTHETIC PRICES · NO TRADING SIGNALS</span></div>
      </div>
      <footer className="atp-chart-footer"><span>Source: unavailable</span><span>Last update: —</span><span>Feed state: disconnected</span></footer>
    </section>
  );
}

function DepthPanel() {
  return (
    <section className="atp-panel atp-depth-panel" aria-labelledby="atp-depth-title">
      <header className="atp-panel-heading"><div><span className="atp-eyebrow">LIQUIDITY</span><h2 id="atp-depth-title">Market depth</h2></div><span className="atp-badge atp-badge--muted">LEVEL 2</span></header>
      <div className="atp-depth-head" aria-hidden="true"><span>SIZE</span><span>BID</span><span>ASK</span><span>SIZE</span></div>
      <EmptyMarketState title="Depth unavailable" detail="No Level 2 or broker quote stream is connected. Bid/ask values are intentionally not fabricated." />
      <div className="atp-depth-note">Indicative liquidity only when a source is verified.</div>
    </section>
  );
}

function BlotterPanel() {
  return (
    <section className="atp-panel atp-blotter" aria-labelledby="atp-blotter-title">
      <header className="atp-panel-heading"><div><span className="atp-eyebrow">POSITION CONTROL</span><h2 id="atp-blotter-title">Positions &amp; orders</h2></div><span className="atp-badge atp-badge--muted">NOT CONNECTED</span></header>
      <div className="atp-blotter__tabs" role="group" aria-label="Blotter views">
        <button type="button" className="is-active" aria-pressed="true">Positions <span>0</span></button>
        <button type="button" disabled aria-pressed="false">Working orders</button>
        <button type="button" disabled aria-pressed="false">Executions</button>
      </div>
      <div className="atp-blotter__table-wrap">
        <table><thead><tr><th scope="col">Instrument</th><th scope="col">Side</th><th scope="col">Quantity</th><th scope="col">Average price</th><th scope="col">Unrealized P&amp;L</th><th scope="col">Protection</th></tr></thead>
          <tbody><tr><td colSpan={6}><EmptyMarketState title="No position data" detail="The broker position ledger is not attached to this read-only design slice." /></td></tr></tbody>
        </table>
      </div>
    </section>
  );
}

export function TradingWorkspace() {
  const [density, setDensity] = useState<Density>("focused");
  const [theme, setTheme] = useState<Theme>("dark");
  const [transparency, setTransparency] = useState<Transparency>("default");
  return (
    <section className="atp-workspace" data-density={density} data-theme={theme} data-transparency={transparency} aria-labelledby="atp-workspace-title">
      <header className="atp-workspace__header atp-glass">
        <div><span className="atp-eyebrow">AIRBASE TRADER PRO / WORKSTATION</span><h1 id="atp-workspace-title">Trading workspace</h1><p>Professional market workspace · supervised DEMO preview</p></div>
        <div className="atp-workspace__controls">
          <fieldset className="atp-segmented"><legend>Workspace density</legend>
            <button type="button" aria-pressed={density === "focused"} className={density === "focused" ? "is-active" : ""} onClick={() => setDensity("focused")}>Focused</button>
            <button type="button" aria-pressed={density === "command"} className={density === "command" ? "is-active" : ""} onClick={() => setDensity("command")}>Command</button>
          </fieldset>
          <label className="atp-select-control"><span>Theme</span><select value={theme} onChange={(event) => setTheme(event.target.value as Theme)}>
            <option value="dark">Dark</option><option value="light">Light</option><option value="hc-dark">High contrast dark</option><option value="hc-light">High contrast light</option>
          </select></label>
          <label className="atp-select-control"><span>Glass</span><select value={transparency} onChange={(event) => setTransparency(event.target.value as Transparency)}>
            <option value="ultraclear">Ultraclear</option><option value="default">Default</option><option value="fully-tinted">Fully tinted</option><option value="high-contrast">Reduce transparency</option>
          </select></label>
        </div>
      </header>
      <div className="atp-workspace__safety" role="note">
        <span className="atp-safety-symbol" aria-hidden="true">!</span>
        <div><strong>DEMO · READ-ONLY MARKET WORKSPACE</strong><p>Market data, risk calculations, broker positions, and order execution are not connected. No financial values are simulated or presented as live.</p></div>
        <span className="atp-badge atp-badge--warning">EXECUTION DISABLED</span>
      </div>
      <div className="atp-workspace-grid">
        <WatchlistPanel />
        <div className="atp-market-column"><ChartPanel /><DepthPanel /></div>
        <OrderEntryTicket />
        <BlotterPanel />
      </div>
      <footer className="atp-workspace__footer"><span>AIRBASE / TRADER PRO · DESIGN SYSTEM V1.0</span><span>All values unavailable until verified services are connected.</span></footer>
    </section>
  );
}
