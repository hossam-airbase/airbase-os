export type BrokerEnvironment = "DEMO" | "LIVE";

export type AutomationMode = "OFF" | "MONITOR" | "MANAGE" | "FULL_AUTO";

export type AssetClass =
  | "CURRENCIES"
  | "INDICES"
  | "COMMODITIES"
  | "SHARES"
  | "CRYPTO"
  | "BONDS"
  | "INTEREST_RATES";

export type OrderDirection = "BUY" | "SELL";

export type CandleResolution =
  | "MINUTE"
  | "MINUTE_5"
  | "MINUTE_15"
  | "MINUTE_30"
  | "HOUR"
  | "HOUR_4"
  | "DAY";

export type MarketRegimeType =
  | "STRONG_BULLISH_TREND"
  | "WEAK_BULLISH_TREND"
  | "STRONG_BEARISH_TREND"
  | "WEAK_BEARISH_TREND"
  | "SIDEWAYS_CONSOLIDATION"
  | "HIGH_VOLATILITY_EXPANSION"
  | "LOW_VOLATILITY_COMPRESSION"
  | "NEWS_DRIVEN_VOLATILITY"
  | "UNSTABLE_ABNORMAL";

export type DataQualityStatus = "FRESH" | "DELAYED" | "STALE" | "MISSING" | "INVALID";

export type OrderLifecycleState =
  | "CREATED"
  | "VALIDATING"
  | "REJECTED"
  | "SUBMITTING"
  | "ACKNOWLEDGED"
  | "UNKNOWN"
  | "RECONCILING"
  | "PARTIALLY_FILLED"
  | "FILLED"
  | "CANCEL_PENDING"
  | "CANCELLED";

export type ApmeActionType =
  | "HOLD"
  | "MOVE_STOP"
  | "TRAIL_STOP"
  | "TAKE_PARTIAL_PROFIT"
  | "REDUCE_POSITION"
  | "CLOSE_POSITION"
  | "EMERGENCY_CLOSE"
  | "NO_ACTION";

export type StrategyLifecycleStage =
  | "RESEARCH"
  | "BACKTESTED"
  | "VALIDATED"
  | "DEMO"
  | "SHADOW"
  | "LIVE_PILOT"
  | "PRODUCTION"
  | "SUSPENDED";

export interface MarketCandle {
  time: number; // Unix seconds UTC
  isoTime: string;
  openBid: number;
  highBid: number;
  lowBid: number;
  closeBid: number;
  openAsk: number;
  highAsk: number;
  lowAsk: number;
  closeAsk: number;
  volume: number;
  source: "capital_com";
}

export interface BrokerQuote {
  epic: string;
  bid: number | null;
  ask: number | null;
  mid: number | null;
  spread: number | null;
  netChange: number | null;
  percentageChange: number | null;
  high: number | null;
  low: number | null;
  marketStatus: string;
  brokerTimestamp: string | null;
  receivedAt: number;
  quality: DataQualityStatus;
  source: "capital_com_rest" | "capital_com_ws";
}

export interface InstrumentSpec {
  epic: string;
  name: string;
  assetClass: AssetClass;
  baseCurrency: string | null;
  quoteCurrency: string | null;
  marketStatus: string;
  bid: number | null;
  ask: number | null;
  spread: number | null;
  percentageChange: number | null;
  minimumSize: number | null;
  maximumSize: number | null;
  sizeIncrement: number | null;
  contractMultiplier: number | null;
  pricePrecision: number | null;
  leverageFactor: number | null;
  minStopDistance: number | null;
  scalingFactor: number | null;
}

export interface BrokerAccountInfo {
  accountId: string;
  accountName: string;
  accountType: string;
  status: string;
  currency: string;
  preferred: boolean;
  balance: number;
  deposit: number;
  profitLoss: number;
  available: number;
  equity: number;
  hedgingMode: boolean | null;
  environment: BrokerEnvironment;
}

export interface BrokerPosition {
  dealId: string;
  dealReference: string | null;
  epic: string;
  instrumentName: string;
  direction: OrderDirection;
  size: number;
  level: number;
  currentBid: number | null;
  currentAsk: number | null;
  currentPrice: number | null;
  stopLevel: number | null;
  limitLevel: number | null;
  trailingStop: boolean;
  guaranteedStop: boolean;
  currency: string;
  contractSize: number | null;
  leverage: number | null;
  unrealizedPnl: number | null;
  createdDateUTC: string | null;
  marketStatus: string;
  environment: BrokerEnvironment;
}

export interface WorkingOrder {
  dealId: string;
  epic: string;
  instrumentName: string;
  direction: OrderDirection;
  orderType: string;
  size: number;
  level: number;
  stopLevel: number | null;
  limitLevel: number | null;
  currency: string;
  createdDateUTC: string | null;
  goodTillDate: string | null;
}

export interface BrokerActivityItem {
  dealId: string | null;
  epic: string | null;
  status: string | null;
  type: string | null;
  source: string | null;
  dateUTC: string | null;
  description: string | null;
  details: Record<string, unknown>;
}

export interface BrokerTransactionItem {
  reference: string;
  dateUtc: string;
  transactionType: string;
  instrumentName: string | null;
  size: number | null;
  currency: string;
  status: string;
}

export interface RiskPolicyConfig {
  version: number;
  maxRiskPerTradePct: number;
  maxDailyLossPct: number;
  maxPortfolioDrawdownPct: number;
  maxOpenPositions: number;
  maxInstrumentExposurePct: number;
  maxMarginUtilizationPct: number;
  maxSpreadPoints: number;
  requireStopLoss: boolean;
  leverageCapCurrencies: number;
  leverageCapIndices: number;
  leverageCapCommodities: number;
  leverageCapShares: number;
  leverageCapCrypto: number;
  leverageCapBonds: number;
  leverageCapRates: number;
  liveConfirmed: boolean;
}

export interface MarketRegimeResult {
  regime: MarketRegimeType;
  confidence: number;
  uncertainty: number;
  adx: number | null;
  plusDI: number | null;
  minusDI: number | null;
  atr: number | null;
  atrPct: number | null;
  bbWidth: number | null;
  rsi: number | null;
  macdHistogram: number | null;
  maSlopePct: number | null;
  realizedVolPct: number | null;
  rocPct: number | null;
  rationale: string[];
  classifiedAt: string;
}

export interface PositionHealthAssessment {
  dealId: string;
  epic: string;
  score: number; // -100 to +100 composite support metric
  trendAlignment: number; // 0 to 1
  momentumQuality: number; // 0 to 1
  structuralIntegrity: number; // 0 to 1
  liquidityQuality: number; // 0 to 1
  riskDeterioration: number; // 0 to 1
  rMultiple: number | null;
  initialRiskMoney: number | null;
  remainingRiskMoney: number | null;
  holdingMinutes: number | null;
  regime: MarketRegimeType;
  recommendedAction: ApmeActionType;
  proposedStopLevel: number | null;
  partialCloseSize: number | null;
  confidence: number;
  evidence: string[];
  expiresAt: string;
  policyVersion: string;
}

export interface AiAdvisoryResponse {
  decisionId: string;
  provider: "gemini" | "openai";
  model: string;
  instrument: string | null;
  positionId: string | null;
  action: ApmeActionType;
  marketRegime: MarketRegimeType;
  confidence: number;
  evidence: string[];
  riskAssessment: {
    thesisValid: boolean;
    recommendedStopChange: boolean;
    portfolioRiskIncreased: boolean;
    notes: string;
  };
  expiresAt: string;
  latencyMs: number;
}
