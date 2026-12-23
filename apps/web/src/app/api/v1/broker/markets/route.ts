import { NextResponse } from "next/server";
import { db } from "@db/index.ts";
import { instruments } from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  const url = new URL(req.url);
  const env: "DEMO" | "LIVE" = url.searchParams.get("env")?.toUpperCase() === "LIVE" ? "LIVE" : "DEMO";
  const searchTerm = url.searchParams.get("q") ?? undefined;
  const epicsParam = url.searchParams.get("epics");
  const detailEpic = url.searchParams.get("detailEpic");

  const session = getBrokerSession(decoded.uid, env);
  if (!session) {
    return NextResponse.json({
      connected: false,
      markets: [],
      detail: null,
      error: "BROKER_CONNECTION_REQUIRED",
    }, { status: 409 });
  }

  try {
    if (detailEpic) {
      const detail = await session.getMarketDetail(detailEpic);
      await db
        .insert(instruments)
        .values({
          instrumentId: detail.epic,
          brokerId: "capital_com",
          brokerInstrumentId: detail.epic,
          name: detail.name,
          assetClass: detail.assetClass,
          baseCurrency: detail.baseCurrency,
          quoteCurrency: detail.quoteCurrency,
          marketStatus: detail.marketStatus,
          minimumSize: detail.minimumSize !== null ? String(detail.minimumSize) : null,
          maximumSize: detail.maximumSize !== null ? String(detail.maximumSize) : null,
          sizeIncrement: detail.sizeIncrement !== null ? String(detail.sizeIncrement) : null,
          contractMultiplier: detail.contractMultiplier !== null ? String(detail.contractMultiplier) : null,
          pricePrecision: detail.pricePrecision,
          leverageFactor: detail.leverageFactor !== null ? String(detail.leverageFactor) : null,
          minStopDistance: detail.minStopDistance !== null ? String(detail.minStopDistance) : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: instruments.instrumentId,
          set: {
            marketStatus: detail.marketStatus,
            minimumSize: detail.minimumSize !== null ? String(detail.minimumSize) : null,
            maximumSize: detail.maximumSize !== null ? String(detail.maximumSize) : null,
            sizeIncrement: detail.sizeIncrement !== null ? String(detail.sizeIncrement) : null,
            leverageFactor: detail.leverageFactor !== null ? String(detail.leverageFactor) : null,
            minStopDistance: detail.minStopDistance !== null ? String(detail.minStopDistance) : null,
            updatedAt: new Date(),
          },
        });
      return NextResponse.json({ connected: true, detail });
    }

    const epics = epicsParam ? epicsParam.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const markets = await session.searchMarkets(searchTerm, epics);
    return NextResponse.json({
      connected: true,
      environment: env,
      receivedAt: new Date().toISOString(),
      markets,
    });
  } catch (error) {
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "Market lookup failed." }, { status: 500 });
  }
}
