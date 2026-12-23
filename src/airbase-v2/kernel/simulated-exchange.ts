import type { MarketCandle, OrderDirection } from "../domain/types.ts";
import { KernelCache, type SimOrder, type SimOrderType, type SimPosition } from "./cache.ts";
import type { TestClock } from "./clock.ts";
import type { MessageBus } from "./message-bus.ts";

/**
 * Deterministic SimulatedExchange & Order Matching Core
 * (reverse-engineered from NautilusTrader's BacktestEngine / SimulatedExchange / FillModel / LatencyModel).
 *
 * Key architectural guarantees:
 * 1. Strict 3-phase causal bar loop:
 *    Phase 1: Release latency-matured commands & match resting orders on incoming bar OHLC path.
 *    Phase 2: Publish `data.bar.<epic>` to subscribers (strategies evaluate strictly <= current bar).
 *    Phase 3: Drain newly submitted commands into the latency queue (zero-latency settles same bar).
 * 2. Adaptive OHLC intra-bar traversal (`bar_adaptive_high_low_ordering`):
 *    Uses distance from Open to High/Low to decide O→L→H→C vs O→H→L→C, or `CONSERVATIVE_SL_FIRST`
 *    so resting stop/target ambiguity is explicit and 100% deterministic.
 * 3. Deterministic seeded FillModel (never Math.random()):
 *    Models slippage probability (`probSlippage`), limit fill probability (`probFillOnLimit`),
 *    half-spread execution (BUY fills at Ask, SELL fills at Bid), and commissions.
 * 4. Native OCO (One-Cancels-the-Other) protective bracket emulation:
 *    Filling either the protective STOP_MARKET or LIMIT take-profit automatically cancels its
 *    sibling order and emits an explicit `OrderCanceled` event.
 */

export type BarOrderingMode = "ADAPTIVE" | "CONSERVATIVE_SL_FIRST" | "O_L_H_C" | "O_H_L_C";

export interface FillModelConfig {
  spreadPoints: number;
  slippagePoints: number;
  commissionPerUnit: number;
  /** Deterministic probability (0..1) that a market/stop fill incurs slippagePoints. */
  probSlippage: number;
  /** Deterministic probability (0..1) that a touched limit order fills at its limit price. */
  probFillOnLimit: number;
}

export interface LatencyModelConfig {
  /** Simulated one-way order arrival latency in milliseconds. 0 = same-bar settle. */
  latencyMs: number;
}

export interface SimulatedExchangeConfig {
  epic: string;
  barOrderingMode: BarOrderingMode;
  fillModel: FillModelConfig;
  latencyModel: LatencyModelConfig;
  seed?: number;
}

export interface SubmitOrderCommand {
  epic: string;
  direction: OrderDirection;
  orderType: SimOrderType;
  quantity: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
  reduceOnly?: boolean;
  positionId?: string | null;
  ocoGroupId?: string | null;
  parentOrderId?: string | null;
  tag?: string;
}

export interface ClosedTradeRecord {
  positionId: string;
  direction: OrderDirection;
  entryIndex: number;
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  initialStop: number;
  stopLoss: number;
  takeProfit: number;
  initialRiskMoney: number;
  grossPnl: number;
  costs: number;
  netPnl: number;
  maePrice: number;
  mfePrice: number;
  exitReason: "TAKE_PROFIT" | "STOP_LOSS" | "BREAK_EVEN" | "TIME_EXIT" | "END_OF_SERIES";
  barsHeld: number;
}

