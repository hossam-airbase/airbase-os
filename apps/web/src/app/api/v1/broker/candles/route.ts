import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@db/index.ts";
import { marketCandlesCache, marketRegimes } from "@db/schema.ts";
import { verifyBearerRequest } from "@airbase/server/auth.ts";
import { CapitalBrokerError } from "@airbase/broker/capital-adapter.ts";
import { getBrokerSession } from "@airbase/broker/registry.ts";
import type { CandleResolution } from "@airbase/domain/types.ts";
import {
  adx,
  atr,
  bollingerBands,
  candlesToMidBars,
  chandelierExit,
  ema,
  macd,
  parabolicSar,
  rsi,
  sma,
} from "@airbase/quant/indicators.ts";
import { classifyMarketRegime } from "@airbase/quant/regime.ts";

const VALID_RES = new Set<CandleResolution>([
  "MINUTE",
  "MINUTE_5",
  "MINUTE_15",
  "MINUTE_30",
  "HOUR",
  "HOUR_4",
  "DAY",
]);

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });

  const url = new URL(req.url);
  const env: "DEMO" | "LIVE" = url.searchParams.get("env")?.toUpperCase() === "LIVE" ? "LIVE" : "DEMO";
  const epic = url.searchParams.get("epic")?.trim();
  const resRaw = (url.searchParams.get("resolution") ?? "MINUTE_15").toUpperCase() as CandleResolution;
  const resolution: CandleResolution = VALID_RES.has(resRaw) ? resRaw : "MINUTE_15";
  const max = Math.min(500, Math.max(40, Number(url.searchParams.get("max") ?? 200)));

  if (!epic) {
    return NextResponse.json({ error: "EPIC_REQUIRED" }, { status: 400 });
  }

  const session = getBrokerSession(decoded.uid, env);
  if (!session) {
    return NextResponse.json({ error: "BROKER_CONNECTION_REQUIRED" }, { status: 409 });
  }

  try {
    const candles = await session.getHistoricalCandles(epic, resolution, max);
    if (candles.length > 0) {
      // Cache real broker candles incrementally (best-effort)
      const tail = candles.slice(-80);
      await db
        .insert(marketCandlesCache)
        .values(
          tail.map((c) => ({
            epic,
            resolution,
            bucketTime: new Date(c.time * 1000),
            openBid: String(c.openBid),
            highBid: String(c.highBid),
            lowBid: String(c.lowBid),
            closeBid: String(c.closeBid),
            openAsk: String(c.openAsk),
            highAsk: String(c.highAsk),
            lowAsk: String(c.lowAsk),
            closeAsk: String(c.closeAsk),
            volume: String(c.volume),
            source: "capital_com",
          })),
        )
        .onConflictDoNothing();
    }

    const bars = candlesToMidBars(candles);
    const closes = bars.map((b) => b.close);
    const last = bars.length - 1;
    const latestSpread =
      last >= 0 ? Number((candles[last].closeAsk - candles[last].closeBid).toFixed(6)) : null;

    const regime = classifyMarketRegime(bars, latestSpread);
    if (candles.length >= 40) {
      await db.insert(marketRegimes).values({
        regimeId: randomUUID(),
        epic,
        resolution,
        regime: regime.regime,
        confidence: String(regime.confidence),
        uncertainty: String(regime.uncertainty),
        features: {
          adx: regime.adx,
          plusDI: regime.plusDI,
          minusDI: regime.minusDI,
          atr: regime.atr,
          rsi: regime.rsi,
          bbWidth: regime.bbWidth,
          macdHistogram: regime.macdHistogram,
        },
      });
    }

    const indicators = {
      sma20: sma(closes, 20),
      ema20: ema(closes, 20),
      ema50: ema(closes, 50),
      bollinger: bollingerBands(closes, 20, 2),
      rsi14: rsi(closes, 14),
      macd: macd(closes, 12, 26, 9),
      atr14: atr(bars, 14),
      adx14: adx(bars, 14),
      chandelier: chandelierExit(bars, 22, 3),
      psar: parabolicSar(bars),
    };

    return NextResponse.json({
      epic,
      resolution,
      environment: env,
      source: "capital_com",
      receivedAt: new Date().toISOString(),
      candles,
      regime,
      latestSpread,
      indicators,
    });
  } catch (error) {
    if (error instanceof CapitalBrokerError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "Candle retrieval failed." }, { status: 500 });
  }
}
