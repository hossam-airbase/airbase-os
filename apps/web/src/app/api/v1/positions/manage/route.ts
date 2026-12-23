import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@db/index.ts";
import { positionActions, positionEvents } from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { getOrInitSettings, recordAuditEvent } from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import { evaluateOpenPosition } from "@airbase/apme/engine.ts";
import type { PositionHealthAssessment } from "@airbase/domain/types.ts";

const ManageSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("EVALUATE_ALL"),
    environment: z.enum(["DEMO", "LIVE"]),
    autoExecute: z.boolean().optional(),
  }),
  z.object({
    mode: z.literal("MODIFY_STOP"),
    environment: z.enum(["DEMO", "LIVE"]),
    dealId: z.string().min(1),
    epic: z.string().min(1),
    stopLevel: z.number().positive().nullable().optional(),
    profitLevel: z.number().positive().nullable().optional(),
    trailingStop: z.boolean().optional(),
  }),
  z.object({
    mode: z.literal("CLOSE"),
    environment: z.enum(["DEMO", "LIVE"]),
    dealId: z.string().min(1),
    epic: z.string().min(1),
    emergency: z.boolean().optional(),
  }),
]);

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const body = ManageSchema.parse(await req.json());
    const session = getBrokerSession(decoded.uid, body.environment);
    if (!session) {
      return NextResponse.json({ error: "BROKER_CONNECTION_REQUIRED" }, { status: 409 });
    }
    const accountId = session.getVerifiedAccountId() ?? session.getActiveAccountId() ?? "UNKNOWN";
    const settings = await getOrInitSettings(decoded.uid);

    if (body.mode === "MODIFY_STOP") {
      const result = await session.modifyPosition({
        dealId: body.dealId,
        stopLevel: body.stopLevel,
        profitLevel: body.profitLevel,
        trailingStop: body.trailingStop,
      });
      await db.insert(positionEvents).values({
        eventId: randomUUID(),
        accountId,
        environment: body.environment,
        instrument: body.epic,
        brokerDealId: body.dealId,
        sourceEventKey: `manual-mod-${result.dealReference}`,
        eventType: "STOP_LOSS_MODIFIED",
        payload: { stopLevel: body.stopLevel, profitLevel: body.profitLevel, confirmation: result.confirmation },
        occurredAt: new Date(),
      }).onConflictDoNothing();
      await recordAuditEvent({
        userUid: decoded.uid,
        accountId,
        environment: body.environment,
        eventType: "POSITION_MODIFIED",
        aggregateId: body.dealId,
        source: "OPERATOR_UI",
        payload: { epic: body.epic, stopLevel: body.stopLevel, profitLevel: body.profitLevel },
      });
      return NextResponse.json({ ok: true, result });
    }

    if (body.mode === "CLOSE") {
      const result = await session.closePosition(body.dealId, Boolean(body.emergency));
      await db.insert(positionEvents).values({
        eventId: randomUUID(),
        accountId,
        environment: body.environment,
        instrument: body.epic,
        brokerDealId: body.dealId,
        sourceEventKey: `manual-close-${result.dealReference}`,
        eventType: "POSITION_CLOSED",
        payload: { emergency: Boolean(body.emergency), confirmation: result.confirmation },
        occurredAt: new Date(),
      }).onConflictDoNothing();
      await recordAuditEvent({
        userUid: decoded.uid,
        accountId,
        environment: body.environment,
        eventType: body.emergency ? "EMERGENCY_CLOSE_EXECUTED" : "POSITION_CLOSED",
        aggregateId: body.dealId,
        source: "OPERATOR_UI",
        payload: { epic: body.epic, dealReference: result.dealReference },
      });
      return NextResponse.json({ ok: true, result });
    }

    // EVALUATE_ALL: Run APME across every live broker position
    const openPositions = await session.getPositions();
    const assessments: PositionHealthAssessment[] = [];
    const executedActions: Array<{ dealId: string; action: string; outcome: string }> = [];

    const canAutoMutate =
      Boolean(body.autoExecute) &&
      (settings.automationMode === "MANAGE" || settings.automationMode === "FULL_AUTO");

    for (const pos of openPositions) {
      const candles = await session.getHistoricalCandles(pos.epic, "MINUTE_15", 80).catch(() => []);
      const spread =
        pos.currentBid !== null && pos.currentAsk !== null
          ? Number((pos.currentAsk - pos.currentBid).toFixed(6))
          : null;
      const assessment = evaluateOpenPosition({
        position: pos,
        candles,
        currentSpread: spread,
      });
      assessments.push(assessment);

      let didExecute = false;
      let outcomeNote = "Advisory evaluation recorded.";

      if (canAutoMutate && assessment.recommendedAction !== "HOLD" && assessment.recommendedAction !== "NO_ACTION") {
        try {
          if (
            (assessment.recommendedAction === "MOVE_STOP" || assessment.recommendedAction === "TRAIL_STOP") &&
            assessment.proposedStopLevel !== null
          ) {
            await session.modifyPosition({ dealId: pos.dealId, stopLevel: assessment.proposedStopLevel });
            didExecute = true;
            outcomeNote = `Stop updated to ${assessment.proposedStopLevel}.`;
          } else if (
            assessment.recommendedAction === "CLOSE_POSITION" ||
            assessment.recommendedAction === "EMERGENCY_CLOSE"
          ) {
            await session.closePosition(pos.dealId, assessment.recommendedAction === "EMERGENCY_CLOSE");
            didExecute = true;
            outcomeNote = "Position closed via APME automated policy.";
          }
          if (didExecute) {
            executedActions.push({ dealId: pos.dealId, action: assessment.recommendedAction, outcome: outcomeNote });
          }
        } catch (err) {
          outcomeNote = `Execution skipped: ${err instanceof Error ? err.message : "Broker error"}`;
        }
      }

      await db.insert(positionActions).values({
        actionId: randomUUID(),
        accountId,
        environment: body.environment,
        brokerDealId: pos.dealId,
        instrument: pos.epic,
        recommendedAction: assessment.recommendedAction,
        executed: didExecute,
        source: "APME",
        marketRegime: assessment.regime,
        healthScore: String(assessment.score),
        confidence: String(assessment.confidence),
        rMultiple: assessment.rMultiple !== null ? String(assessment.rMultiple) : null,
        previousStop: pos.stopLevel !== null ? String(pos.stopLevel) : null,
        proposedStop: assessment.proposedStopLevel !== null ? String(assessment.proposedStopLevel) : null,
        evidence: assessment.evidence,
        policyVersion: assessment.policyVersion,
        outcomeNote,
      });
    }

    await recordAuditEvent({
      userUid: decoded.uid,
      accountId,
      environment: body.environment,
      eventType: "APME_CYCLE_COMPLETED",
      source: "APME",
      payload: {
        evaluatedCount: assessments.length,
        executedCount: executedActions.length,
        automationMode: settings.automationMode,
      },
    });

    return NextResponse.json({
      evaluatedAt: new Date().toISOString(),
      assessments,
      executedActions,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "INVALID_MANAGE_PAYLOAD", details: error.issues }, { status: 400 });
    }
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Position management failed." }, { status: 500 });
  }
}
