"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import { airbaseRequest, AirbaseApiError } from "@/lib/api/client";

type Account = {
  account_id: string;
  account_type: string;
  status: string;
  currency: string | null;
};
type Discovery = {
  environment: "DEMO";
  accounts: Account[];
  broker_active_account_id: string | null;
  selected_account_id: string | null;
};

export function CapitalDemoAccountPanel({ user }: { user: User }) {
  const [apiKey, setApiKey] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function reportError(error: unknown, fallback: string) {
    const code = error instanceof AirbaseApiError ? error.code : undefined;
    if (
      code === "CAPITAL_DEMO_CONNECTION_REQUIRED" ||
      code === "CAPITAL_DEMO_CONNECTION_EXPIRED" ||
      code === "CAPITAL_DEMO_SESSION_EXPIRED"
    ) {
      setConnected(false);
      setAccounts([]);
      setSelected("");
      setActive(null);
      setMessage("The server-side DEMO session was lost or expired. Re-authenticate to continue.");
      return;
    }
    setMessage(error instanceof AirbaseApiError ? code ?? error.message : fallback);
  }

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const result = await airbaseRequest<Discovery>(
        user, "/api/v1/broker/capital/DEMO/connect",
        { method: "POST", body: JSON.stringify({
          api_key: apiKey, identifier, api_password: password,
        }) },
      );
      setAccounts(result.accounts);
      setActive(result.broker_active_account_id);
      setSelected("");
      setConnected(true);
      setApiKey(""); setPassword("");
      setMessage("Credentials accepted. Choose an account to activate it in Capital.com.");
    } catch (error) {
      setMessage(error instanceof AirbaseApiError ? error.code ?? error.message : "Connection failed.");
    } finally { setBusy(false); }
  }

  async function discover() {
    setBusy(true); setMessage("");
    try {
      const result = await airbaseRequest<Discovery>(
        user, "/api/v1/broker/capital/DEMO/accounts",
      );
      setAccounts(result.accounts);
      setActive(result.broker_active_account_id);
      setSelected(result.selected_account_id ?? "");
      setConnected(true);
      setMessage("Account list refreshed from Capital.com.");
    } catch (error) {
      reportError(error, "Discovery failed.");
    } finally { setBusy(false); }
  }

  async function activate() {
    if (!selected) return;
    setBusy(true); setMessage("");
    try {
      const result = await airbaseRequest<{
        selected_account: Account; verified_active: boolean;
      }>(user, "/api/v1/broker/capital/DEMO/account", {
        method: "PUT", body: JSON.stringify({ account_id: selected }),
      });
      if (!result.verified_active || result.selected_account.account_id !== selected) {
        throw new Error("BROKER_ACCOUNT_SWITCH_NOT_VERIFIED");
      }
      setActive(selected);
      setMessage("Selected account is active and independently verified by the broker. Trading remains disabled.");
    } catch (error) {
      reportError(error, "Account activation could not be verified.");
    } finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true); setMessage("");
    try {
      await airbaseRequest(user, "/api/v1/broker/capital/DEMO/disconnect", { method: "POST" });
      setConnected(false); setAccounts([]); setSelected(""); setActive(null);
      setMessage("Broker session disconnected. In-memory credentials and session state cleared.");
    } catch (error) {
      setMessage(error instanceof AirbaseApiError ? error.code ?? error.message : "Disconnect failed.");
    } finally { setBusy(false); }
  }

  return (
    <section className="panel-card" aria-labelledby="capital-demo-heading">
      <div className="panel-heading">
        <div><span className="eyebrow">BROKER CONNECTION / DEMO</span><h2 id="capital-demo-heading">Capital.com account</h2></div>
        <span className="subtle-tag">{connected ? "CONNECTED · DEMO" : "NOT CONNECTED"}</span>
      </div>
      {!connected ? (
        <form onSubmit={connect} className="broker-connect-form">
          <p>Credentials are sent directly to the authenticated backend over the configured HTTPS proxy. They are not saved in browser storage.</p>
          <label>API key<input autoComplete="off" value={apiKey} onChange={e => setApiKey(e.target.value)} required /></label>
          <label>Capital.com identifier<input autoComplete="username" value={identifier} onChange={e => setIdentifier(e.target.value)} required /></label>
          <label>API password<input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
          <button className="primary-action" type="submit" disabled={busy}>{busy ? "CONNECTING…" : "Authenticate & discover accounts"}</button>
        </form>
      ) : (
        <div className="broker-account-controls">
          <p>Broker-reported active account: <strong>{active ?? "Not reported"}</strong>. This is not considered selected by Airbase until you explicitly activate one below.</p>
          <label>Choose the account to activate
            <select value={selected} onChange={e => setSelected(e.target.value)}>
              <option value="">Select a Capital.com account…</option>
              {accounts.map(account => (
                <option key={account.account_id} value={account.account_id}>
                  {account.account_id} · {account.account_type} · {account.currency ?? "Currency n/a"} · {account.status}
                </option>
              ))}
            </select>
          </label>
          <div className="broker-actions">
            <button className="primary-action" type="button" disabled={busy || !selected} onClick={() => void activate()}>Activate selected account</button>
            <button className="secondary-action" type="button" disabled={busy} onClick={() => void discover()}>Refresh accounts</button>
            <button className="secondary-action" type="button" disabled={busy} onClick={() => void disconnect()}>Disconnect</button>
          </div>
          <ul className="broker-account-list">
            {accounts.map(account => <li key={account.account_id}>
              <span><strong>{account.account_id}</strong><small>{account.account_type} · {account.currency ?? "—"}</small></span>
              <span>{account.status}</span>
            </li>)}
          </ul>
        </div>
      )}
      {message && <p className="broker-feedback" role="status">{message}</p>}
      <p className="broker-safety-note">DEMO only. Account activation does not enable orders. LIVE trading and execution authorization remain disabled.</p>
    </section>
  );
}
