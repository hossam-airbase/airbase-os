
import type { OrderDraft } from "./OrderEntryTicket";

type Props = { draft: OrderDraft; onCancel: () => void };

/**
 * Review-only confirmation surface. It intentionally has no submission callback:
 * this web slice has no authoritative quote stream, risk approval or order API.
 */
export function AIConfirmationCard({ draft, onCancel }: Props) {
  const priceRule = draft.orderType === "MARKET" ? "Market at execution" : draft.limitPrice || "Not provided";

  return (
    <section className="atp-confirmation" aria-labelledby="atp-confirmation-title">
      <header className="atp-confirmation__header">
        <div>
          <span className="atp-eyebrow">TRADE AUTHORIZATION / REVIEW</span>
          <h3 id="atp-confirmation-title">Review proposed order</h3>
        </div>
        <span className="atp-badge atp-badge--warning">PREVIEW ONLY</span>
      </header>
      <p className="atp-confirmation__intro">
        Trader-staged draft. AI-originated execution and broker order submission are not connected.
      </p>
      <dl className="atp-confirmation__details">
        <div><dt>Instrument</dt><dd>{draft.instrument}</dd></div>
        <div><dt>Side</dt><dd><span className={draft.side === "BUY" ? "atp-side atp-side--buy" : "atp-side atp-side--sell"}>{draft.side}</span></dd></div>
        <div><dt>Order type</dt><dd>{draft.orderType}</dd></div>
        <div><dt>Quantity</dt><dd className="atp-numeric">{draft.quantity}</dd></div>
        <div><dt>Order price / rule</dt><dd>{priceRule}</dd></div>
        <div><dt>Time in force</dt><dd>{draft.timeInForce}</dd></div>
        <div><dt>Stop-loss</dt><dd>{draft.stopLoss || "Not set"}</dd></div>
        <div><dt>Take-profit</dt><dd>{draft.takeProfit || "Not set"}</dd></div>
        <div><dt>Broker account</dt><dd>Not selected / not attached</dd></div>
        <div><dt>Environment</dt><dd>DEMO</dd></div>
        <div><dt>Quote timestamp</dt><dd>Unavailable</dd></div>
        <div><dt>Estimated fees</dt><dd>Unavailable</dd></div>
      </dl>
      <div className="atp-risk-readout" role="group" aria-label="Risk and execution validation">
        <div><span>Quote freshness</span><strong>Unavailable</strong><small>No authorized market-data stream</small></div>
        <div><span>Worst-case loss</span><strong>Not calculated</strong><small>Risk service not connected</small></div>
        <div><span>Margin / fees</span><strong>Unknown</strong><small>Broker account context not attached</small></div>
      </div>
      <div className="atp-confirmation__account">
        <span className="atp-status-icon" aria-hidden="true">!</span>
        <div><strong>DEMO environment · execution disabled</strong><p>Account, quote, margin, and risk state must be independently verified before an order can be authorized.</p></div>
      </div>
      <div className="atp-confirmation__actions">
        <button className="atp-button atp-button--primary" type="button" disabled aria-describedby="atp-execution-blocked">Execution unavailable</button>
        <button className="atp-button atp-button--secondary" type="button" onClick={onCancel}>Return to ticket</button>
      </div>
      <p className="atp-help-text" id="atp-execution-blocked">No broker request has been sent. This card cannot place, amend, cancel, or close an order.</p>
    </section>
  );
}
