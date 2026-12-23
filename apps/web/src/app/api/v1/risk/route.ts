import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import { riskKillSwitches, riskPolicies, riskSafetyAuditEvents } from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { getOrInitRiskPolicy, isKillSwitchActive, recordAuditEvent } from "@airbase/server/db-helpers.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";

const PolicyUpdateSchema = z.object({
  accountId: z.string().min(1).max(128),
  environment: z.enum(["DEMO", "LIVE"]),
  maxRiskPerTradePct: z.number().min(0.05).max(5).optional(),
  maxDailyLossPct: z.number().min(0.2).max(20).optional(),
  maxPortfolioDrawdownPct: z.number().min(0.5).max(50).optional(),
  maxOpenPositions: z.number().int().min(1).max(50).optional(),
  maxInstrumentExposurePct: z.number().min(1).max(100).optional(),
  maxMarginUtilizationPct: z.number().min(5).max(95).optional(),
  maxSpreadPoints: z.number().min(0.00001).max(500).optional(),
  requireStopLoss: z.boolean().optional(),
  leverageCapCurrencies: z.number().int().min(1).max(200).optional(),
  leverageCapIndices: z.number().int().min(1).max(200).optional(),
  leverageCapCommodities: z.number().int().min(1).max(200).optional(),
  leverageCapShares: z.number().int().min(1).max(20).optional(),
  leverageCapCrypto: z.number().int().min(1).max(100).optional(),
  leverageCapBonds: z.number().int().min(1).max(200).optional(),
  leverageCapRates: z.number().int().min(1).max(200).optional(),
  liveConfirmed: z.boolean().optional(),
});

const KillSwitchSchema = z.object({
  accountId: z.string().min(1).max(128),
  environment: z.enum(["DEMO", "LIVE"]),
  active: z.boolean(),
  reason: z.string().min(2).max(500),
  flattenOpenPositions: z.boolean().optional(),
});

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const url = new URL(req.url);
  const env: "DEMO" | "LIVE" = url.searchParams.get("env")?.toUpperCase() === "LIVE" ? "LIVE" : "DEMO";
  const accountId = url.searchParams.get("accountId") ?? "DEFAULT";
  try {
    const [policy, killSwitch] = await Promise.all([
      getOrInitRiskPolicy(decoded.uid, accountId, env),
      isKillSwitchActive(accountId, env),
    ]);
    return NextResponse.json({ policy, killSwitch });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load risk policy." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = PolicyUpdateSchema.parse(await req.json());
    const current = await getOrInitRiskPolicy(decoded.uid, body.accountId, body.environment);

    await db
      .update(riskPolicies)
      .set({
        version: current.version + 1,
        ...(body.maxRiskPerTradePct !== undefined ? { maxRiskPerTradePct: String(body.maxRiskPerTradePct) } : {}),
        ...(body.maxDailyLossPct !== undefined ? { maxDailyLossPct: String(body.maxDailyLossPct) } : {}),
        ...(body.maxPortfolioDrawdownPct !== undefined ? { maxPortfolioDrawdownPct: String(body.maxPortfolioDrawdownPct) } : {}),
        ...(body.maxOpenPositions !== undefined ? { maxOpenPositions: body.maxOpenPositions } : {}),
        ...(body.maxInstrumentExposurePct !== undefined ? { maxInstrumentExposurePct: String(body.maxInstrumentExposurePct) } : {}),
        ...(body.maxMarginUtilizationPct !== undefined ? { maxMarginUtilizationPct: String(body.maxMarginUtilizationPct) } : {}),
        ...(body.maxSpreadPoints !== undefined ? { maxSpreadPoints: String(body.maxSpreadPoints) } : {}),
        ...(body.requireStopLoss !== undefined ? { requireStopLoss: body.requireStopLoss } : {}),
        ...(body.leverageCapCurrencies !== undefined ? { leverageCapCurrencies: body.leverageCapCurrencies } : {}),
        ...(body.leverageCapIndices !== undefined ? { leverageCapIndices: body.leverageCapIndices } : {}),
        ...(body.leverageCapCommodities !== undefined ? { leverageCapCommodities: body.leverageCapCommodities } : {}),
        ...(body.leverageCapShares !== undefined ? { leverageCapShares: body.leverageCapShares } : {}),
        ...(body.leverageCapCrypto !== undefined ? { leverageCapCrypto: body.leverageCapCrypto } : {}),
        ...(body.leverageCapBonds !== undefined ? { leverageCapBonds: body.leverageCapBonds } : {}),
        ...(body.leverageCapRates !== undefined ? { leverageCapRates: body.leverageCapRates } : {}),
        ...(body.liveConfirmed !== undefined ? { liveConfirmed: body.liveConfirmed } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(riskPolicies.userUid, decoded.uid),
          eq(riskPolicies.accountId, body.accountId),
          eq(riskPolicies.environment, body.environment),
        ),
      );

    await db.insert(riskSafetyAuditEvents).values({
      eventId: randomUUID(),
      accountId: body.accountId,
      environment: body.environment,
      eventType: "RISK_POLICY_UPDATED",
      actor: decoded.uid,
      reason: `Policy updated to v${current.version + 1}`,
      payload: body,
    });

    const updated = await getOrInitRiskPolicy(decoded.uid, body.accountId, body.environment);
    return NextResponse.json({ policy: updated });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_RISK_POLICY", details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Update failed." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = KillSwitchSchema.parse(await req.json());
    await db
      .insert(riskKillSwitches)
      .values({
        accountId: body.accountId,
        environment: body.environment,
        active: body.active,
        reason: body.reason,
        updatedAt: new Date(),
        updatedBy: decoded.uid,
      })
      .onConflictDoUpdate({
        target: [riskKillSwitches.accountId, riskKillSwitches.environment],
        set: {
          active: body.active,
          reason: body.reason,
          updatedAt: new Date(),
          updatedBy: decoded.uid,
        },
      });

    const closedDeals: Array<{ dealId: string; status: string }> = [];
    if (body.active && body.flattenOpenPositions) {
      const session = getBrokerSession(decoded.uid, body.environment);
      if (session) {
        const positions = await session.getPositions();
        for (const p of positions) {
          try {
            await session.closePosition(p.dealId, true);
            closedDeals.push({ dealId: p.dealId, status: "CLOSED" });
          } catch (err) {
            closedDeals.push({ dealId: p.dealId, status: err instanceof Error ? err.message : "FAILED" });
          }
        }
      }
    }

    await db.insert(riskSafetyAuditEvents).values({
      eventId: randomUUID(),
      accountId: body.accountId,
      environment: body.environment,
      eventType: body.active ? "KILL_SWITCH_ENGAGED" : "KILL_SWITCH_RELEASED",
      actor: decoded.uid,
      reason: body.reason,
      payload: { flattenOpenPositions: Boolean(body.flattenOpenPositions), closedDeals },
    });
    await recordAuditEvent({
      userUid: decoded.uid,
      accountId: body.accountId,
      environment: body.environment,
      eventType: body.active ? "KILL_SWITCH_ENGAGED" : "KILL_SWITCH_RELEASED",
      source: "RISK_ENGINE",
      payload: { reason: body.reason, closedDeals },
    });

    return NextResponse.json({
      killSwitch: { active: body.active, reason: body.reason },
      closedDeals,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_KILL_SWITCH_PAYLOAD" }, { status: 400 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Kill switch failed." }, { status: 500 });
  }
}