interface BarPathPoint {
  label: "O" | "H" | "L" | "C";
  bid: number;
  ask: number;
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildBarOhlcPath(
  candle: MarketCandle,
  mode: BarOrderingMode,
  positionDirection?: OrderDirection,
): BarPathPoint[] {
  const halfSpreadFallback = Math.max(0, (candle.closeAsk - candle.closeBid) / 2);
  const o: BarPathPoint = {
    label: "O",
    bid: candle.openBid,
    ask: candle.openAsk > 0 ? candle.openAsk : candle.openBid + halfSpreadFallback * 2,
  };
  const h: BarPathPoint = {
    label: "H",
    bid: candle.highBid,
    ask: candle.highAsk > 0 ? candle.highAsk : candle.highBid + halfSpreadFallback * 2,
  };
  const l: BarPathPoint = {
    label: "L",
    bid: candle.lowBid,
    ask: candle.lowAsk > 0 ? candle.lowAsk : candle.lowBid + halfSpreadFallback * 2,
  };
  const c: BarPathPoint = {
    label: "C",
    bid: candle.closeBid,
    ask: candle.closeAsk > 0 ? candle.closeAsk : candle.closeBid + halfSpreadFallback * 2,
  };

  if (mode === "O_L_H_C") return [o, l, h, c];
  if (mode === "O_H_L_C") return [o, h, l, c];
  if (mode === "CONSERVATIVE_SL_FIRST") {
    // Assumes adverse excursion occurs before favorable excursion inside ambiguous bars
    if (positionDirection === "BUY") return [o, l, h, c];
    if (positionDirection === "SELL") return [o, h, l, c];
    return [o, l, h, c];
  }
  // ADAPTIVE (NautilusTrader bar_adaptive_high_low_ordering):
  // If open is closer to low than high, assume low was visited first; otherwise high first.
  const distToLow = Math.abs(candle.openBid - candle.lowBid);
  const distToHigh = Math.abs(candle.highBid - candle.openBid);
  return distToLow <= distToHigh ? [o, l, h, c] : [o, h, l, c];
}

export class SimulatedExchange {
  private readonly clock: TestClock;
  private readonly bus: MessageBus;
  private readonly cache: KernelCache;
  private readonly config: SimulatedExchangeConfig;
  private readonly rng: () => number;

  private orderSeq = 0;
  private positionSeq = 0;
  private latencyQueue: SimOrder[] = [];
  private closedTrades: ClosedTradeRecord[] = [];
  private ocoCancellations = 0;
  private latencyQueueReleases = 0;
  private currentBarIndex = 0;
  private currentCandle: MarketCandle | null = null;
  private pendingBracketMeta = new Map<
    string,
    {
      stopLoss: number;
      takeProfit: number;
      initialRiskMoney: number;
    }
  >();

  constructor(
    clock: TestClock,
    bus: MessageBus,
    cache: KernelCache,
    config: SimulatedExchangeConfig,
  ) {
    this.clock = clock;
    this.bus = bus;
    this.cache = cache;
    this.config = config;
    this.rng = createSeededRng(config.seed ?? 20261223);

    this.bus.registerEndpoint("exec.submit_order", (cmd: SubmitOrderCommand) =>
      this.enqueueSubmitOrder(cmd),
    );
  }

  getOcoCancellations(): number {
    return this.ocoCancellations;
  }

  getLatencyQueueReleases(): number {
    return this.latencyQueueReleases;
  }

  getClosedTrades(): ClosedTradeRecord[] {
    return this.closedTrades;
  }

  setPendingBracket(
    clientOrderId: string,
    meta: { stopLoss: number; takeProfit: number; initialRiskMoney: number },
  ): void {
    this.pendingBracketMeta.set(clientOrderId, meta);
  }

  /**
   * Queues an order command into the exchange latency queue.
   */
  enqueueSubmitOrder(cmd: SubmitOrderCommand): SimOrder {
    this.orderSeq += 1;
    const clientOrderId = `SIM-ORD-${String(this.orderSeq).padStart(5, "0")}`;
    const nowMs = this.clock.nowMs();
    const latencyMs = Math.max(0, Math.floor(this.config.latencyModel.latencyMs));

    const order: SimOrder = {
      clientOrderId,
      parentOrderId: cmd.parentOrderId ?? null,
      ocoGroupId: cmd.ocoGroupId ?? null,
      positionId: cmd.positionId ?? null,
      epic: cmd.epic,
      direction: cmd.direction,
      orderType: cmd.orderType,
      quantity: cmd.quantity,
      limitPrice: cmd.limitPrice ?? null,
      stopPrice: cmd.stopPrice ?? null,
      reduceOnly: Boolean(cmd.reduceOnly),
      status: "SUBMITTED",
      submittedAtMs: nowMs,
      releaseAtMs: nowMs + latencyMs,
      filledAtMs: null,
      avgFillPrice: null,
      filledQty: 0,
      commission: 0,
      slippage: 0,
      tag: cmd.tag ?? "STRATEGY",
      rejectReason: null,
    };

    this.cache.putOrder(order);
    this.bus.publish("events.order.submitted", "OrderSubmitted", {
      clientOrderId,
      epic: order.epic,
      direction: order.direction,
      orderType: order.orderType,
      quantity: Number(order.quantity.toFixed(4)),
      latencyMs,
      tag: order.tag,
    });

    if (latencyMs === 0) {
      order.status = "ACCEPTED";
      this.bus.publish("events.order.accepted", "OrderAccepted", {
        clientOrderId,
        epic: order.epic,
        orderType: order.orderType,
      });
    } else {
      this.latencyQueue.push(order);
    }
    return order;
  }

