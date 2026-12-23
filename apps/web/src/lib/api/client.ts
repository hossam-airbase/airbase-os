import type { User } from "firebase/auth";

export class AirbaseApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "AirbaseApiError";
  }
}

export type AirbaseIdentity = {
  authenticated: true;
  subject: string;
  issuer: string;
  auth_time: number;
  authorization: "not_evaluated";
};

/**
 * Sends a short-lived Firebase ID token to the same-origin Next.js API proxy.
 * The proxy forwards to the private AIRBASE_API_ORIGIN server-side. No token is
 * persisted, no cross-origin destination is accepted, and redirects are rejected.
 */
export async function airbaseRequest<T>(
  user: User,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!path.startsWith("/api/v1/") || path.startsWith("//")) {
    throw new Error("Airbase API paths must be same-origin /api/v1 paths.");
  }

  const token = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "same-origin",
    });
  } catch {
    throw new AirbaseApiError(
      "Airbase API is unavailable or the secure proxy is not configured.",
      503,
      "API_UNAVAILABLE",
    );
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new AirbaseApiError(
      body.error ?? "Airbase API request failed.",
      response.status,
      body.error,
    );
  }
  return response.json() as Promise<T>;
}

export function verifyBackendIdentity(user: User): Promise<AirbaseIdentity> {
  return airbaseRequest<AirbaseIdentity>(user, "/api/v1/identity/me");
}
