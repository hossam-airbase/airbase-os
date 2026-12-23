"use client";

import { useState, type FormEvent } from "react";
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { ArrowUpRight, Lock, ShieldCheck } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/client";

function readableAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/email-already-in-use": "An account already exists for this email.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many sign-in attempts. Please wait and retry.",
    "auth/popup-closed-by-user": "The Google sign-in popup was closed before finishing.",
    "auth/popup-blocked": "Browser blocked the popup window. Allow popups and try again.",
    "auth/unauthorized-domain": "This domain is not authorized for Firebase sign-in.",
    "auth/operation-not-allowed":
      "Email/password sign-in is not enabled on this project. Use Continue with Google.",
  };
  return messages[code] ?? "Sign-in failed. Verify your connection and try again.";
}

export function LoginPanel() {
  const [showEmail, setShowEmail] = useState(false);
  const [mode, setMode] = useState<"signin" | "create">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");

  async function withBusy(kind: "google" | "email", action: () => Promise<unknown>) {
    setBusy(kind);
    setError("");
    setErrorCode("");
    try {
      await action();
    } catch (cause) {
      setErrorCode((cause as { code?: string })?.code ?? "");
      setError(readableAuthError(cause));
    } finally {
      setBusy(null);
    }
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void withBusy("email", () =>
      mode === "signin"
        ? signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
        : createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password),
    );
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.15fr_0.85fr] bg-[var(--ab-canvas)] text-[var(--ab-text)]">
      {/* Left Institutional Brief */}
      <section className="hidden lg:flex flex-col justify-between p-12 xl:p-16 border-r border-[var(--ab-border)] bg-[var(--ab-shell)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg border border-[var(--ab-accent)]/40 bg-[var(--ab-accent-soft)] flex items-center justify-center font-display font-bold text-lg text-[var(--ab-accent)]">
              A
            </div>
            <div>
              <div className="font-display font-bold text-sm tracking-[0.12em]">
                AIRBASE <span className="text-[var(--ab-accent)]">OS</span>
              </div>
              <div className="font-mono text-[11px] text-[var(--ab-muted)]">
                TRADER PRO v2.0.0
              </div>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[var(--ab-muted)]">
            CAPITAL.COM CFD EXECUTION
          </span>
        </div>

        <div className="max-w-xl my-12">
          <div className="font-mono text-xs tracking-[0.14em] text-[var(--ab-accent)] uppercase">
            Autonomous Trading Operating System
          </div>
          <h1 className="mt-5 font-display text-5xl xl:text-6xl font-bold tracking-[-0.03em] leading-[1.05]">
            Risk-first control for active execution.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-[var(--ab-muted)]">
            An institutional workstation uniting deterministic pre-trade risk enforcement,
            live Capital.com brokerage state, adaptive position management, real-history
            backtesting, and multi-model AI advisory under one roof.
          </p>

          <div className="mt-10 grid gap-5 border-t border-[var(--ab-border)] pt-8">
            <div className="flex gap-4">
              <span className="font-mono text-xs text-[var(--ab-accent)] pt-0.5 tabular-nums">
                01
              </span>
              <div>
                <h2 className="text-sm font-semibold">Deterministic risk has final authority</h2>
                <p className="mt-1 text-xs text-[var(--ab-muted)] leading-relaxed">
                  Every order passes hard kill-switch, leverage, margin, stop-loss, and live
                  confirmation gates before touching Capital.com.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="font-mono text-xs text-[var(--ab-accent)] pt-0.5 tabular-nums">
                02
              </span>
              <div>
                <h2 className="text-sm font-semibold">Zero synthetic market data</h2>
                <p className="mt-1 text-xs text-[var(--ab-muted)] leading-relaxed">
                  Prices, candles, spreads, positions, fills, and research backtests originate
                  exclusively from authenticated broker feeds.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="font-mono text-xs text-[var(--ab-accent)] pt-0.5 tabular-nums">
                03
              </span>
              <div>
                <h2 className="text-sm font-semibold">Continuous post-entry lifecycle</h2>
                <p className="mt-1 text-xs text-[var(--ab-muted)] leading-relaxed">
                  APME monitors health dimensions, trailing stops, break-even shifts, and thesis
                  invalidation independently from entry permission.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ab-muted)]">
          <span>DEMO + LIVE SEGREGATED SESSIONS</span>
          <span>POSTGRESQL AUDIT LEDGER</span>
        </div>
      </section>

      {/* Right Identity Gateway */}
      <section className="flex flex-col justify-between p-8 sm:p-12">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg border border-[var(--ab-accent)]/40 bg-[var(--ab-accent-soft)] flex items-center justify-center font-display font-bold text-base text-[var(--ab-accent)]">
              A
            </div>
            <span className="font-display font-bold text-sm tracking-[0.1em]">
              AIRBASE <span className="text-[var(--ab-accent)]">OS</span>
            </span>
          </div>
          <span className="hidden lg:inline font-mono text-[11px] text-[var(--ab-muted)]">
            OPERATOR IDENTITY GATEWAY
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--ab-muted)]">
            <Lock className="w-3.5 h-3.5 text-[var(--ab-positive)]" />
            TLS / IN-MEMORY TOKEN
          </span>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-10">
          <div className="font-mono text-[11px] tracking-[0.12em] text-[var(--ab-accent)] uppercase">
            Airbase v2.0 Access
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
            Sign in to the workstation
          </h2>
          <p className="mt-2 text-sm text-[var(--ab-muted)] leading-relaxed">
            Authenticate with your operator account to manage broker connections, strategies, and
            risk controls.
          </p>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              void withBusy("google", () =>
                signInWithPopup(
                  getFirebaseAuth(),
                  new GoogleAuthProvider(),
                  browserPopupRedirectResolver,
                ),
              )
            }
            className="mt-7 w-full h-11 rounded-md border border-[var(--ab-border)] bg-[var(--ab-shell)] hover:bg-[var(--ab-surface)] transition-colors flex items-center justify-center gap-3 text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            {busy === "google" ? "Connecting…" : "Continue with Google"}
          </button>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => {
                setShowEmail((v) => !v);
                setError("");
              }}
              className="text-xs text-[var(--ab-muted)] hover:text-[var(--ab-text)] transition-colors cursor-pointer"
            >
              {showEmail ? "Hide email sign-in" : "Use email and password instead"}
            </button>
          </div>

          {showEmail && (
            <form onSubmit={submitEmail} className="mt-5 grid gap-3">
              <div>
                <label htmlFor="ab-email" className="block text-xs font-medium text-[var(--ab-text-secondary)] mb-1.5">
                  Email address
                </label>
                <input
                  id="ab-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@domain.com"
                  className="ab-input w-full h-10 px-3 rounded-md text-sm"
                />
              </div>
              <div>
                <label htmlFor="ab-password" className="block text-xs font-medium text-[var(--ab-text-secondary)] mb-1.5">
                  Password
                </label>
                <input
                  id="ab-password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="ab-input w-full h-10 px-3 rounded-md text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy !== null}
                className="mt-1 w-full h-10 rounded-md bg-[var(--ab-accent)] hover:brightness-110 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                {busy === "email"
                  ? "Verifying…"
                  : mode === "signin"
                    ? "Sign in"
                    : "Create account"}
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "create" : "signin");
                  setError("");
                }}
                className="text-xs text-[var(--ab-accent)] hover:underline cursor-pointer"
              >
                {mode === "signin" ? "Need an account? Create one" : "Already registered? Sign in"}
              </button>
            </form>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-md border border-[var(--ab-negative)]/40 bg-[var(--ab-negative-soft)] text-xs text-[var(--ab-negative)] space-y-2"
            >
              <p>{error}</p>
              {errorCode === "auth/popup-blocked" && (
                <a
                  href={typeof window !== "undefined" ? window.location.href : "/"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline font-medium text-[var(--ab-text)]"
                >
                  Open in a new tab to sign in
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          <div className="mt-7 pt-5 border-t border-[var(--ab-border)] flex gap-2.5 text-[11px] text-[var(--ab-muted)] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[var(--ab-accent)] shrink-0 mt-0.5" />
            <span>
              Auth tokens remain in browser memory only. Broker credentials are never stored in
              localStorage and live trading requires explicit Risk Center confirmation.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ab-muted)]">
          <span>AIRBASE TRADER PRO</span>
          <span>v2.0.0</span>
        </div>
      </section>
    </main>
  );
}
