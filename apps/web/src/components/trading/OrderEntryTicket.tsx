
"use client";

import { useState, type FormEvent } from "react";
import { AIConfirmationCard } from "./AIConfirmationCard";

export type OrderSide = "BUY" | "SELL";
export type OrderType = "MARKET" | "LIMIT" | "STOP";
export type TimeInForce = "GTC" | "IOC" | "FOK";
export type OrderDraft = {
  instrument: string; side: OrderSide; orderType: OrderType; quantity: string;
  limitPrice: string; stopLoss: string; takeProfit: string; timeInForce: TimeInForce;
};

/** Local-only staged order draft. No broker or execution API is called here. */
export function OrderEntryTicket() {
  const [instrument, setInstrument] = useState("");
  const [side, setSide] = useState<OrderSide>("BUY");
  const [orderType, setOrderType] = useState<OrderType>("MARKET");
  const [quantity, setQuantity] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [timeInForce, setTimeInForce] = useState<TimeInForce>("GTC");
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const [validationMessage, setValidationMessage] = useState("");

  function reviewDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedInstrument = instrument.trim().toUpperCase();
    const normalizedQuantity = Number(quantity);
    if (!normalizedInstrument) {
      setValidationMessage("Enter an instrument identifier before reviewing the draft.");
      return;
    }
    if (!Number.isFinite(normalizedQuantity) || normalizedQuantity <= 0) {
      setValidationMessage("Quantity must be a positive number.");
      return;
    }
    if (orderType !== "MARKET" && (!limitPrice || !Number.isFinite(Number(limitPrice)) || Number(limitPrice) <= 0)) {
      setValidationMessage("A positive trigger / limit price is required for this order type.");
      return;
    }
    setValidationMessage("");
    setDraft({ instrument: normalizedInstrument, side, orderType, quantity, limitPrice, stopLoss, takeProfit, timeInForce });
  }

  function clearDraft() {
    setDraft(null);
    setValidationMessage("");
  }

  if (draft) return <AIConfirmationCard draft={draft} onCancel={clearDraft} />;

  return (
    <section className="atp-ticket" aria-labelledby="atp-ticket-title">
      <header className="atp-panel-heading">
        <div><span className="atp-eyebrow">ORDER MANAGEMENT</span><h2 id="atp-ticket-title">Order entry</h2></div>
        <span className="atp-badge atp-badge--muted">DRAFT ONLY</span>
      </header>
      <div className="atp-ticket__environment">
        <span className="atp-environment-mark" aria-hidden="true">D</span>
        <span>DEMO workspace</span><strong>Execution disabled</strong>
      </div>
      <form className="atp-ticket__form" onSubmit={reviewDraft} noValidate>
        <label className="atp-field atp-field--full">
          <span>Instrument</span>
          <input autoComplete="off" spellCheck={false} value={instrument} onChange={(event) => setInstrument(event.target.value)} placeholder="Enter broker instrument epic / symbol" aria-describedby="atp-instrument-help" />
          <small id="atp-instrument-help">No instrument catalogue or quote feed is connected.</small>
        </label>
        <fieldset className="atp-side-selector">
          <legend>Direction</legend>
          <button className={side === "BUY" ? "atp-side-option is-selected is-buy" : "atp-side-option"} type="button" aria-pressed={side === "BUY"} onClick={() => setSide("BUY")}>Buy</button>
          <button className={side === "SELL" ? "atp-side-option is-selected is-sell" : "atp-side-option"} type="button" aria-pressed={side === "SELL"} onClick={() => setSide("SELL")}>Sell</button>
        </fieldset>
        <label className="atp-field"><span>Order type</span>
          <select value={orderType} onChange={(event) => setOrderType(event.target.value as OrderType)}>
            <option value="MARKET">Market</option><option value="LIMIT">Limit</option><option value="STOP">Stop</option>
          </select>
        </label>
        <label className="atp-field"><span>Quantity</span>
          <input inputMode="decimal" type="number" min="0.0001" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Required" />
        </label>
        {orderType !== "MARKET" && <label className="atp-field atp-field--full">
          <span>{orderType === "LIMIT" ? "Limit price" : "Stop trigger price"}</span>
          <input inputMode="decimal" type="number" min="0" step="any" value={limitPrice} onChange={(event) => setLimitPrice(event.target.value)} placeholder="Required for selected order type" />
        </label>}
        <label className="atp-field"><span>Stop-loss <small>(optional)</small></span>
          <input inputMode="decimal" type="number" min="0" step="any" value={stopLoss} onChange={(event) => setStopLoss(event.target.value)} placeholder="Not set" />
        </label>
        <label className="atp-field"><span>Take-profit <small>(optional)</small></span>
          <input inputMode="decimal" type="number" min="0" step="any" value={takeProfit} onChange={(event) => setTakeProfit(event.target.value)} placeholder="Not set" />
        </label>
        <label className="atp-field atp-field--full"><span>Time in force</span>
          <select value={timeInForce} onChange={(event) => setTimeInForce(event.target.value as TimeInForce)}>
            <option value="GTC">Good till cancelled (GTC)</option><option value="IOC">Immediate or cancel (IOC)</option><option value="FOK">Fill or kill (FOK)</option>
          </select>
        </label>
        {validationMessage && <p className="atp-form-error" role="alert">{validationMessage}</p>}
        <div className="atp-ticket__actions atp-field--full">
          <button className="atp-button atp-button--primary" type="submit">Review draft <span aria-hidden="true">→</span></button>
          <button className="atp-button atp-button--secondary" type="reset" onClick={() => {
            setInstrument(""); setSide("BUY"); setOrderType("MARKET"); setQuantity("");
            setLimitPrice(""); setStopLoss(""); setTakeProfit(""); setTimeInForce("GTC"); clearDraft();
          }}>Clear</button>
        </div>
      </form>
      <p className="atp-ticket__disclaimer">Reviewing a draft is local UI state only. Risk, margin, quote freshness, and execution are not available.</p>
    </section>
  );
}
