import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@db/index.ts";
import {
  orders as ordersTable,
  positionActions,
  strategies,
  strategyDeployments,
  tradeDecisions,
} from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import {
  getOrInitRiskPolicy,
  getOrInitSettings,
  isKillSwitchActive,
  recordAuditEvent,
} from "@airbase/server/db-helpers.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import { evaluateOpenPosition } from "@airbase/apme/engine.ts";
import { candlesToMidBars } from "@airbase/quant/indicators.ts";
import { evaluateStrategyAtBar } from "@airbase/quant/strategies.ts";
import { calculatePositionSize, evaluatePreTradeRisk } from "@airbase/risk/engine.ts";
import type { AutomationMode, CandleResolution } from "@airbase/domain/types.ts";

function roundPrice(value: number, precision: number | null): number {
  const digits = typeof precision === "number" && precision >= 0 && precision <= 6 ? precision : 5;
  return Number(value.toFixed(digits));
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { environment?: string };
    const environment: "DEMO" | "LIVE" =
      body.environment?.toUpperCase() === "LIVE" ? "LIVE" : "DEMO";

    const settings = await getOrInitSettings(decoded.uid);
    const mode = settings.automationMode as AutomationMode;

    if (mode === "OFF") {
      return NextResponse.json({
        mode,
        ran: false,
        reason: "Automation mode is OFF.",
        checkedDeployments: 0,
        signalsFound: 0,
        ordersSubmitted: 0,
        apmeActionsExecuted: 0,
      });
    }

    const session = getBrokerSession(decoded.uid, environment);
    if (!session) {
      return NextResponse.json({
        mode,
        ran: false,
        reason: "Capital.com session is not connected.",
        checkedDeployments: 0,
        signalsFound: 0,
        ordersSubmitted: 0,
        apmeActionsExecuted: 0,
      });
    }

    const accounts = await session.discoverAccounts();
    const activeId = session.getVerifiedAccountId() ?? session.getActiveAccountId();
    const account = accounts.find((a) => a.accountId === activeId) ?? accounts[0];
    if (!account) {
      return NextResponse.json({ mode, ran: false, reason: "No active account." });
    }

    const openPositions = await session.getPositions();
    const policy = await getOrInitRiskPolicy(decoded.uid, account.accountId, environment);
    const kill = await isKillSwitchActive(account.accountId, environment);

    let apmeActionsExecuted = 0;
    const notes: string[] = [];

    // 1. APME cycle on open positions when MANAGE or FULL_AUTO
    if (mode === "MANAGE" || mode === "FULL_AUTO") {
      for (const pos of openPositions) {
        const candles = await session.getHistoricalCandles(pos.epic, "MINUTE_15", 80).catch(() => []);
        const spread =
          pos.currentBid !== null && pos.currentAsk !== null
            ? Number((pos.currentAsk - pos.currentBid).toFixed(6))
            : null;
        const a = evaluateOpenPosition({ position: pos, candles, currentSpread: spread });
        let executed = false;
        let note = "Advisory evaluation";
        if (
          (a.recommendedAction === "MOVE_STOP" || a.recommendedAction === "TRAIL_STOP") &&
          a.proposedStopLevel !== null
        ) {
          try {
            await session.modifyPosition({ dealId: pos.dealId, stopLevel: a.proposedStopLevel });
            executed = true;
            apmeActionsExecuted++;
            note = `Stop adjusted to ${a.proposedStopLevel}`;
          } catch (err) {
            note = `Stop modify skipped: ${err instanceof Error ? err.message : "error"}`;
          }
        } else if (
          a.recommendedAction === "CLOSE_POSITION" ||
          a.recommendedAction === "EMERGENCY_CLOSE"
        ) {
          try {
            await session.closePosition(pos.dealId, a.recommendedAction === "EMERGENCY_CLOSE");
            executed = true;
            apmeActionsExecuted++;
            note = `Position closed (${a.recommendedAction})`;
          } catch (err) {
            note = `Close skipped: ${err instanceof Error ? err.message : "error"}`;
          }
        }
        await db.insert(positionActions).values({
          actionId: randomUUID(),
          accountId: account.accountId,
          environment,
          brokerDealId: pos.dealId,
          instrument: pos.epic,
          recommendedAction: a.recommendedAction,
          executed,
          source: "APME",
          marketRegime: a.regime,
          healthScore: String(a.score),
          confidence: String(a.confidence),
          rMultiple: a.rMultiple !== null ? String(a.rMultiple) : null,
          previousStop: pos.stopLevel !== null ? String(pos.stopLevel) : null,
          proposedStop: a.proposedStopLevel !== null ? String(a.proposedStopLevel) : null,
          evidence: a.evidence,
          policyVersion: a.policyVersion,
          outcomeNote: note,
        });
      }
    }

    // 2. Strategy evaluation & automated entry when FULL_AUTO and not kill-switched
    let checkedDeployments = 0;
    let signalsFound = 0;
    let ordersSubmitted = 0;

    if (mode === "FULL_AUTO" && !kill.active) {
      const deployments = await db
        .select()
        .from(strategyDeployments)
        .where(
          and(
            eq(strategyDeployments.accountId, account.accountId),
            eq(strategyDeployments.environment, environment),
            eq(strategyDeployments.enabled, true),
          ),
        );

      const userStrats = await db
        .select()
        .from(strategies)
        .where(eq(strategies.userUid, decoded.uid));
      const stratMap = new Map(userStrats.map((s) => [s.strategyId, s]));

      for (const dep of deployments) {
        const strat = stratMap.get(dep.strategyId);
        if (!strat) continue;
        const epics = Array.isArray(dep.epics) ? dep.epics : [];
        for (const epic of epics.slice(0, 3)) {
          checkedDeployments++;
          // Skip if already holding an open position on this epic
          if (openPositions.some((p) => p.epic === epic)) {
            notes.push(`${epic}: position already open`);
            continue;
          }
          const candles = await session
            .getHistoricalCandles(epic, dep.resolution as CandleResolution, 120)
            .catch(() => []);
          if (candles.length < 60) continue;
          const bars = candlesToMidBars(candles);
          const signal = evaluateStrategyAtBar(strat.code, bars, bars.length - 1);
          if (!signal) continue;

          signalsFound++;
          const market = await session.getMarketDetail(epic);
          const entryPrice =
            signal.direction === "BUY" ? (market.ask ?? market.bid ?? 0) : (market.bid ?? market.ask ?? 0);
          const stopLevel = roundPrice(signal.stopLoss, market.pricePrecision);
          const profitLevel = roundPrice(signal.takeProfit, market.pricePrecision);

          const sizing = calculatePositionSize({
            accountEquity: account.equity,
            riskPct: Number(dep.riskBudgetPct) || policy.maxRiskPerTradePct,
            entryPrice,
            stopPrice: stopLevel,
            instrument: market,
            policy,
          });
          if (sizing.quantity <= 0) {
            notes.push(`${epic}: sized to 0 (${sizing.constrainedBy ?? "below min"})`);
            continue;
          }

          const risk = evaluatePreTradeRisk({
            environment,
            automationMode: mode,
            isAutomated: true,
            killSwitchActive: kill.active,
            account,
            openPositions,
            instrument: market,
            direction: signal.direction,
            size: sizing.quantity,
            entryPrice,
            stopLevel,
            limitLevel: profitLevel,
            currentSpread: market.spread,
            dailyPnl: account.profitLoss,
            peakEquity: account.equity,
            policy,
            source: "STRATEGY",
          });

          const decisionId = randomUUID();
          await db.insert(tradeDecisions).values({
            decisionId,
            accountId: account.accountId,
            environment,
            strategyId: strat.strategyId,
            instrument: epic,
            direction: signal.direction,
            riskApproved: risk.approved,
            rationale: risk.approved ? signal.thesis : risk.reasons.join(" | "),
            payload: { source: "AUTO_TICK", metrics: risk.metrics },
          });

          if (!risk.approved) {
            notes.push(`${epic}: blocked (${risk.reasons[0] ?? "risk"})`);
            continue;
          }

          try {
            const exec = await session.openPosition({
              epic,
              direction: signal.direction,
              size: sizing.quantity,
              stopLevel,
              profitLevel,
            });
            const status =
              String(exec.confirmation.dealStatus ?? "").toUpperCase() === "ACCEPTED"
                ? "FILLED"
                : "REJECTED";
            await db.insert(ordersTable).values({
              orderId: randomUUID(),
              clientOrderId: randomUUID(),
              commandId: randomUUID(),
              accountId: account.accountId,
              environment,
              instrument: epic,
              direction: signal.direction,
              orderType: "MARKET",
              orderKind: "ENTRY",
              quantity: String(sizing.quantity),
              requestedPrice: String(entryPrice),
              stopLevel: String(stopLevel),
              limitLevel: String(profitLevel),
              brokerDealReference: exec.dealReference,
              brokerDealId:
                typeof exec.confirmation.dealId === "string" ? exec.confirmation.dealId : null,
              strategyId: strat.strategyId,
              decisionId,
              status,
              createdBy: "AUTO_TICK",
            });
            if (status === "FILLED") ordersSubmitted++;
            notes.push(`${epic}: ${signal.direction} ${sizing.quantity} -> ${status}`);
          } catch (err) {
            notes.push(`${epic}: dispatch failed (${err instanceof Error ? err.message : "error"})`);
          }
        }
      }
    }

    await recordAuditEvent({
      userUid: decoded.uid,
      accountId: account.accountId,
      environment,
      eventType: "AUTOMATION_TICK_COMPLETED",
      source: "AUTOMATION_ENGINE",
      payload: { mode, checkedDeployments, signalsFound, ordersSubmitted, apmeActionsExecuted, notes },
    });

    return NextResponse.json({
      mode,
      ran: true,
      checkedDeployments,
      signalsFound,
      ordersSubmitted,
      apmeActionsExecuted,
      notes,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Automation tick failed." },
      { status: 500 },
    );
  }
}