  /**
   * Updates an active protective stop order (e.g. break-even move or trailing stop).
   */
  modifyOrderStop(clientOrderId: string, newStopPrice: number, tag = "BREAK_EVEN"): boolean {
    const order = this.cache.getOrder(clientOrderId);
    if (!order || (order.status !== "ACCEPTED" && order.status !== "SUBMITTED")) return false;
    const prevStop = order.stopPrice;
    order.stopPrice = newStopPrice;
    order.tag = tag;
    this.bus.publish("events.order.updated", "OrderUpdated", {
      clientOrderId,
      prevStopPrice: prevStop !== null ? Number(prevStop.toFixed(5)) : null,
      newStopPrice: Number(newStopPrice.toFixed(5)),
      tag,
    });
    return true;
  }

  /**
   * Phase 1: Advance simulation clock, release matured latency-queued orders,
   * and run deterministic intra-bar matching against all resting orders.
   */
  processBar(barIndex: number, candle: MarketCandle): void {
    this.currentBarIndex = barIndex;
    this.currentCandle = candle;
    const barTsMs = candle.time * 1000;
    this.clock.advanceTo(barTsMs);

    // 1. Release orders whose latency arrival window has elapsed
    const stillQueued: SimOrder[] = [];
    for (const ord of this.latencyQueue) {
      if (ord.status !== "SUBMITTED") continue;
      if (barTsMs >= ord.releaseAtMs) {
        ord.status = "ACCEPTED";
        this.latencyQueueReleases += 1;
        this.bus.publish("events.order.accepted", "OrderAccepted", {
          clientOrderId: ord.clientOrderId,
          epic: ord.epic,
          orderType: ord.orderType,
          releasedAfterMs: barTsMs - ord.submittedAtMs,
        });
        // Market orders arriving after latency settle against the bar's open quote
        if (ord.orderType === "MARKET") {
          const fillPx = this.computeMarketFillPrice(
            ord.direction,
            ord.direction === "BUY"
              ? candle.openAsk > 0
                ? candle.openAsk
                : candle.openBid + this.config.fillModel.spreadPoints
              : candle.openBid,
          );
          this.executeOrderFill(ord, fillPx.price, fillPx.slippage, candle, "ENTRY");
        }
      } else {
        stillQueued.push(ord);
      }
    }
    this.latencyQueue = stillQueued;

    // 2. Match resting protective orders along the deterministic intra-bar OHLC path
    const openPositions = this.cache.getOpenPositions(this.config.epic);
    for (const pos of openPositions) {
      const path = buildBarOhlcPath(candle, this.config.barOrderingMode, pos.direction);
      let closed = false;

      // Track full bar MAE/MFE deterministically (long uses Bid, short uses Ask)
      if (pos.direction === "BUY") {
        pos.maePrice = Math.min(pos.maePrice, candle.lowBid - pos.entryPrice);
        pos.mfePrice = Math.max(pos.mfePrice, candle.highBid - pos.entryPrice);
      } else {
        const highAsk =
          candle.highAsk > 0 ? candle.highAsk : candle.highBid + this.config.fillModel.spreadPoints;
        const lowAsk =
          candle.lowAsk > 0 ? candle.lowAsk : candle.lowBid + this.config.fillModel.spreadPoints;
        pos.maePrice = Math.min(pos.maePrice, pos.entryPrice - highAsk);
        pos.mfePrice = Math.max(pos.mfePrice, pos.entryPrice - lowAsk);
      }

      const stopOrd = pos.stopOrderId ? this.cache.getOrder(pos.stopOrderId) : undefined;
      const tpOrd = pos.tpOrderId ? this.cache.getOrder(pos.tpOrderId) : undefined;

      for (const pt of path) {
        if (closed) break;
        const evalPrice = pos.direction === "BUY" ? pt.bid : pt.ask;

        // Check STOP_MARKET trigger first at this path point
        if (stopOrd && stopOrd.status === "ACCEPTED" && stopOrd.stopPrice !== null) {
          const hit =
            pos.direction === "BUY"
              ? evalPrice <= stopOrd.stopPrice
              : evalPrice >= stopOrd.stopPrice;
          if (hit) {
            stopOrd.status = "TRIGGERED";
            this.bus.publish("events.order.triggered", "OrderTriggered", {
              clientOrderId: stopOrd.clientOrderId,
              positionId: pos.positionId,
              pathPoint: pt.label,
              triggerPrice: Number(stopOrd.stopPrice.toFixed(5)),
            });
            const slSlip = this.drawSlippage();
            const exitPx =
              pos.direction === "BUY" ? stopOrd.stopPrice - slSlip : stopOrd.stopPrice + slSlip;
            const reason: ClosedTradeRecord["exitReason"] =
              pos.movedBreakEven &&
              ((pos.direction === "BUY" && pos.stopLoss >= pos.entryPrice) ||
                (pos.direction === "SELL" && pos.stopLoss <= pos.entryPrice))
                ? "BREAK_EVEN"
                : "STOP_LOSS";
            this.executeOrderFill(stopOrd, exitPx, slSlip, candle, reason);
            closed = true;
            break;
          }
        }

        // Check LIMIT take-profit trigger at this path point
        if (tpOrd && tpOrd.status === "ACCEPTED" && tpOrd.limitPrice !== null) {
          const touched =
            pos.direction === "BUY"
              ? evalPrice >= tpOrd.limitPrice
              : evalPrice <= tpOrd.limitPrice;
          if (touched) {
            const probFill = Math.max(0, Math.min(1, this.config.fillModel.probFillOnLimit));
            // Deterministic fill check on limit touch
            const fills = probFill >= 1 || this.rng() < probFill;
            if (fills) {
              this.executeOrderFill(tpOrd, tpOrd.limitPrice, 0, candle, "TAKE_PROFIT");
              closed = true;
              break;
            }
          }
        }
      }
    }
  }

