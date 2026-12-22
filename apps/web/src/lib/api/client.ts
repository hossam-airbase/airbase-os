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

/**
 * Thin authenticated API boundary. The Firebase ID token is obtained on demand,
 * sent only over TLS to the configured Airbase API, and never persisted by this client.
 */
export async function airbaseRequest<T>(
  user: User,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const origin = process.env.NEXT_PUBLIC_AIRBASE_API_URL;
  if (!origin) throw new AirbaseApiError("Airbase API origin is not configured.", 503, "API_NOT_CONFIGURED");
  if (!path.startsWith("/")) throw new Error("API paths must be absolute-path relative.");

  const token = await user.getIdToken();
  const response = await fetch(new URL(path, origin), {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
    credentials: "omit",
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new AirbaseApiError(body.error ?? "Airbase API request failed.", response.status, body.error);
  }
  return response.json() as Promise<T>;
}
