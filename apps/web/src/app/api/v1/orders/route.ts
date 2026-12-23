import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import {
  orderLifecycleEvents,
  orderLifecycleHeads,
  orders as ordersTable,
  riskDispatchFences,
  riskExposureReservations,
  riskSafetyAuditEvents,
  tradeDecisions,
} from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import {
  getOrInitRiskPolicy,
  getOrInitSettings,
  isKillSwitchActive,
  recordAuditEvent,
} from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import { evaluatePreTradeRisk } from "@airbase/risk/engine.ts";
import type { AutomationMode } from "@airbase/domain/types.ts";

const OrderSchema = z.object({
  environment: z.enum(["DEMO", "LIVE"]),
  epic: z.string().min(1).max(64),
  direction: z.enum(["BUY", "SELL"]),
  size: z.number().positive(),
  stopLevel: z.number().positive().nullable().optional(),
  profitLevel: z.number().positive().nullable().optional(),
  guaranteedStop: z.boolean().optional(),
  trailingStop: z.boolean().optional(),
  idempotencyKey: z.string().uuid().optional(),
  isAutomated: z.boolean().optional(),
  thesis: z.string().max(600).optional(),
  strategyId: z.string().uuid().nullable().optional(),
});

function roundPrice(value: number | null | undefined, precision: number | null): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const digits =
    typeof precision === "number" && precision >= 0 && precision <= 6 ? precision : 5;
  return Number(value.toFixed(digits));
}

function roundSize(value: number, increment: number | null): number {
  if (!Number.isFinite(value) || value <= 0) return value;
  const inc = increment && increment > 0 ? increment : 0.01;
  const steps = Math.floor(value / inc + 1e-12);
  const precision = Math.max(0, (inc.toString().split(".")[1] || "").length);
  return Number(Math.max(inc, steps * inc).toFixed(precision));
}

