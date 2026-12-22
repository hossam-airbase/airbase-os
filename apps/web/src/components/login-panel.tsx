"use client";

import { useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";

function readableAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/user-disabled": "This account has been disabled. Contact the administrator.",
    "auth/email-already-in-use": "An account already exists for this email.",
    "auth/weak-password": "Choose a stronger password (at least 6 characters).",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before completion.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and retry.",
    "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in the Firebase project.",
  };
  return messages[code] ?? "Sign-in could not be completed. Check your connection and try again.";
}

export function LoginPanel() {
  const [mode, setMode] = useState<"signin" | "create">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState("");

  async function withBusy(kind: "google" | "email", action: () => Promise<unknown>) {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(readableAuthError(cause));
    } finally {
      setBusy(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void withBusy("email", () => mode === "signin"
      ? signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
      : createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password));
  }

  return (
    <main className="login-layout">
      <section className="login-story" aria-label="Airbase platform introduction">
        <div className="story-top"><span className="brand-mark">A</span><span className="wordmark">AIRBASE<span>OS</span></span><span className="build-tag">FOUNDATION / 0.1</span></div>
        <div className="story-content">
          <span className="eyebrow">QUANTITATIVE OPERATIONS PLATFORM</span>
          <h1>Clarity before<br /><em>execution.</em></h1>
          <p>A disciplined workspace for research, risk oversight and automated trading operations.</p>
          <div className="principle-list">
            <div><span className="principle-index">01</span><span><strong>Risk has the final word</strong><small>Independent controls govern every execution intent.</small></span></div>
            <div><span className="principle-index">02</span><span><strong>Broker state is authoritative</strong><small>Orders, fills and positions are reconciled to source.</small></span></div>
            <div><span className="principle-index">03</span><span><strong>Management outlives entry permission</strong><small>Existing positions remain a separate responsibility.</small></span></div>
          </div>
        </div>
        <div className="story-footer"><span>CAPITAL PRESERVATION / SYSTEM INTEGRITY</span><span>BUILDING FOR 2027</span></div>
      </section>

      <section className="login-side">
        <div className="login-side-top"><span>IDENTITY GATEWAY</span><span className="status-dot">SECURE CONNECTION</span></div>
        <div className="login-card">
          <div className="mobile-brand"><span className="brand-mark">A</span><span className="wordmark">AIRBASE<span>OS</span></span></div>
          <span className="eyebrow">{mode === "signin" ? "WELCOME BACK" : "CREATE YOUR OPERATOR ID"}</span>
          <h2>{mode === "signin" ? "Sign in to Airbase" : "Create your account"}</h2>
          <p className="login-description">Use your approved identity provider to access the operations workspace.</p>

          <button className="google-button" type="button" disabled={busy !== null} onClick={() => void withBusy("google", () => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()))}>
            <span className="google-g" aria-hidden="true">G</span>{busy === "google" ? "Connecting…" : "Continue with Google"}
          </button>

          <div className="separator"><span>OR WITH EMAIL</span></div>
          <form onSubmit={submit} className="login-form">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" />
            <div className="password-label"><label htmlFor="password">Password</label></div>
            <input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={busy !== null}>{busy === "email" ? "Please wait…" : mode === "signin" ? "Sign in securely" : "Create account"}<span aria-hidden="true">↗</span></button>
          </form>

          <p className="mode-switch">{mode === "signin" ? "New to Airbase?" : "Already registered?"} <button type="button" onClick={() => { setMode(mode === "signin" ? "create" : "signin"); setError(""); }}>{mode === "signin" ? "Create an account" : "Sign in instead"}</button></p>
          <p className="security-note"><span aria-hidden="true">◈</span> Authentication is provided by Firebase. Trading permissions are granted separately by Airbase and are never inferred from sign-in.</p>
        </div>
        <div className="login-side-footer"><span>DEVELOPMENT ENVIRONMENT</span><span>NO LIVE EXECUTION ENABLED</span></div>
      </section>
    </main>
  );
}
