import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@db/index.ts";
import {
  accountSnapshots,
  positions as positionsTable,
  reconciliationDiscrepancies,
  reconciliationRuns,
} from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { getOrInitRiskPolicy, isKillSwitchActive } from "@airbase/server/db-helpers.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const envParam = new URL(req.url).searchParams.get("env")?.toUpperCase();
  const environment: "DEMO" | "LIVE" = envParam === "LIVE" ? "LIVE" : "DEMO";

  const session = getBrokerSession(decoded.uid, environment);
  if (!session) {
    return NextResponse.json({
      connected: false,
      environment,
      capturedAt: new Date().toISOString(),
      account: null,
      positions: [],
      workingOrders: [],
      activity: [],
      transactions: [],
      reconciliation: null,
      killSwitch: null,
      riskPolicy: null,
    });
  }

  try {
    const [accounts, openPositions, workingOrders, activity, transactions] = await Promise.all([
      session.discoverAccounts(),
      session.getPositions(),
      session.getWorkingOrders(),
      session.getActivity(86400).catch(() => []),
      session.getTransactions(86400).catch(() => []),
    ]);

    const activeId = session.getVerifiedAccountId() ?? session.getActiveAccountId();
    const account = accounts.find((a) => a.accountId === activeId) ?? accounts[0] ?? null;

    type ReconciliationSummary = {
      runId: string;
      status: string;
      brokerPositionsCount: number;
      internalPositionsCount: number;
      discrepanciesCount: number;
    } | null;

    let reconciliation: ReconciliationSummary = null;

    let killSwitch = { active: false, reason: "" };
    let riskPolicy = null;

    if (account) {
      const g = globalThis as typeof globalThis & {
        _airbaseLastSnapshot?: Map<string, { ts: number; posCount: number; rec: ReconciliationSummary }>;
      };
      if (!g._airbaseLastSnapshot) g._airbaseLastSnapshot = new Map();
      const snapKey = `${account.accountId}::${environment}`;
      const prev = g._airbaseLastSnapshot.get(snapKey);
      const shouldPersist =
        !prev || Date.now() - prev.ts >= 60_000 || prev.posCount !== openPositions.length;

      if (shouldPersist) {
        await db.insert(accountSnapshots).values({
          snapshotId: randomUUID(),
          accountId: account.accountId,
          environment,
          currency: account.currency,
          balance: String(account.balance),
          equity: String(account.equity),
          availableFunds: String(account.available),
          marginUsed: String(account.deposit),
          unrealizedPnl: String(account.profitLoss),
          openPositionsCount: openPositions.length,
        });

        // Reconcile internal positions table against authoritative broker positions
        const internalOpen = await db
          .select()
          .from(positionsTable)
          .where(
            and(
              eq(positionsTable.accountId, account.accountId),
              eq(positionsTable.environment, environment),
              eq(positionsTable.status, "OPEN"),
            ),
          );

        const brokerIds = new Set(openPositions.map((p) => p.dealId));
        const internalMap = new Map(internalOpen.map((p) => [p.brokerDealId, p]));
        const discrepancies: Array<{ type: string; dealId: string; instrument: string; expected: string; actual: string }> = [];

        for (const bp of openPositions) {
          const ip = internalMap.get(bp.dealId);
          if (!ip) {
            await db
              .insert(positionsTable)
              .values({
                accountId: account.accountId,
                environment,
                brokerDealId: bp.dealId,
                instrument: bp.epic,
                direction: bp.direction,
                size: String(bp.size),
                averageEntryPrice: String(bp.level),
                stopLevel: bp.stopLevel !== null ? String(bp.stopLevel) : null,
                limitLevel: bp.limitLevel !== null ? String(bp.limitLevel) : null,
                currency: bp.currency,
                status: "OPEN",
              })
              .onConflictDoNothing();
          } else if (Number(ip.size) !== bp.size) {
            discrepancies.push({
              type: "POSITION_SIZE_MISMATCH",
              dealId: bp.dealId,
              instrument: bp.epic,
              expected: String(ip.size),
              actual: String(bp.size),
            });
            await db
              .update(positionsTable)
              .set({
                size: String(bp.size),
                stopLevel: bp.stopLevel !== null ? String(bp.stopLevel) : null,
                limitLevel: bp.limitLevel !== null ? String(bp.limitLevel) : null,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(positionsTable.accountId, account.accountId),
                  eq(positionsTable.environment, environment),
                  eq(positionsTable.brokerDealId, bp.dealId),
                ),
              );
          }
        }

        for (const ip of internalOpen) {
          if (!brokerIds.has(ip.brokerDealId)) {
            discrepancies.push({
              type: "INTERNAL_POSITION_CLOSED_AT_BROKER",
              dealId: ip.brokerDealId,
              instrument: ip.instrument,
              expected: "OPEN",
              actual: "CLOSED",
            });
            await db
              .update(positionsTable)
              .set({ status: "CLOSED", closedAt: new Date(), updatedAt: new Date() })
              .where(
                and(
                  eq(positionsTable.accountId, account.accountId),
                  eq(positionsTable.environment, environment),
                  eq(positionsTable.brokerDealId, ip.brokerDealId),
                ),
              );
          }
        }

        const runId = randomUUID();
        const status = discrepancies.length === 0 ? "CLEAN" : "DISCREPANCY";
        await db.insert(reconciliationRuns).values({
          runId,
          accountId: account.accountId,
          environment,
          status,
          brokerPositionsCount: openPositions.length,
          internalPositionsCount: internalOpen.length,
          discrepanciesCount: discrepancies.length,
          summary: { syncedAt: new Date().toISOString() },
        });
        for (const d of discrepancies) {
          await db.insert(reconciliationDiscrepancies).values({
            discrepancyId: randomUUID(),
            runId,
            accountId: account.accountId,
            environment,
            discrepancyType: d.type,
            instrument: d.instrument,
            brokerDealId: d.dealId,
            expectedValue: d.expected,
            actualValue: d.actual,
          });
        }

        reconciliation = {
          runId,
          status,
          brokerPositionsCount: openPositions.length,
          internalPositionsCount: internalOpen.length,
          discrepanciesCount: discrepancies.length,
        };
        g._airbaseLastSnapshot.set(snapKey, {
          ts: Date.now(),
          posCount: openPositions.length,
          rec: reconciliation,
        });
      } else {
        reconciliation = prev.rec;
      }

      killSwitch = await isKillSwitchActive(account.accountId, environment);
      riskPolicy = await getOrInitRiskPolicy(decoded.uid, account.accountId, environment);
    }

    return NextResponse.json({
      connected: true,
      environment,
      capturedAt: new Date().toISOString(),
      account,
      positions: openPositions,
      workingOrders,
      activity,
      transactions,
      reconciliation,
      killSwitch,
      riskPolicy,
    });
  } catch (error) {
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load broker state." }, { status: 500 });
  }
}
