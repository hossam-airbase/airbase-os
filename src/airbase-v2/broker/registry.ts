import type { BrokerEnvironment } from "../domain/types.ts";
import { CapitalComSession, type CapitalCredentials } from "./capital-adapter.ts";

interface RegistryEntry {
  session: CapitalComSession;
  lastUsedMs: number;
}

declare global {
  var _airbaseBrokerSessions: Map<string, RegistryEntry> | undefined;
}

const IDLE_TTL_MS = 30 * 60_000;

function store(): Map<string, RegistryEntry> {
  if (!global._airbaseBrokerSessions) {
    global._airbaseBrokerSessions = new Map();
  }
  return global._airbaseBrokerSessions;
}

function keyFor(userUid: string, env: BrokerEnvironment): string {
  return `${userUid}::${env}`;
}

export function setBrokerSession(
  userUid: string,
  environment: BrokerEnvironment,
  credentials: CapitalCredentials,
): CapitalComSession {
  const session = new CapitalComSession(environment, credentials);
  store().set(keyFor(userUid, environment), {
    session,
    lastUsedMs: Date.now(),
  });
  return session;
}

export function getBrokerSession(
  userUid: string,
  environment: BrokerEnvironment,
): CapitalComSession | null {
  const k = keyFor(userUid, environment);
  const entry = store().get(k);
  if (!entry) return null;
  if (Date.now() - entry.lastUsedMs > IDLE_TTL_MS) {
    void entry.session.logout();
    store().delete(k);
    return null;
  }
  entry.lastUsedMs = Date.now();
  return entry.session;
}

export async function removeBrokerSession(
  userUid: string,
  environment: BrokerEnvironment,
): Promise<void> {
  const k = keyFor(userUid, environment);
  const entry = store().get(k);
  if (entry) {
    store().delete(k);
    await entry.session.logout();
  }
}

export function listActiveEnvironments(userUid: string): BrokerEnvironment[] {
  const envs: BrokerEnvironment[] = [];
  if (getBrokerSession(userUid, "DEMO")) envs.push("DEMO");
  if (getBrokerSession(userUid, "LIVE")) envs.push("LIVE");
  return envs;
}