  /**
   * Phase 3: Settle any zero-latency MARKET orders emitted during Phase 2 against the
   * current bar's close quote (same-timestamp settling per NautilusTrader).
   */
  settleImmediateOrders(): void {
    const candle = this.currentCandle;
    if (!candle) return;
    const immediate = this.cache
      .getOpenOrders(this.config.epic)
      .filter((o) => o.status === "ACCEPTED" && o.orderType === "MARKET");

    for (const ord of immediate) {
      const refPrice =
        ord.direction === "BUY"
          ? candle.closeAsk > 0
            ? candle.closeAsk
            : candle.closeBid + this.config.fillModel.spreadPoints
          : candle.closeBid;
      const fill = this.computeMarketFillPrice(ord.direction, refPrice);
      this.executeOrderFill(ord, fill.price, fill.slippage, candle, ord.reduceOnly ? "TIME_EXIT" : "ENTRY");
    }
  }

  /**
   * Forces a deterministic market exit for time stops or end-of-series liquidation.
   */
  closePositionAtMarket(
    positionId: string,
    candle: MarketCandle,
    reason: "TIME_EXIT" | "END_OF_SERIES",
  ): void {
    const pos = this.cache.getPosition(positionId);
    if (!pos) return;
    const exitDir: OrderDirection = pos.direction === "BUY" ? "SELL" : "BUY";
    const closeOrd = this.enqueueSubmitOrder({
      epic: pos.epic,
      direction: exitDir,
      orderType: "MARKET",
      quantity: pos.quantity,
      reduceOnly: true,
      positionId: pos.positionId,
      tag: reason,
    });
    // Force immediate settlement regardless of latency at terminal exit
    closeOrd.status = "ACCEPTED";
    const basePx =
      pos.direction === "BUY"
        ? candle.closeBid
        : candle.closeAsk > 0
          ? candle.closeAsk
          : candle.closeBid + this.config.fillModel.spreadPoints;
    const slip = reason === "END_OF_SERIES" ? 0 : this.drawSlippage();
    const fillPx = pos.direction === "BUY" ? basePx - slip : basePx + slip;
    this.executeOrderFill(closeOrd, fillPx, slip, candle, reason);
  }

