import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import { strategies, strategyDeployments, strategyVersions } from "@db/schema.ts";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { ensureBuiltinStrategies, recordAuditEvent } from "@airbase/server/db-helpers.ts";

const UpdateStrategySchema = z.object({
  strategyId: z.string().uuid(),
  lifecycleStage: z.enum([
    "RESEARCH",
    "BACKTESTED",
    "VALIDATED",
    "DEMO",
    "SHADOW",
    "LIVE_PILOT",
    "PRODUCTION",
    "SUSPENDED",
  ]).optional(),
  parameters: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).optional(),
  exitPolicy: z.string().max(64).optional(),
});

const DeploySchema = z.object({
  strategyId: z.string().uuid(),
  accountId: z.string().min(1).max(128),
  environment: z.enum(["DEMO", "LIVE"]),
  epics: z.array(z.string().max(64)).min(1).max(20),
  resolution: z.enum(["MINUTE", "MINUTE_5", "MINUTE_15", "MINUTE_30", "HOUR", "HOUR_4", "DAY"]),
  riskBudgetPct: z.number().min(0.05).max(2),
  enabled: z.boolean(),
});

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    await syncAuthenticatedUser(decoded);
    const list = await ensureBuiltinStrategies(decoded.uid);
    const versions = await db.select().from(strategyVersions);
    const deployments = await db.select().from(strategyDeployments);
    const strategyIds = new Set(list.map((s) => s.strategyId));

    const enriched = list.map((s) => ({
      ...s,
      versions: versions.filter((v) => v.strategyId === s.strategyId).sort((a, b) => b.version - a.version),
      deployments: deployments.filter((d) => d.strategyId === s.strategyId && strategyIds.has(d.strategyId)),
    }));
    return NextResponse.json({ strategies: enriched });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load strategies." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = UpdateStrategySchema.parse(await req.json());
    const [existing] = await db.select().from(strategies).where(eq(strategies.strategyId, body.strategyId));
    if (!existing || existing.userUid !== decoded.uid) {
      return NextResponse.json({ error: "STRATEGY_NOT_FOUND" }, { status: 404 });
    }

    const nextVersion = body.parameters ? existing.activeVersion + 1 : existing.activeVersion;
    await db
      .update(strategies)
      .set({
        lifecycleStage: body.lifecycleStage ?? existing.lifecycleStage,
        activeVersion: nextVersion,
        updatedAt: new Date(),
      })
      .where(eq(strategies.strategyId, body.strategyId));

    if (body.parameters) {
      await db.insert(strategyVersions).values({
        versionId: randomUUID(),
        strategyId: body.strategyId,
        version: nextVersion,
        allowedRegimes: [],
        parameters: body.parameters,
        exitPolicy: body.exitPolicy ?? "ATR_ADAPTIVE",
      });
    }

    await recordAuditEvent({
      userUid: decoded.uid,
      eventType: "STRATEGY_UPDATED",
      aggregateId: body.strategyId,
      source: "STRATEGY_STUDIO",
      payload: { lifecycleStage: body.lifecycleStage, version: nextVersion },
    });

    return NextResponse.json({ ok: true, activeVersion: nextVersion });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_STRATEGY_UPDATE" }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Update failed." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = DeploySchema.parse(await req.json());
    const [existing] = await db.select().from(strategies).where(eq(strategies.strategyId, body.strategyId));
    if (!existing || existing.userUid !== decoded.uid) {
      return NextResponse.json({ error: "STRATEGY_NOT_FOUND" }, { status: 404 });
    }
    const deploymentId = randomUUID();
    await db.insert(strategyDeployments).values({
      deploymentId,
      strategyId: body.strategyId,
      accountId: body.accountId,
      environment: body.environment,
      epics: body.epics,
      resolution: body.resolution,
      riskBudgetPct: String(body.riskBudgetPct),
      enabled: body.enabled,
      updatedAt: new Date(),
    });
    await recordAuditEvent({
      userUid: decoded.uid,
      accountId: body.accountId,
      environment: body.environment,
      eventType: "STRATEGY_DEPLOYMENT_CREATED",
      aggregateId: deploymentId,
      source: "STRATEGY_STUDIO",
      payload: body,
    });
    return NextResponse.json({ deploymentId, ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_DEPLOYMENT_PAYLOAD" }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Deployment failed." }, { status: 500 });
  }
}
