import { NextResponse } from "next/server";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { getOrInitSettings } from "@airbase/server/db-helpers.ts";
import { listActiveEnvironments } from "@airbase/broker/registry.ts";
import { getAiProviderStatus } from "@airbase/ai/gateway.ts";
import { isVaultPersistenceConfigured } from "@airbase/broker/vault.ts";

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  }
  try {
    const user = await syncAuthenticatedUser(decoded);
    const settings = await getOrInitSettings(user.uid);
    return NextResponse.json({
      authenticated: true,
      version: "2.0.0",
      user,
      settings,
      connectedEnvironments: listActiveEnvironments(user.uid),
      aiProviders: getAiProviderStatus(),
      vaultPersistenceEnabled: isVaultPersistenceConfigured(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error." },
      { status: 500 },
    );
  }
}