  private drawSlippage(): number {
    const maxSlip = Math.max(0, this.config.fillModel.slippagePoints);
    if (maxSlip === 0) return 0;
    const prob = Math.max(0, Math.min(1, this.config.fillModel.probSlippage));
    if (prob >= 1 || this.rng() < prob) return maxSlip;
    return 0;
  }

  private computeMarketFillPrice(
    direction: OrderDirection,
    quotePrice: number,
  ): { price: number; slippage: number } {
    const slip = this.drawSlippage();
    return {
      price: direction === "BUY" ? quotePrice + slip : quotePrice - slip,
      slippage: slip,
    };
  }

  private executeOrderFill(
    order: SimOrder,
    fillPrice: number,
    slippage: number,
    candle: MarketCandle,
    reason: "ENTRY" | ClosedTradeRecord["exitReason"],
  ): void {
    const commission = Math.max(0, this.config.fillModel.commissionPerUnit) * order.quantity;
    order.status = "FILLED";
    order.filledAtMs = this.clock.nowMs();
    order.avgFillPrice = fillPrice;
    order.filledQty = order.quantity;
    order.commission = commission;
    order.slippage = slippage;

    this.bus.publish("events.order.filled", "OrderFilled", {
      clientOrderId: order.clientOrderId,
      epic: order.epic,
      direction: order.direction,
      orderType: order.orderType,
      fillPrice: Number(fillPrice.toFixed(5)),
      quantity: Number(order.quantity.toFixed(4)),
      slippage: Number(slippage.toFixed(6)),
      commission: Number(commission.toFixed(4)),
      reason,
    });

    if (!order.reduceOnly) {
      // Open new position & attach OCO protective bracket orders
      const meta = this.pendingBracketMeta.get(order.clientOrderId);
      this.pendingBracketMeta.delete(order.clientOrderId);

      this.positionSeq += 1;
      const positionId = `SIM-POS-${String(this.positionSeq).padStart(5, "0")}`;
      const ocoGroupId = `OCO-${String(this.positionSeq).padStart(5, "0")}`;
      const exitDir: OrderDirection = order.direction === "BUY" ? "SELL" : "BUY";

      let stopOrderId: string | null = null;
      let tpOrderId: string | null = null;

      if (meta) {
        const stopOrd = this.createRestingProtectiveOrder({
          positionId,
          ocoGroupId,
          parentOrderId: order.clientOrderId,
          epic: order.epic,
          direction: exitDir,
          orderType: "STOP_MARKET",
          quantity: order.quantity,
          stopPrice: meta.stopLoss,
          tag: "PROTECTIVE_SL",
        });
        const tpOrd = this.createRestingProtectiveOrder({
          positionId,
          ocoGroupId,
          parentOrderId: order.clientOrderId,
          epic: order.epic,
          direction: exitDir,
          orderType: "LIMIT",
          quantity: order.quantity,
          limitPrice: meta.takeProfit,
          tag: "PROTECTIVE_TP",
        });
        stopOrderId = stopOrd.clientOrderId;
        tpOrderId = tpOrd.clientOrderId;
      }

      const pos: SimPosition = {
        positionId,
        epic: order.epic,
        direction: order.direction,
        entryIndex: this.currentBarIndex,
        openedAtMs: this.clock.nowMs(),
        openedAtIso: candle.isoTime,
        entryPrice: fillPrice,
        quantity: order.quantity,
        initialStop: meta?.stopLoss ?? fillPrice,
        stopLoss: meta?.stopLoss ?? fillPrice,
        takeProfit: meta?.takeProfit ?? fillPrice,
        initialRiskMoney: meta?.initialRiskMoney ?? 0,
        entryCommission: commission,
        maePrice: 0,
        mfePrice: 0,
        movedBreakEven: false,
        stopOrderId,
        tpOrderId,
        ocoGroupId: meta ? ocoGroupId : null,
      };
      this.cache.putPosition(pos);
      this.bus.publish("events.position.opened", "PositionOpened", {
        positionId,
        epic: pos.epic,
        direction: pos.direction,
        entryPrice: Number(fillPrice.toFixed(5)),
        quantity: Number(pos.quantity.toFixed(4)),
        stopLoss: Number(pos.stopLoss.toFixed(5)),
        takeProfit: Number(pos.takeProfit.toFixed(5)),
      });
      return;
    }

    // Reduce-only close fill: cancel sibling OCO orders & settle PnL
    const pos = order.positionId ? this.cache.removePosition(order.positionId) : undefined;
    if (!pos) return;

    // Cancel any remaining resting sibling orders in the same OCO group
    const siblings = [pos.stopOrderId, pos.tpOrderId].filter(
      (id): id is string => id !== null && id !== order.clientOrderId,
    );
    for (const sibId of siblings) {
      const sib = this.cache.getOrder(sibId);
      if (sib && (sib.status === "ACCEPTED" || sib.status === "SUBMITTED")) {
        sib.status = "CANCELED";
        this.ocoCancellations += 1;
        this.bus.publish("events.order.canceled", "OrderCanceled", {
          clientOrderId: sib.clientOrderId,
          positionId: pos.positionId,
          ocoGroupId: pos.ocoGroupId,
          reason: "OCO_CONTINGENCY_FILLED",
        });
      }
    }

    const diff = pos.direction === "BUY" ? fillPrice - pos.entryPrice : pos.entryPrice - fillPrice;
    const grossPnl = diff * pos.quantity;
    const totalCosts = pos.entryCommission + commission;
    const netPnl = grossPnl - totalCosts;
    this.cache.adjustCash(netPnl);

    const trade: ClosedTradeRecord = {
      positionId: pos.positionId,
      direction: pos.direction,
      entryIndex: pos.entryIndex,
      entryTime: pos.openedAtIso,
      exitTime: candle.isoTime,
      entryPrice: pos.entryPrice,
      exitPrice: fillPrice,
      quantity: pos.quantity,
      initialStop: pos.initialStop,
      stopLoss: pos.stopLoss,
      takeProfit: pos.takeProfit,
      initialRiskMoney: pos.initialRiskMoney,
      grossPnl,
      costs: totalCosts,
      netPnl,
      maePrice: pos.maePrice,
      mfePrice: pos.mfePrice,
      exitReason: reason === "ENTRY" ? "TIME_EXIT" : reason,
      barsHeld: Math.max(0, this.currentBarIndex - pos.entryIndex),
    };
    this.closedTrades.push(trade);

    this.bus.publish("events.position.closed", "PositionClosed", {
      positionId: pos.positionId,
      epic: pos.epic,
      exitPrice: Number(fillPrice.toFixed(5)),
      exitReason: trade.exitReason,
      netPnl: Number(netPnl.toFixed(2)),
      barsHeld: trade.barsHeld,
    });
  }

