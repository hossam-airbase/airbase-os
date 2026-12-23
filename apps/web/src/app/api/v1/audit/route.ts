import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@db/index.ts";
import {
  auditEvents,
  orderLifecycleEvents,
  positionActions,
  reconciliationRuns,
  riskSafetyAuditEvents,
} from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  try {
    const [audits, orderEvents, reconciliations, apmeActions, safetyEvents] = await Promise.all([
      db
        .select()
        .from(auditEvents)
        .where(eq(auditEvents.userUid, decoded.uid))
        .orderBy(desc(auditEvents.recordedAt))
        .limit(60),
      db.select().from(orderLifecycleEvents).orderBy(desc(orderLifecycleEvents.recordedAt)).limit(40),
      db.select().from(reconciliationRuns).orderBy(desc(reconciliationRuns.ranAt)).limit(25),
      db.select().from(positionActions).orderBy(desc(positionActions.createdAt)).limit(40),
      db.select().from(riskSafetyAuditEvents).orderBy(desc(riskSafetyAuditEvents.recordedAt)).limit(40),
    ]);

    return NextResponse.json({
      audits,
      orderEvents,
      reconciliations,
      apmeActions,
      safetyEvents,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load audit log." }, { status: 500 });
  }
}
