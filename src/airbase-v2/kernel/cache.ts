import type { OrderDirection } from "../domain/types.ts";

/**
 * Unified Kernel Cache & Portfolio State (inspired by NautilusTrader's Cache + Portfolio).
 * Provides indexed, single-source-of-truth tracking for simulated and live orders,
 * positions, and mark-to-market equity.
 */

export type SimOrderType = "MARKET" | "LIMIT" | "STOP_MARKET";

export type SimOrderStatus =
  | "INITIALIZED"
  | "SUBMITTED"
  | "ACCEPTED"
  | "REJECTED"
  | "TRIGGERED"
  | "FILLED"
  | "CANCELED";

export interface SimOrder {
  clientOrderId: string;
  parentOrderId: string | null;
  ocoGroupId: string | null;
  positionId: string | null;
  epic: string;
  direction: OrderDirection;
  orderType: SimOrderType;
  quantity: number;
  limitPrice: number | null;
  stopPrice: number | null;
  reduceOnly: boolean;
  status: SimOrderStatus;
  submittedAtMs: number;
  releaseAtMs: number;
  filledAtMs: number | null;
  avgFillPrice: number | null;
  filledQty: number;
  commission: number;
  slippage: number;
  tag: string;
  rejectReason: string | null;
}

export interface SimPosition {
  positionId: string;
  epic: string;
  direction: OrderDirection;
  entryIndex: number;
  openedAtMs: number;
  openedAtIso: string;
  entryPrice: number;
  quantity: number;
  initialStop: number;
  stopLoss: number;
  takeProfit: number;
  initialRiskMoney: number;
  entryCommission: number;
  maePrice: number;
  mfePrice: number;
  movedBreakEven: boolean;
  stopOrderId: string | null;
  tpOrderId: string | null;
  ocoGroupId: string | null;
}

export class KernelCache {
  private orders = new Map<string, SimOrder>();
  private openPositions = new Map<string, SimPosition>();
  private cashBalance: number;
  private peakEquity: number;
  private maxDrawdownPct = 0;

  constructor(initialCash: number) {
    this.cashBalance = initialCash;
    this.peakEquity = initialCash;
  }

  getCashBalance(): number {
    return this.cashBalance;
  }

  adjustCash(delta: number): void {
    this.cashBalance += delta;
  }

  getPeakEquity(): number {
    return this.peakEquity;
  }

  getMaxDrawdownPct(): number {
    return this.maxDrawdownPct;
  }

  updateEquityMetrics(markToMarketEquity: number): number {
    if (markToMarketEquity > this.peakEquity) {
      this.peakEquity = markToMarketEquity;
    }
    const ddPct =
      this.peakEquity > 0 ? ((this.peakEquity - markToMarketEquity) / this.peakEquity) * 100 : 0;
    if (ddPct > this.maxDrawdownPct) {
      this.maxDrawdownPct = ddPct;
    }
    return ddPct;
  }

  putOrder(order: SimOrder): void {
    this.orders.set(order.clientOrderId, order);
  }

  getOrder(clientOrderId: string): SimOrder | undefined {
    return this.orders.get(clientOrderId);
  }

  getOpenOrders(epic?: string): SimOrder[] {
    return Array.from(this.orders.values()).filter(
      (o) =>
        (!epic || o.epic === epic) &&
        (o.status === "SUBMITTED" || o.status === "ACCEPTED" || o.status === "TRIGGERED"),
    );
  }

  getAllOrders(): SimOrder[] {
    return Array.from(this.orders.values());
  }

  putPosition(pos: SimPosition): void {
    this.openPositions.set(pos.positionId, pos);
  }

  getPosition(positionId: string): SimPosition | undefined {
    return this.openPositions.get(positionId);
  }

  getOpenPositions(epic?: string): SimPosition[] {
    return Array.from(this.openPositions.values()).filter((p) => !epic || p.epic === epic);
  }

  removePosition(positionId: string): SimPosition | undefined {
    const pos = this.openPositions.get(positionId);
    if (pos) this.openPositions.delete(positionId);
    return pos;
  }
}