  private createRestingProtectiveOrder(params: {
    positionId: string;
    ocoGroupId: string;
    parentOrderId: string;
    epic: string;
    direction: OrderDirection;
    orderType: "STOP_MARKET" | "LIMIT";
    quantity: number;
    stopPrice?: number;
    limitPrice?: number;
    tag: string;
  }): SimOrder {
    this.orderSeq += 1;
    const clientOrderId = `SIM-ORD-${String(this.orderSeq).padStart(5, "0")}`;
    const order: SimOrder = {
      clientOrderId,
      parentOrderId: params.parentOrderId,
      ocoGroupId: params.ocoGroupId,
      positionId: params.positionId,
      epic: params.epic,
      direction: params.direction,
      orderType: params.orderType,
      quantity: params.quantity,
      limitPrice: params.limitPrice ?? null,
      stopPrice: params.stopPrice ?? null,
      reduceOnly: true,
      status: "ACCEPTED",
      submittedAtMs: this.clock.nowMs(),
      releaseAtMs: this.clock.nowMs(),
      filledAtMs: null,
      avgFillPrice: null,
      filledQty: 0,
      commission: 0,
      slippage: 0,
      tag: params.tag,
      rejectReason: null,
    };
    this.cache.putOrder(order);
    this.bus.publish("events.order.accepted", "OrderAccepted", {
      clientOrderId,
      positionId: params.positionId,
      ocoGroupId: params.ocoGroupId,
      orderType: params.orderType,
      stopPrice: order.stopPrice !== null ? Number(order.stopPrice.toFixed(5)) : null,
      limitPrice: order.limitPrice !== null ? Number(order.limitPrice.toFixed(5)) : null,
      tag: params.tag,
    });
    return order;
  }
}
