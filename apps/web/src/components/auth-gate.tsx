"use client";

import { useAirbaseAuth } from "@/components/auth-provider";
import { LoginPanel } from "@/components/login-panel";
import { WorkspaceShell } from "@/components/workspace-shell";

export function AuthGate() {
  const { user, configured, signOut } = useAirbaseAuth();

  if (!configured) {
    return (
      <main className="min-h-screen grid place-items-center p-6 bg-[var(--ab-canvas)]">
        <div className="ab-panel rounded-lg max-w-md w-full p-8">
          <div className="font-mono text-xs text-[var(--ab-accent)] uppercase tracking-wider">
            Initial Configuration
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold">Identity layer unavailable</h1>
          <p className="mt-3 text-sm text-[var(--ab-muted)] leading-relaxed">
            Firebase Web configuration could not be loaded from the applet configuration file.
          </p>
        </div>
      </main>
    );
  }

  return user ? <WorkspaceShell user={user} onSignOut={signOut} /> : <LoginPanel />;
}
