import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { getOrInitSettings, recordAuditEvent, updateSettings } from "@airbase/server/db-helpers.ts";

const PatchSchema = z.object({
  automationMode: z.enum(["OFF", "MONITOR", "MANAGE", "FULL_AUTO"]).optional(),
  activeEnvironment: z.enum(["DEMO", "LIVE"]).optional(),
  activeAccountId: z.string().max(128).nullable().optional(),
  theme: z.enum(["dark", "light"]).optional(),
  density: z.enum(["focused", "command"]).optional(),
  defaultEpic: z.string().max(64).nullable().optional(),
  watchlistEpics: z.array(z.string().max(64)).max(40).optional(),
});

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    await syncAuthenticatedUser(decoded);
    const settings = await getOrInitSettings(decoded.uid);
    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Database error." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = PatchSchema.parse(await req.json());
    await syncAuthenticatedUser(decoded);
    const updated = await updateSettings(decoded.uid, body);
    await recordAuditEvent({
      userUid: decoded.uid,
      accountId: updated.activeAccountId,
      environment: updated.activeEnvironment as "DEMO" | "LIVE",
      eventType: "SETTINGS_UPDATED",
      source: "OPERATOR_UI",
      payload: body,
    });
    return NextResponse.json({ settings: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_SETTINGS_PAYLOAD", details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Update failed." }, { status: 500 });
  }
}
