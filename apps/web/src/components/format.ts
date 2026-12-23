import type { AssetClass, CandleResolution, MarketRegimeType } from "@airbase/domain/types.ts";

export function fmtMoney(value: number | string | null | undefined, currency = "USD"): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.length === 3 ? currency : "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function fmtSignedMoney(value: number | null | undefined, currency = "USD"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${fmtMoney(value, currency)}`;
}

export function fmtNum(value: number | string | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtPrice(value: number | null | undefined, precision?: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const digits =
    typeof precision === "number" && precision >= 0 && precision <= 6
      ? precision
      : value >= 100
        ? 2
        : value >= 10
          ? 3
          : 5;
  return value.toFixed(digits);
}

export function fmtPct(value: number | string | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return `${num.toFixed(decimals)}%`;
}

export function fmtTime(value: string | number | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().replace("T", " ").slice(0, 19);
}

export function fmtShortTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().slice(11, 19);
}

export const REGIME_LABELS: Record<MarketRegimeType, string> = {
  STRONG_BULLISH_TREND: "Strong Bull Trend",
  WEAK_BULLISH_TREND: "Weak Bull Trend",
  STRONG_BEARISH_TREND: "Strong Bear Trend",
  WEAK_BEARISH_TREND: "Weak Bear Trend",
  SIDEWAYS_CONSOLIDATION: "Sideways Range",
  HIGH_VOLATILITY_EXPANSION: "High Vol Expansion",
  LOW_VOLATILITY_COMPRESSION: "Low Vol Compression",
  NEWS_DRIVEN_VOLATILITY: "News-Driven Vol",
  UNSTABLE_ABNORMAL: "Unstable / Abnormal",
};

export const ASSET_CLASS_LABELS: Record<AssetClass | "ALL", string> = {
  ALL: "All Classes",
  CURRENCIES: "FX",
  INDICES: "Indices",
  COMMODITIES: "Commodities",
  SHARES: "Shares",
  CRYPTO: "Crypto",
  BONDS: "Bonds",
  INTEREST_RATES: "Rates",
};

export const RESOLUTION_OPTIONS: Array<{ value: CandleResolution; label: string }> = [
  { value: "MINUTE", label: "1m" },
  { value: "MINUTE_5", label: "5m" },
  { value: "MINUTE_15", label: "15m" },
  { value: "MINUTE_30", label: "30m" },
  { value: "HOUR", label: "1h" },
  { value: "HOUR_4", label: "4h" },
  { value: "DAY", label: "1D" },
];
