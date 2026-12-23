import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import { aiRequests, aiResponses } from "@db/schema.ts";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { recordAuditEvent } from "@airbase/server/db-helpers.ts";
import {
  getAiProviderStatus,
  runGeminiAdvisory,
  runOpenAiAdvisory,
} from "@airbase/ai/gateway.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import { candlesToMidBars } from "@airbase/quant/indicators.ts";
import { classifyMarketRegime } from "@airbase/quant/regime.ts";
import type { AiAdvisoryResponse } from "@airbase/domain/types.ts";

const AdvisorySchema = z.object({
  provider: z.enum(["gemini", "openai", "both"]).default("gemini"),
  environment: z.enum(["DEMO", "LIVE"]).default("DEMO"),
  taskType: z.enum(["REGIME_REVIEW", "POSITION_REVIEW", "THESIS_EVALUATION", "RISK_EXPLANATION", "POST_TRADE_REVIEW"]),
  epic: z.string().max(64).nullable().optional(),
  positionDealId: z.string().max(160).nullable().optional(),
  notes: z.string().max(800).optional(),
});

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    await syncAuthenticatedUser(decoded);
    const reqs = await db
      .select()
      .from(aiRequests)
      .where(eq(aiRequests.userUid, decoded.uid))
      .orderBy(desc(aiRequests.createdAt))
      .limit(20);
    const resps = await db
      .select()
      .from(aiResponses)
      .orderBy(desc(aiResponses.createdAt))
      .limit(40);
    const reqIds = new Set(reqs.map((r) => r.requestId));
    const filtered = resps.filter((r) => reqIds.has(r.requestId));

    const providerStatus = getAiProviderStatus();
    return NextResponse.json({
      providers: {
        gemini: { configured: providerStatus.geminiConfigured, model: "gemini-helium" },
        openai: { configured: providerStatus.openaiConfigured, model: "gpt-4o-mini" },
      },
      requests: reqs,
      responses: filtered,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load AI ledger." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const body = AdvisorySchema.parse(await req.json());
    await syncAuthenticatedUser(decoded);

    const session = getBrokerSession(decoded.uid, body.environment);
    const contextObj: Record<string, unknown> = {
      environment: body.environment,
      taskType: body.taskType,
      operatorNotes: body.notes ?? null,
      brokerConnected: Boolean(session),
    };

    if (session && body.epic) {
      const candles = await session.getHistoricalCandles(body.epic, "MINUTE_15", 80).catch(() => []);
      if (candles.length >= 40) {
        const bars = candlesToMidBars(candles);
        const last = candles[candles.length - 1];
        const spread = Number((last.closeAsk - last.closeBid).toFixed(6));
        contextObj.latestQuote = { bid: last.closeBid, ask: last.closeAsk, spread, isoTime: last.isoTime };
        contextObj.deterministicRegime = classifyMarketRegime(bars, spread);
      }
    }
    if (session && body.positionDealId) {
      const positions = await session.getPositions().catch(() => []);
      contextObj.position = positions.find((p) => p.dealId === body.positionDealId) ?? null;
    }

    const contextJson = JSON.stringify(contextObj);
    const providersToRun: Array<"gemini" | "openai"> =
      body.provider === "both" ? ["gemini", "openai"] : [body.provider];

    const outputs: AiAdvisoryResponse[] = [];
    const errors: Array<{ provider: string; error: string }> = [];

    for (const provider of providersToRun) {
      const requestId = randomUUID();
      const started = Date.now();
      try {
        const resp =
          provider === "gemini"
            ? await runGeminiAdvisory({
                instrument: body.epic ?? null,
                positionId: body.positionDealId ?? null,
                taskType: body.taskType,
                contextJson,
              })
            : await runOpenAiAdvisory({
                instrument: body.epic ?? null,
                positionId: body.positionDealId ?? null,
                taskType: body.taskType,
                contextJson,
              });

        await db.insert(aiRequests).values({
          requestId,
          userUid: decoded.uid,
          provider,
          model: resp.model,
          taskType: body.taskType,
          instrument: body.epic ?? null,
          positionDealId: body.positionDealId ?? null,
          status: "SUCCEEDED",
          latencyMs: resp.latencyMs,
        });
        await db.insert(aiResponses).values({
          responseId: resp.decisionId,
          requestId,
          provider,
          model: resp.model,
          action: resp.action,
          marketRegime: resp.marketRegime,
          confidence: String(resp.confidence),
          evidence: resp.evidence,
          riskAssessment: resp.riskAssessment,
          expiresAt: new Date(resp.expiresAt),
          rawPayload: resp as unknown as Record<string, unknown>,
        });
        outputs.push(resp);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Provider error.";
        await db.insert(aiRequests).values({
          requestId,
          userUid: decoded.uid,
          provider,
          model: provider === "gemini" ? "gemini-helium" : "gpt-4o-mini",
          taskType: body.taskType,
          instrument: body.epic ?? null,
          positionDealId: body.positionDealId ?? null,
          status: "FAILED",
          latencyMs: Date.now() - started,
          errorMessage: msg,
        });
        errors.push({ provider, error: msg });
      }
    }

    const disagreement =
      outputs.length === 2 &&
      (outputs[0].action !== outputs[1].action || outputs[0].marketRegime !== outputs[1].marketRegime);

    await recordAuditEvent({
      userUid: decoded.uid,
      environment: body.environment,
      eventType: "AI_ADVISORY_EXECUTED",
      source: "AI_GATEWAY",
      payload: { taskType: body.taskType, providers: providersToRun, succeeded: outputs.length, disagreement },
    });

    if (outputs.length === 0) {
      return NextResponse.json({ error: errors[0]?.error ?? "AI provider unavailable.", errors }, { status: 503 });
    }

    return NextResponse.json({ outputs, errors, disagreement });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_ADVISORY_REQUEST" }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "AI gateway error." }, { status: 500 });
  }
}
