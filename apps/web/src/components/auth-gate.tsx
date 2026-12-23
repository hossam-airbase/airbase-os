"use client";

import { useAirbaseAuth } from "@/components/auth-provider";
import { LoginPanel } from "@/components/login-panel";
import { WorkspaceShell } from "@/components/workspace-shell";

export function AuthGate() {
  const { user, loading, configured, signOut } = useAirbaseAuth();

  if (!configured) {
    return (
      <main className="setup-screen">
        <div className="setup-card">
          <span className="eyebrow">AIRBASE / INITIAL SETUP</span>
          <div className="brand-mark">A</div>
          <h1>Connect the identity layer</h1>
          <p>Firebase Web App configuration is not present. Add the public NEXT_PUBLIC_FIREBASE_* values from the Airbase OS Development project to the web environment.</p>
          <p className="muted">No credentials are requested here. Never place Firebase Admin keys, broker credentials or private secrets in browser configuration.</p>
        </div>
      </main>
    );
  }

  if (loading) {
    return <main className="loading-screen"><span className="loader" aria-label="Checking sign-in state" /><span>SECURE SESSION CHECK</span></main>;
  }

  return user
    ? <WorkspaceShell user={user} onSignOut={signOut} />
    : <LoginPanel />;
}
