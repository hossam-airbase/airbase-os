import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.ts";
import {
  auditEvents,
  riskKillSwitches,
  riskPolicies,
  strategies,
  strategyVersions,
  systemSettings,
} from "../../db/schema.ts";
import type { AutomationMode, BrokerEnvironment, RiskPolicyConfig } from "../domain/types.ts";
import { BUILTIN_STRATEGIES } from "../quant/strategies.ts";
import { DEFAULT_RISK_POLICY } from "../risk/engine.ts";

export async function recordAuditEvent(params: {
  userUid?: string | null;
  accountId?: string | null;
  environment?: BrokerEnvironment | null;
  eventType: string;
  aggregateId?: string | null;
  source: string;
  correlationId?: string | null;
  payload?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditEvents).values({
      eventId: randomUUID(),
      userUid: params.userUid ?? null,
      accountId: params.accountId ?? null,
      environment: params.environment ?? null,
      eventType: params.eventType,
      aggregateId: params.aggregateId ?? null,
      source: params.source,
      correlationId: params.correlationId ?? randomUUID(),
      schemaVersion: "2.0",
      payload: params.payload ?? {},
    });
  } catch (error) {
    console.error("Audit event write failed:", error);
  }
}

export async function getOrInitSettings(userUid: string) {
  try {
    const rows = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.userUid, userUid));
    if (rows.length > 0) return rows[0];
    const [inserted] = await db
      .insert(systemSettings)
      .values({
        userUid,
        automationMode: "OFF",
        activeEnvironment: "DEMO",
        theme: "dark",
        density: "focused",
        watchlistEpics: [],
      })
      .returning();
    return inserted;
  } catch (error) {
    console.error("Failed to load settings:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateSettings(
  userUid: string,
  patch: Partial<{
    automationMode: AutomationMode;
    activeEnvironment: BrokerEnvironment;
    activeAccountId: string | null;
    theme: "dark" | "light";
    density: "focused" | "command";
    defaultEpic: string | null;
    watchlistEpics: string[];
  }>,
) {
  try {
    await getOrInitSettings(userUid);
    const [updated] = await db
      .update(systemSettings)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(systemSettings.userUid, userUid))
      .returning();
    return updated;
  } catch (error) {
    console.error("Failed to update settings:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function getOrInitRiskPolicy(
  userUid: string,
  accountId: string,
  environment: BrokerEnvironment,
): Promise<RiskPolicyConfig> {
  try {
    const rows = await db
      .select()
      .from(riskPolicies)
      .where(
        and(
          eq(riskPolicies.userUid, userUid),
          eq(riskPolicies.accountId, accountId),
          eq(riskPolicies.environment, environment),
        ),
      );
    if (rows.length > 0) {
      const r = rows[0];
      return {
        version: r.version,
        maxRiskPerTradePct: Number(r.maxRiskPerTradePct),
        maxDailyLossPct: Number(r.maxDailyLossPct),
        maxPortfolioDrawdownPct: Number(r.maxPortfolioDrawdownPct),
        maxOpenPositions: r.maxOpenPositions,
        maxInstrumentExposurePct: Number(r.maxInstrumentExposurePct),
        maxMarginUtilizationPct: Number(r.maxMarginUtilizationPct),
        maxSpreadPoints: Number(r.maxSpreadPoints),
        requireStopLoss: r.requireStopLoss,
        leverageCapCurrencies: r.leverageCapCurrencies,
        leverageCapIndices: r.leverageCapIndices,
        leverageCapCommodities: r.leverageCapCommodities,
        leverageCapShares: r.leverageCapShares,
        leverageCapCrypto: r.leverageCapCrypto,
        leverageCapBonds: r.leverageCapBonds,
        leverageCapRates: r.leverageCapRates,
        liveConfirmed: r.liveConfirmed,
      };
    }
    await db.insert(riskPolicies).values({
      policyId: randomUUID(),
      userUid,
      accountId,
      environment,
      version: 1,
      maxRiskPerTradePct: String(DEFAULT_RISK_POLICY.maxRiskPerTradePct),
      maxDailyLossPct: String(DEFAULT_RISK_POLICY.maxDailyLossPct),
      maxPortfolioDrawdownPct: String(DEFAULT_RISK_POLICY.maxPortfolioDrawdownPct),
      maxOpenPositions: DEFAULT_RISK_POLICY.maxOpenPositions,
      maxInstrumentExposurePct: String(DEFAULT_RISK_POLICY.maxInstrumentExposurePct),
      maxMarginUtilizationPct: String(DEFAULT_RISK_POLICY.maxMarginUtilizationPct),
      maxSpreadPoints: String(DEFAULT_RISK_POLICY.maxSpreadPoints),
      requireStopLoss: DEFAULT_RISK_POLICY.requireStopLoss,
      leverageCapCurrencies: DEFAULT_RISK_POLICY.leverageCapCurrencies,
      leverageCapIndices: DEFAULT_RISK_POLICY.leverageCapIndices,
      leverageCapCommodities: DEFAULT_RISK_POLICY.leverageCapCommodities,
      leverageCapShares: DEFAULT_RISK_POLICY.leverageCapShares,
      leverageCapCrypto: DEFAULT_RISK_POLICY.leverageCapCrypto,
      leverageCapBonds: DEFAULT_RISK_POLICY.leverageCapBonds,
      leverageCapRates: DEFAULT_RISK_POLICY.leverageCapRates,
      liveConfirmed: false,
    });
    return { ...DEFAULT_RISK_POLICY };
  } catch (error) {
    console.error("Failed to fetch risk policy:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function isKillSwitchActive(
  accountId: string,
  environment: BrokerEnvironment,
): Promise<{ active: boolean; reason: string }> {
  try {
    const rows = await db
      .select()
      .from(riskKillSwitches)
      .where(
        and(
          eq(riskKillSwitches.accountId, accountId),
          eq(riskKillSwitches.environment, environment),
        ),
      );
    if (rows.length === 0) return { active: false, reason: "" };
    return { active: rows[0].active, reason: rows[0].reason };
  } catch (error) {
    console.error("Kill switch read failed:", error);
    // Fail closed when safety state cannot be verified
    return { active: true, reason: "FAIL_CLOSED_SAFETY_STATE_UNAVAILABLE" };
  }
}

/**
 * Ensures the 4 built-in quantitative strategy definitions exist for the operator.
 * Contains ONLY algorithm definitions — ZERO synthetic trades, prices, or returns.
 */
export async function ensureBuiltinStrategies(userUid: string) {
  try {
    const existing = await db
      .select()
      .from(strategies)
      .where(eq(strategies.userUid, userUid))
      .orderBy(desc(strategies.createdAt));

    const existingCodes = new Set(existing.map((s) => s.code));
    for (const def of BUILTIN_STRATEGIES) {
      if (existingCodes.has(def.code)) continue;
      const sid = randomUUID();
      await db.insert(strategies).values({
        strategyId: sid,
        userUid,
        code: def.code,
        name: def.name,
        category: def.category,
        description: def.description,
        lifecycleStage: "RESEARCH",
        activeVersion: 1,
      });
      await db.insert(strategyVersions).values({
        versionId: randomUUID(),
        strategyId: sid,
        version: 1,
        allowedRegimes: def.allowedRegimes,
        parameters: def.defaultParameters,
        exitPolicy: def.defaultExitPolicy,
      });
    }
    return await db
      .select()
      .from(strategies)
      .where(eq(strategies.userUid, userUid))
      .orderBy(desc(strategies.createdAt));
  } catch (error) {
    console.error("Failed to ensure strategy definitions:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
