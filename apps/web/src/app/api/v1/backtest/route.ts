import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@db/index.ts";
import { backtestRuns } from "@db/schema.ts";
import { verifyBearerRequest, syncAuthenticatedUser } from "@airbase/server/auth.ts";
import { recordAuditEvent } from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import { runBacktest } from "@airbase/quant/backtest.ts";

const RunSchema = z.object({
  environment: z.enum(["DEMO", "LIVE"]),
  strategyCode: z.string().min(2).max(64),
  epic: z.string().min(1).max(64),
  resolution: z.enum(["MINUTE", "MINUTE_5", "MINUTE_15", "MINUTE_30", "HOUR", "HOUR_4", "DAY"]),
  barCount: z.number().int().min(80).max(1000).default(300),
  initialEquity: z.number().min(100).max(10_000_000).default(10000),
  riskPerTradePct: z.number().min(0.05).max(5).default(0.5),
  spreadPoints: z.number().min(0).default(0.0002),
  slippagePoints: z.number().min(0).default(0.00005),
  commissionPerUnit: z.number().min(0).default(0),
  useBreakEvenAtR: z.number().min(0.5).max(5).optional(),
  maxHoldingBars: z.number().int().min(5).max(500).optional(),
  barOrderingMode: z.enum(["ADAPTIVE", "CONSERVATIVE_SL_FIRST", "O_L_H_C", "O_H_L_C"]).optional(),
  latencyMs: z.number().int().min(0).max(60000).optional(),
  probSlippage: z.number().min(0).max(1).optional(),
  probFillOnLimit: z.number().min(0).max(1).optional(),
});

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    await syncAuthenticatedUser(decoded);
    const runs = await db
      .select()
      .from(backtestRuns)
      .where(eq(backtestRuns.userUid, decoded.uid))
      .orderBy(desc(backtestRuns.createdAt))
      .limit(25);
    return NextResponse.json({ runs });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load backtest runs." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  try {
    const body = RunSchema.parse(await req.json());
    await syncAuthenticatedUser(decoded);

    const session = getBrokerSession(decoded.uid, body.environment);
    if (!session) {
      return NextResponse.json(
        { error: "Connect your Capital.com account first. Backtests run exclusively on real broker candle history." },
        { status: 409 },
      );
    }

    const candles = await session.getHistoricalCandles(body.epic, body.resolution, body.barCount);
    const result = runBacktest(candles, {
      epic: body.epic,
      strategyCode: body.strategyCode,
      initialEquity: body.initialEquity,
      riskPerTradePct: body.riskPerTradePct,
      spreadPoints: body.spreadPoints,
      slippagePoints: body.slippagePoints,
      commissionPerUnit: body.commissionPerUnit,
      useBreakEvenAtR: body.useBreakEvenAtR,
      maxHoldingBars: body.maxHoldingBars,
      barOrderingMode: body.barOrderingMode,
      latencyMs: body.latencyMs,
      probSlippage: body.probSlippage,
      probFillOnLimit: body.probFillOnLimit,
    });

    const runId = randomUUID();
    await db.insert(backtestRuns).values({
      runId,
      userUid: decoded.uid,
      strategyCode: body.strategyCode,
      epic: body.epic,
      resolution: body.resolution,
      barCount: result.barCount,
      fromTime: result.fromTime ? new Date(result.fromTime) : null,
      toTime: result.toTime ? new Date(result.toTime) : null,
      spreadPoints: String(body.spreadPoints),
      slippagePoints: String(body.slippagePoints),
      initialEquity: String(result.initialEquity),
      finalEquity: String(result.finalEquity),
      totalTrades: result.totalTrades,
      winRate: String(result.winRate),
      profitFactor: result.profitFactor !== null ? String(result.profitFactor) : null,
      expectancy: String(result.expectancy),
      sharpeRatio: result.sharpeRatio !== null ? String(result.sharpeRatio) : null,
      sortinoRatio: result.sortinoRatio !== null ? String(result.sortinoRatio) : null,
      calmarRatio: result.calmarRatio !== null ? String(result.calmarRatio) : null,
      maxDrawdownPct: String(result.maxDrawdownPct),
      metrics: {
        netProfit: result.netProfit,
        totalReturnPct: result.totalReturnPct,
        walkForward: result.walkForward,
        monteCarlo: result.monteCarlo,
        avgMaeR: result.avgMaeR,
        avgMfeR: result.avgMfeR,
        maxConsecutiveLosses: result.maxConsecutiveLosses,
        simulationHash: result.simulation.deterministicHash,
        eventsProcessed: result.simulation.eventsProcessed,
        orderEventsCount: result.simulation.orderEventsCount,
        ocoCancellations: result.simulation.ocoCancellations,
        latencyQueueReleases: result.simulation.latencyQueueReleases,
      },
      parameters: {
        riskPerTradePct: body.riskPerTradePct,
        spreadPoints: body.spreadPoints,
        slippagePoints: body.slippagePoints,
        useBreakEvenAtR: body.useBreakEvenAtR ?? 0,
        barOrderingMode: result.simulation.barOrderingMode,
        latencyMs: result.simulation.latencyMs,
        probSlippage: result.simulation.probSlippage,
        probFillOnLimit: result.simulation.probFillOnLimit,
      },
    });

    await recordAuditEvent({
      userUid: decoded.uid,
      environment: body.environment,
      eventType: "BACKTEST_COMPLETED",
      aggregateId: runId,
      source: "RESEARCH_LAB",
      payload: {
        epic: body.epic,
        strategyCode: body.strategyCode,
        bars: result.barCount,
        totalTrades: result.totalTrades,
        simulationHash: result.simulation.deterministicHash,
        barOrderingMode: result.simulation.barOrderingMode,
        latencyMs: result.simulation.latencyMs,
      },
    });

    return NextResponse.json({ runId, result });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "INVALID_BACKTEST_PARAMS", details: error.issues }, { status: 400 });
    if (error instanceof CapitalBrokerError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Backtest failed." }, { status: 500 });
  }
}
