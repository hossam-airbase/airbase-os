import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import { brokerAccounts } from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { recordAuditEvent, updateSettings } from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession, removeBrokerSession } from "@airbase/broker/registry.ts";

function parseEnv(url: string): "DEMO" | "LIVE" {
  const raw = new URL(url).searchParams.get("env")?.toUpperCase();
  return raw === "LIVE" ? "LIVE" : "DEMO";
}

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const env = parseEnv(req.url);
  const session = getBrokerSession(decoded.uid, env);
  if (!session) {
    return NextResponse.json({ connected: false, environment: env, accounts: [], verifiedAccountId: null });
  }
  try {
    const accounts = await session.discoverAccounts();
    return NextResponse.json({
      connected: true,
      environment: env,
      accounts,
      brokerActiveAccountId: session.getActiveAccountId(),
      verifiedAccountId: session.getVerifiedAccountId(),
      hedgingMode: session.getHedgingMode(),
    });
  } catch (error) {
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "Account discovery failed." }, { status: 500 });
  }
}

const ActivateSchema = z.object({
  environment: z.enum(["DEMO", "LIVE"]),
  accountId: z.string().min(1).max(128),
  hedgingMode: z.boolean().optional(),
});

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = ActivateSchema.parse(await req.json());
    const session = getBrokerSession(decoded.uid, body.environment);
    if (!session) {
      return NextResponse.json({ error: "BROKER_CONNECTION_REQUIRED" }, { status: 409 });
    }
    const verified = await session.activateAccount(body.accountId);
    if (typeof body.hedgingMode === "boolean") {
      verified.hedgingMode = await session.setHedgingMode(body.hedgingMode);
    }

    await db
      .update(brokerAccounts)
      .set({ isActiveSelection: false })
      .where(and(eq(brokerAccounts.userUid, decoded.uid), eq(brokerAccounts.environment, body.environment)));

    await db
      .update(brokerAccounts)
      .set({
        isActiveSelection: true,
        hedgingMode: verified.hedgingMode,
        balance: String(verified.balance),
        equity: String(verified.equity),
        availableFunds: String(verified.available),
        marginUsed: String(verified.deposit),
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(brokerAccounts.userUid, decoded.uid),
          eq(brokerAccounts.environment, body.environment),
          eq(brokerAccounts.accountId, verified.accountId),
        ),
      );

    await updateSettings(decoded.uid, {
      activeEnvironment: body.environment,
      activeAccountId: verified.accountId,
    });
    await recordAuditEvent({
      userUid: decoded.uid,
      accountId: verified.accountId,
      environment: body.environment,
      eventType: "BROKER_ACCOUNT_ACTIVATED",
      source: "CAPITAL_COM_ADAPTER",
      payload: { hedgingMode: verified.hedgingMode, currency: verified.currency },
    });

    return NextResponse.json({ verifiedActive: true, account: verified });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_ACCOUNT_SELECTION" }, { status: 400 });
    }
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "Account activation failed." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const env = parseEnv(req.url);
  await removeBrokerSession(decoded.uid, env);
  await recordAuditEvent({
    userUid: decoded.uid,
    environment: env,
    eventType: "BROKER_DISCONNECTED",
    source: "OPERATOR_UI",
  });
  return NextResponse.json({ disconnected: true, environment: env });
}
