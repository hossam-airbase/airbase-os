"use client";

import type { User } from "firebase/auth";
import { WorkstationShell } from "@/components/workstation-shell";

export function WorkspaceShell({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => Promise<void>;
}) {
  return <WorkstationShell user={user} onSignOut={onSignOut} />;
}