async function appendLifecycle(
  orderId: string,
  seq: number,
  fromState: string | null,
  toState: string,
  reason: string,
  correlationId: string,
  payload: Record<string, unknown> = {},
) {
  await db.insert(orderLifecycleEvents).values({
    eventId: randomUUID(),
    orderId,
    sequence: seq,
    fromState,
    toState,
    reason,
    correlationId,
    payload,
  });
  await db
    .insert(orderLifecycleHeads)
    .values({ orderId, currentState: toState, sequence: seq, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: orderLifecycleHeads.orderId,
      set: { currentState: toState, sequence: seq, updatedAt: new Date() },
    });
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const body = OrderSchema.parse(await req.json());
    const session = getBrokerSession(decoded.uid, body.environment);
    if (!session) {
      return NextResponse.json(
        { error: "Broker session is disconnected. Reconnect Capital.com in Broker Control." },
        { status: 409 },
      );
    }

    const accounts = await session.discoverAccounts();
    const openPositions = await session.getPositions();
    const market = await session.getMarketDetail(body.epic);
    const settings = await getOrInitSettings(decoded.uid);

    const activeId = session.getVerifiedAccountId() ?? session.getActiveAccountId();
    const account = accounts.find((a) => a.accountId === activeId) ?? accounts[0];
    if (!account) {
      return NextResponse.json({ error: "ACTIVE_ACCOUNT_REQUIRED" }, { status: 409 });
    }

    const normalizedSize = roundSize(body.size, market.sizeIncrement);
    const normalizedStop = roundPrice(body.stopLevel ?? null, market.pricePrecision);
    const normalizedProfit = roundPrice(body.profitLevel ?? null, market.pricePrecision);

    const policy = await getOrInitRiskPolicy(decoded.uid, account.accountId, body.environment);
    const kill = await isKillSwitchActive(account.accountId, body.environment);
    const entryPrice =
      body.direction === "BUY" ? (market.ask ?? market.bid ?? 0) : (market.bid ?? market.ask ?? 0);

    const risk = evaluatePreTradeRisk({
      environment: body.environment,
      automationMode: settings.automationMode as AutomationMode,
      isAutomated: Boolean(body.isAutomated),
      killSwitchActive: kill.active,
      account,
      openPositions,
      instrument: market,
      direction: body.direction,
      size: normalizedSize,
      entryPrice,
      stopLevel: normalizedStop,
      limitLevel: normalizedProfit,
      currentSpread: market.spread,
      dailyPnl: account.profitLoss,
      peakEquity: account.equity,
      policy,
      source: body.isAutomated ? "STRATEGY" : "MANUAL",
    });

    const orderId = randomUUID();
    const commandId = randomUUID();
    const idempotencyKey = body.idempotencyKey ?? randomUUID();
    const decisionId = randomUUID();

    await db.insert(tradeDecisions).values({
      decisionId,
      accountId: account.accountId,
      environment: body.environment,
      strategyId: body.strategyId ?? null,
      instrument: body.epic,
      direction: body.direction,
      riskApproved: risk.approved,
      rationale: risk.approved
        ? body.thesis || "Approved by deterministic Layer A Risk Engine."
        : risk.reasons.join(" | "),
      payload: {
        metrics: risk.metrics,
        warnings: risk.warnings,
        positionModeEffect: risk.positionModeEffect,
      },
    });

    if (!risk.approved) {
      await db.insert(ordersTable).values({
        orderId,
        clientOrderId: idempotencyKey,
        commandId,
        accountId: account.accountId,
        environment: body.environment,
        instrument: body.epic,
        direction: body.direction,
        orderType: "MARKET",
        orderKind: "ENTRY",
        quantity: String(normalizedSize),
        requestedPrice: String(entryPrice),
        stopLevel: normalizedStop != null ? String(normalizedStop) : null,
        limitLevel: normalizedProfit != null ? String(normalizedProfit) : null,
        strategyId: body.strategyId ?? null,
        decisionId,
        status: "REJECTED",
        rejectionReason: risk.reasons.join("; "),
        createdBy: decoded.uid,
      });
      await appendLifecycle(orderId, 1, null, "CREATED", "Order intent created", commandId);
      await appendLifecycle(
        orderId,
        2,
        "CREATED",
        "VALIDATING",
        "Deterministic risk validation",
        commandId,
      );
      await appendLifecycle(orderId, 3, "VALIDATING", "REJECTED", risk.reasons.join("; "), commandId);
      await db.insert(riskSafetyAuditEvents).values({
        eventId: randomUUID(),
        accountId: account.accountId,
        environment: body.environment,
        eventType: "ORDER_RISK_REJECTED",
        actor: decoded.uid,
        reason: risk.reasons.join("; "),
        payload: { epic: body.epic, direction: body.direction, size: normalizedSize, metrics: risk.metrics },
      });
      return NextResponse.json({ approved: false, orderId, risk }, { status: 422 });
    }

    const reservationId = randomUUID();
    await db
      .insert(riskDispatchFences)
      .values({
        accountId: account.accountId,
        environment: body.environment,
        idempotencyKey,
        decision: "AUTHORIZED",
        reason: "Risk policy passed",
      })
      .onConflictDoNothing();

    await db
      .insert(riskExposureReservations)
      .values({
        reservationId,
        accountId: account.accountId,
        environment: body.environment,
        instrument: body.epic,
        idempotencyKey,
        orderId,
        notional: String(Math.max(0.01, risk.metrics.notionalValue)),
        status: "SUBMITTING",
        expiresAt: new Date(Date.now() + 2 * 60_000),
      })
      .onConflictDoNothing();

    await db.insert(ordersTable).values({
      orderId,
      clientOrderId: idempotencyKey,
      commandId,
      accountId: account.accountId,
      environment: body.environment,
      instrument: body.epic,
      direction: body.direction,
      orderType: "MARKET",
      orderKind: "ENTRY",
      quantity: String(normalizedSize),
      requestedPrice: String(entryPrice),
      stopLevel: normalizedStop != null ? String(normalizedStop) : null,
      limitLevel: normalizedProfit != null ? String(normalizedProfit) : null,
      strategyId: body.strategyId ?? null,
      decisionId,
      status: "SUBMITTING",
      createdBy: decoded.uid,
    });
    await appendLifecycle(orderId, 1, null, "CREATED", "Order intent created", commandId);
    await appendLifecycle(orderId, 2, "CREATED", "VALIDATING", "Risk policy validated", commandId);
    await appendLifecycle(orderId, 3, "VALIDATING", "SUBMITTING", "Dispatching to Capital.com", commandId);

    try {
      const exec = await session.openPosition({
        epic: body.epic,
        direction: body.direction,
        size: normalizedSize,
        stopLevel: normalizedStop,
        profitLevel: normalizedProfit,
        guaranteedStop: body.guaranteedStop,
        trailingStop: body.trailingStop,
      });

      const dealStatus = String(exec.confirmation.dealStatus ?? "ACCEPTED").toUpperCase();
      const dealId = typeof exec.confirmation.dealId === "string" ? exec.confirmation.dealId : null;
      const rejectReason =
        typeof exec.confirmation.reason === "string" ? exec.confirmation.reason : null;
      const finalState = dealStatus === "ACCEPTED" ? "FILLED" : "REJECTED";

      await db
        .update(ordersTable)
        .set({
          status: finalState,
          brokerDealReference: exec.dealReference,
          brokerDealId: dealId,
          rejectionReason: finalState === "REJECTED" ? (rejectReason ?? dealStatus) : null,
          updatedAt: new Date(),
        })
        .where(eq(ordersTable.orderId, orderId));

      await db
        .update(riskExposureReservations)
        .set({ status: finalState === "FILLED" ? "COMMITTED" : "RELEASED" })
        .where(eq(riskExposureReservations.reservationId, reservationId));

      await appendLifecycle(
        orderId,
        4,
        "SUBMITTING",
        finalState,
        finalState === "FILLED"
          ? `Broker confirmation: ${dealStatus}`
          : `Broker rejected: ${rejectReason ?? dealStatus}`,
        commandId,
        { dealReference: exec.dealReference, dealId, confirmation: exec.confirmation },
      );

      await recordAuditEvent({
        userUid: decoded.uid,
        accountId: account.accountId,
        environment: body.environment,
        eventType: finalState === "FILLED" ? "ORDER_FILLED" : "ORDER_BROKER_REJECTED",
        aggregateId: orderId,
        source: "OMS_EMS",
        correlationId: commandId,
        payload: {
          epic: body.epic,
          direction: body.direction,
          size: normalizedSize,
          stopLevel: normalizedStop,
          profitLevel: normalizedProfit,
          dealReference: exec.dealReference,
          dealId,
          rejectReason,
        },
      });

      return NextResponse.json({
        approved: finalState === "FILLED",
        orderId,
        state: finalState,
        dealReference: exec.dealReference,
        dealId,
        error:
          finalState === "REJECTED"
            ? `Capital.com rejected the order: ${rejectReason ?? dealStatus}`
            : undefined,
        confirmation: exec.confirmation,
        risk,
      });
    } catch (brokerErr) {
      const reason = brokerErr instanceof Error ? brokerErr.message : "Uncertain broker outcome";
      await db
        .update(ordersTable)
        .set({ status: "RECONCILING", rejectionReason: reason, updatedAt: new Date() })
        .where(eq(ordersTable.orderId, orderId));
      await appendLifecycle(orderId, 4, "SUBMITTING", "UNKNOWN", reason, commandId);
      await appendLifecycle(
        orderId,
        5,
        "UNKNOWN",
        "RECONCILING",
        "Reconciliation required before retry",
        commandId,
      );
      await recordAuditEvent({
        userUid: decoded.uid,
        accountId: account.accountId,
        environment: body.environment,
        eventType: "ORDER_OUTCOME_UNKNOWN",
        aggregateId: orderId,
        source: "OMS_EMS",
        correlationId: commandId,
        payload: { reason, epic: body.epic },
      });
      return NextResponse.json(
        {
          approved: false,
          orderId,
          state: "RECONCILING",
          error: `${reason} — Order entered RECONCILING state; refresh positions before retrying.`,
          code: brokerErr instanceof CapitalBrokerError ? brokerErr.code : "OUTCOME_UNKNOWN",
        },
        { status: 502 },
      );
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "INVALID_ORDER_PAYLOAD", details: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Order failed." },
      { status: 500 },
    );
  }
}
