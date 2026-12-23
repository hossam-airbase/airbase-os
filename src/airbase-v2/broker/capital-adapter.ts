import type {
  AssetClass,
  BrokerAccountInfo,
  BrokerActivityItem,
  BrokerEnvironment,
  BrokerPosition,
  BrokerTransactionItem,
  CandleResolution,
  InstrumentSpec,
  MarketCandle,
  OrderDirection,
  WorkingOrder,
} from "../domain/types.ts";

export interface CapitalCredentials {
  apiKey: string;
  identifier: string;
  apiPassword: string;
}

export const CAPITAL_BASE_URLS: Record<BrokerEnvironment, string> = {
  DEMO: "https://demo-api-capital.backend-capital.com",
  LIVE: "https://api-capital.backend-capital.com",
};

export const CAPITAL_WS_URL = "wss://api-streaming-capital.backend-capital.com/connect";

export class CapitalBrokerError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number = 502,
  ) {
    super(message);
    this.name = "CapitalBrokerError";
  }
}

class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  constructor(private readonly capacity: number, private readonly refillPerSecond: number) {
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }
  async take(emergency = false): Promise<void> {
    if (emergency) return;
    while (true) {
      const now = Date.now();
      const elapsed = (now - this.lastRefill) / 1000;
      this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSecond);
      this.lastRefill = now;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  }
}

function mapAssetClass(rawType?: string): AssetClass {
  const t = (rawType ?? "").toUpperCase();
  if (t.includes("CURRENC") || t === "FOREX" || t === "FX") return "CURRENCIES";
  if (t.includes("INDIC")) return "INDICES";
  if (t.includes("COMMOD")) return "COMMODITIES";
  if (t.includes("SHARE") || t.includes("EQUIT")) return "SHARES";
  if (t.includes("CRYPTO")) return "CRYPTO";
  if (t.includes("BOND")) return "BONDS";
  if (t.includes("RATE")) return "INTEREST_RATES";
  return "CURRENCIES";
}

function parseNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/**
 * Full Capital.com REST BrokerAdapter (DEMO + LIVE) with rate-limit token buckets,
 * session keepalive/refresh, explicit account activation read-back, and zero synthetic fallbacks.
 */
export class CapitalComSession {
  readonly baseUrl: string;
  private cst: string | null = null;
  private securityToken: string | null = null;
  private lastActivityMs = 0;
  private activeAccountId: string | null = null;
  private verifiedAccountId: string | null = null;
  private hedgingMode: boolean | null = null;
  private authPromise: Promise<{ activeAccountId: string | null; accounts: BrokerAccountInfo[] }> | null = null;
  private readonly generalBucket = new TokenBucket(10, 8);
  private readonly sessionBucket = new TokenBucket(1, 0.8);
  private orderTimestamps: number[] = [];

  constructor(
    readonly environment: BrokerEnvironment,
    private readonly credentials: CapitalCredentials,
  ) {
    this.baseUrl = CAPITAL_BASE_URLS[environment];
  }

  getTokens(): { cst: string; securityToken: string } | null {
    if (!this.cst || !this.securityToken) return null;
    return { cst: this.cst, securityToken: this.securityToken };
  }

  getActiveAccountId(): string | null {
    return this.activeAccountId;
  }

  getVerifiedAccountId(): string | null {
    return this.verifiedAccountId;
  }

  getHedgingMode(): boolean | null {
    return this.hedgingMode;
  }

  getLastActivityMs(): number {
    return this.lastActivityMs;
  }

  private async request<T>(
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    opts?: {
      body?: unknown;
      params?: Record<string, string | number | undefined>;
      requireAuth?: boolean;
      emergency?: boolean;
      isOrderWrite?: boolean;
      retriedAfter401?: boolean;
    },
  ): Promise<{ data: T; headers: Headers }> {
    const requireAuth = opts?.requireAuth ?? true;
    if (requireAuth) {
      await this.ensureFreshSession();
    }
    if (opts?.isOrderWrite) {
      const hourAgo = Date.now() - 3600_000;
      this.orderTimestamps = this.orderTimestamps.filter((ts) => ts > hourAgo);
      if (this.orderTimestamps.length >= 980 && !opts.emergency) {
        throw new CapitalBrokerError(
          "Capital.com hourly order creation budget nearing limit (1,000/hr).",
          "CAPITAL_HOURLY_ORDER_BUDGET",
          429,
        );
      }
      this.orderTimestamps.push(Date.now());
    }

    await this.generalBucket.take(opts?.emergency);

    const qs = new URLSearchParams();
    if (opts?.params) {
      for (const [k, v] of Object.entries(opts.params)) {
        if (v !== undefined && v !== "") qs.set(k, String(v));
      }
    }
    const url = `${this.baseUrl}${path}${qs.toString() ? `?${qs.toString()}` : ""}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (path === "/api/v1/session" && method === "POST") {
      headers["X-CAP-API-KEY"] = this.credentials.apiKey;
    } else if (this.cst && this.securityToken) {
      headers["CST"] = this.cst;
      headers["X-SECURITY-TOKEN"] = this.securityToken;
    }
    if (opts?.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new CapitalBrokerError(
        err instanceof Error ? `Capital.com network failure: ${err.message}` : "Capital.com network failure.",
        "CAPITAL_NETWORK_ERROR",
        502,
      );
    }

    this.lastActivityMs = Date.now();
    const rawText = await response.text();
    let parsed: unknown = {};
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { raw: rawText.slice(0, 300) };
      }
    }

    if (!response.ok) {
      const errCode =
        typeof parsed === "object" && parsed && "errorCode" in parsed
          ? String((parsed as { errorCode: unknown }).errorCode)
          : `HTTP_${response.status}`;

      // Transparent single-flight re-auth retry for safe GET reads ONLY (never retry order writes!)
      if (
        response.status === 401 &&
        method === "GET" &&
        requireAuth &&
        !opts?.retriedAfter401
      ) {
        this.cst = null;
        this.securityToken = null;
        await this.authenticate(true);
        return this.request<T>(method, path, { ...opts, retriedAfter401: true });
      }

      if (response.status === 401 && path !== "/api/v1/session") {
        this.cst = null;
        this.securityToken = null;
      }
      throw new CapitalBrokerError(
        `Capital.com rejected request (${errCode}).`,
        errCode,
        response.status === 401 ? 409 : response.status === 429 ? 429 : 502,
      );
    }

    return { data: parsed as T, headers: response.headers };
  }

  private async ensureFreshSession(): Promise<void> {
    const stale = Date.now() - this.lastActivityMs >= 8 * 60_000;
    if (!this.cst || !this.securityToken) {
      await this.authenticate(true);
      return;
    }
    if (stale) {
      // Attempt lightweight ping first so we don't burn POST /api/v1/session rate limit
      try {
        await this.generalBucket.take();
        const res = await fetch(`${this.baseUrl}/api/v1/ping`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            CST: this.cst,
            "X-SECURITY-TOKEN": this.securityToken,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(8_000),
        });
        if (res.ok) {
          this.lastActivityMs = Date.now();
          return;
        }
      } catch {
        // Fall through to full re-auth
      }
      await this.authenticate(true);
    }
  }

  async authenticate(force = false): Promise<{
    activeAccountId: string | null;
    accounts: BrokerAccountInfo[];
  }> {
    if (!force && this.cst && this.securityToken && Date.now() - this.lastActivityMs < 7.5 * 60_000) {
      const accounts = await this.discoverAccounts();
      return { activeAccountId: this.activeAccountId, accounts };
    }
    // Single-flight mutex prevents concurrent requests from stampeding POST /api/v1/session
    if (this.authPromise) {
      return this.authPromise;
    }
    this.authPromise = (async () => {
      try {
        await this.sessionBucket.take();
        const res = await this.request<{ currentAccountId?: string }>("POST", "/api/v1/session", {
          requireAuth: false,
          body: {
            identifier: this.credentials.identifier,
            password: this.credentials.apiPassword,
            encryptedPassword: false,
          },
        });
        const cst = res.headers.get("CST") ?? res.headers.get("cst");
        const sec = res.headers.get("X-SECURITY-TOKEN") ?? res.headers.get("x-security-token");
        if (!cst || !sec) {
          throw new CapitalBrokerError(
            "Capital.com authentication succeeded without returning session tokens.",
            "CAPITAL_TOKENS_MISSING",
            502,
          );
        }
        this.cst = cst;
        this.securityToken = sec;
        this.activeAccountId = res.data.currentAccountId ?? null;
        this.lastActivityMs = Date.now();
        const accounts = await this.discoverAccounts();
        return { activeAccountId: this.activeAccountId, accounts };
      } finally {
        this.authPromise = null;
      }
    })();
    return this.authPromise;
  }

  async discoverAccounts(): Promise<BrokerAccountInfo[]> {
    const [acctRes, sessionRes] = await Promise.all([
      this.request<{ accounts?: Array<Record<string, unknown>> }>("GET", "/api/v1/accounts"),
      this.request<{ accountId?: string; currentAccountId?: string }>("GET", "/api/v1/session"),
    ]);
    this.activeAccountId = sessionRes.data.currentAccountId ?? sessionRes.data.accountId ?? this.activeAccountId;

    let hedging: boolean | null = null;
    try {
      const prefRes = await this.request<{ hedgingMode?: boolean }>("GET", "/api/v1/accounts/preferences");
      hedging = typeof prefRes.data.hedgingMode === "boolean" ? prefRes.data.hedgingMode : null;
      this.hedgingMode = hedging;
    } catch {
      hedging = this.hedgingMode;
    }

    const rawAccounts = acctRes.data.accounts ?? [];
    return rawAccounts.map((a) => {
      const balObj = (a.balance as Record<string, unknown> | undefined) ?? {};
      const balance = parseNum(balObj.balance) ?? 0;
      const profitLoss = parseNum(balObj.profitLoss) ?? 0;
      const deposit = parseNum(balObj.deposit) ?? 0;
      const available = parseNum(balObj.available) ?? 0;
      return {
        accountId: String(a.accountId ?? ""),
        accountName: String(a.accountName ?? a.accountId ?? ""),
        accountType: String(a.accountType ?? "CFD"),
        status: String(a.status ?? "UNKNOWN"),
        currency: String(a.currency ?? "USD"),
        preferred: Boolean(a.preferred),
        balance,
        deposit,
        profitLoss,
        available,
        equity: balance + profitLoss,
        hedgingMode: hedging,
        environment: this.environment,
      };
    });
  }

  async activateAccount(accountId: string): Promise<BrokerAccountInfo> {
    if (this.activeAccountId !== accountId) {
      await this.request("PUT", "/api/v1/session", { body: { accountId } });
    }
    // Independent read-back verification per Airbase contract
    const sessionRes = await this.request<{ accountId?: string; currentAccountId?: string }>("GET", "/api/v1/session");
    const confirmedId = sessionRes.data.currentAccountId ?? sessionRes.data.accountId;
    if (confirmedId !== accountId) {
      throw new CapitalBrokerError(
        "Broker read-back did not confirm the requested active account.",
        "BROKER_ACCOUNT_SWITCH_NOT_VERIFIED",
        502,
      );
    }
    this.activeAccountId = confirmedId;
    this.verifiedAccountId = confirmedId;
    const accounts = await this.discoverAccounts();
    const matched = accounts.find((a) => a.accountId === confirmedId);
    if (!matched) {
      throw new CapitalBrokerError(
        "Activated account not found in broker account discovery list.",
        "CAPITAL_ACCOUNT_NOT_FOUND",
        502,
      );
    }
    return matched;
  }

  async setHedgingMode(hedgingMode: boolean): Promise<boolean> {
    await this.request("PUT", "/api/v1/accounts/preferences", { body: { hedgingMode } });
    const prefRes = await this.request<{ hedgingMode?: boolean }>("GET", "/api/v1/accounts/preferences");
    this.hedgingMode = typeof prefRes.data.hedgingMode === "boolean" ? prefRes.data.hedgingMode : hedgingMode;
    return this.hedgingMode;
  }

  async searchMarkets(searchTerm?: string, epics?: string[]): Promise<InstrumentSpec[]> {
    const res = await this.request<{ markets?: Array<Record<string, unknown>> }>("GET", "/api/v1/markets", {
      params: {
        searchTerm: searchTerm?.trim() || undefined,
        epics: epics && epics.length ? epics.slice(0, 50).join(",") : undefined,
      },
    });
    const list = res.data.markets ?? [];
    return list.map((m) => {
      const bid = parseNum(m.bid);
      const ask = parseNum(m.offer);
      const spread = bid !== null && ask !== null ? Number((ask - bid).toFixed(6)) : null;
      return {
        epic: String(m.epic ?? ""),
        name: String(m.instrumentName ?? m.epic ?? ""),
        assetClass: mapAssetClass(typeof m.instrumentType === "string" ? m.instrumentType : undefined),
        baseCurrency: null,
        quoteCurrency: null,
        marketStatus: String(m.marketStatus ?? "UNKNOWN"),
        bid,
        ask,
        spread,
        percentageChange: parseNum(m.percentageChange),
        minimumSize: null,
        maximumSize: null,
        sizeIncrement: null,
        contractMultiplier: null,
        pricePrecision: parseNum(m.decimalPlacesFactor),
        leverageFactor: parseNum(m.leverageFactor),
        minStopDistance: null,
        scalingFactor: parseNum(m.scalingFactor),
      };
    });
  }

  async getMarketDetail(epic: string): Promise<InstrumentSpec> {
    const res = await this.request<Record<string, unknown>>("GET", `/api/v1/markets/${encodeURIComponent(epic)}`);
    const inst = (res.data.instrument as Record<string, unknown> | undefined) ?? {};
    const rules = (res.data.dealingRules as Record<string, unknown> | undefined) ?? {};
    const snap = (res.data.snapshot as Record<string, unknown> | undefined) ?? {};
    const bid = parseNum(snap.bid);
    const ask = parseNum(snap.offer);
    const minDeal = (rules.minDealSize as Record<string, unknown> | undefined) ?? {};
    const maxDeal = (rules.maxDealSize as Record<string, unknown> | undefined) ?? {};
    const incDeal = (rules.minSizeIncrement as Record<string, unknown> | undefined) ?? {};
    const minStop = (rules.minNormalStopOrLimitDistance as Record<string, unknown> | undefined) ?? {};
    const currencies = Array.isArray(inst.currencies) ? (inst.currencies as Array<Record<string, unknown>>) : [];

    return {
      epic: String(inst.epic ?? epic),
      name: String(inst.name ?? epic),
      assetClass: mapAssetClass(typeof inst.type === "string" ? inst.type : undefined),
      baseCurrency: typeof currencies[0]?.code === "string" ? String(currencies[0].code) : null,
      quoteCurrency: typeof currencies[0]?.symbol === "string" ? String(currencies[0].symbol) : null,
      marketStatus: String(snap.marketStatus ?? "UNKNOWN"),
      bid,
      ask,
      spread: bid !== null && ask !== null ? Number((ask - bid).toFixed(6)) : null,
      percentageChange: parseNum(snap.percentageChange),
      minimumSize: parseNum(minDeal.value),
      maximumSize: parseNum(maxDeal.value),
      sizeIncrement: parseNum(incDeal.value),
      contractMultiplier: parseNum(inst.lotSize) ?? 1,
      pricePrecision: parseNum(snap.decimalPlacesFactor),
      leverageFactor: parseNum(inst.marginFactor) ? Number((100 / (parseNum(inst.marginFactor) ?? 100)).toFixed(2)) : null,
      minStopDistance: parseNum(minStop.value),
      scalingFactor: parseNum(snap.scalingFactor),
    };
  }

  async getHistoricalCandles(
    epic: string,
    resolution: CandleResolution,
    max = 300,
  ): Promise<MarketCandle[]> {
    const res = await this.request<{ prices?: Array<Record<string, unknown>> }>(
      "GET",
      `/api/v1/prices/${encodeURIComponent(epic)}`,
      { params: { resolution, max: Math.min(1000, Math.max(10, max)) } },
    );
    const prices = res.data.prices ?? [];
    const candles: MarketCandle[] = [];
    for (const p of prices) {
      const isoRaw = String(p.snapshotTimeUTC ?? p.snapshotTime ?? "");
      const parsedMs = isoRaw ? Date.parse(isoRaw.endsWith("Z") ? isoRaw : `${isoRaw}Z`) : NaN;
      if (!Number.isFinite(parsedMs)) continue;
      const open = (p.openPrice as Record<string, unknown> | undefined) ?? {};
      const high = (p.highPrice as Record<string, unknown> | undefined) ?? {};
      const low = (p.lowPrice as Record<string, unknown> | undefined) ?? {};
      const close = (p.closePrice as Record<string, unknown> | undefined) ?? {};

      const openBid = parseNum(open.bid);
      const highBid = parseNum(high.bid);
      const lowBid = parseNum(low.bid);
      const closeBid = parseNum(close.bid);
      if (openBid === null || highBid === null || lowBid === null || closeBid === null) continue;

      candles.push({
        time: Math.floor(parsedMs / 1000),
        isoTime: new Date(parsedMs).toISOString(),
        openBid,
        highBid,
        lowBid,
        closeBid,
        openAsk: parseNum(open.ask) ?? openBid,
        highAsk: parseNum(high.ask) ?? highBid,
        lowAsk: parseNum(low.ask) ?? lowBid,
        closeAsk: parseNum(close.ask) ?? closeBid,
        volume: parseNum(p.lastTradedVolume) ?? 0,
        source: "capital_com",
      });
    }
    return candles.sort((a, b) => a.time - b.time);
  }

  async getPositions(): Promise<BrokerPosition[]> {
    const res = await this.request<{ positions?: Array<Record<string, unknown>> }>("GET", "/api/v1/positions");
    const list = res.data.positions ?? [];
    return list.map((item) => {
      const pos = (item.position as Record<string, unknown> | undefined) ?? {};
      const mkt = (item.market as Record<string, unknown> | undefined) ?? {};
      const dir = String(pos.direction ?? "BUY").toUpperCase() as OrderDirection;
      const bid = parseNum(mkt.bid);
      const ask = parseNum(mkt.offer);
      const currentPrice = dir === "BUY" ? bid : ask;
      return {
        dealId: String(pos.dealId ?? ""),
        dealReference: typeof pos.dealReference === "string" ? pos.dealReference : null,
        epic: String(mkt.epic ?? ""),
        instrumentName: String(mkt.instrumentName ?? mkt.epic ?? ""),
        direction: dir,
        size: parseNum(pos.size) ?? 0,
        level: parseNum(pos.level) ?? 0,
        currentBid: bid,
        currentAsk: ask,
        currentPrice,
        stopLevel: parseNum(pos.stopLevel),
        limitLevel: parseNum(pos.limitLevel),
        trailingStop: Boolean(pos.trailingStop),
        guaranteedStop: Boolean(pos.guaranteedStop),
        currency: String(pos.currency ?? "USD"),
        contractSize: parseNum(pos.contractSize),
        leverage: parseNum(pos.leverage),
        unrealizedPnl: parseNum(pos.upl),
        createdDateUTC: typeof pos.createdDateUTC === "string" ? pos.createdDateUTC : null,
        marketStatus: String(mkt.marketStatus ?? "UNKNOWN"),
        environment: this.environment,
      };
    });
  }

  async getWorkingOrders(): Promise<WorkingOrder[]> {
    const res = await this.request<{ workingOrders?: Array<Record<string, unknown>> }>(
      "GET",
      "/api/v1/workingorders",
    );
    return (res.data.workingOrders ?? []).map((item) => {
      const wo = (item.workingOrderData as Record<string, unknown> | undefined) ??
        (item.workingOrder as Record<string, unknown> | undefined) ?? {};
      const mkt = (item.marketData as Record<string, unknown> | undefined) ??
        (item.market as Record<string, unknown> | undefined) ?? {};
      return {
        dealId: String(wo.dealId ?? ""),
        epic: String(mkt.epic ?? wo.epic ?? ""),
        instrumentName: String(mkt.instrumentName ?? mkt.epic ?? ""),
        direction: String(wo.direction ?? "BUY").toUpperCase() as OrderDirection,
        orderType: String(wo.orderType ?? "LIMIT"),
        size: parseNum(wo.orderSize ?? wo.size) ?? 0,
        level: parseNum(wo.orderLevel ?? wo.level) ?? 0,
        stopLevel: parseNum(wo.stopLevel),
        limitLevel: parseNum(wo.profitLevel ?? wo.limitLevel),
        currency: String(wo.currencyCode ?? wo.currency ?? "USD"),
        createdDateUTC: typeof wo.createdDateUTC === "string" ? wo.createdDateUTC : null,
        goodTillDate: typeof wo.goodTillDateUTC === "string" ? wo.goodTillDateUTC : null,
      };
    });
  }

  async getActivity(lastPeriodSeconds = 86400): Promise<BrokerActivityItem[]> {
    const res = await this.request<{ activities?: Array<Record<string, unknown>> }>(
      "GET",
      "/api/v1/history/activity",
      { params: { lastPeriod: Math.min(86400, Math.max(60, lastPeriodSeconds)), detailed: "true" } },
    );
    return (res.data.activities ?? []).map((a) => ({
      dealId: typeof a.dealId === "string" ? a.dealId : null,
      epic: typeof a.epic === "string" ? a.epic : null,
      status: typeof a.status === "string" ? a.status : null,
      type: typeof a.type === "string" ? a.type : null,
      source: typeof a.source === "string" ? a.source : null,
      dateUTC: typeof a.dateUTC === "string" ? a.dateUTC : typeof a.date === "string" ? a.date : null,
      description: typeof a.description === "string" ? a.description : null,
      details: (a.details as Record<string, unknown> | undefined) ?? {},
    }));
  }

  async getTransactions(lastPeriodSeconds = 86400): Promise<BrokerTransactionItem[]> {
    const res = await this.request<{ transactions?: Array<Record<string, unknown>> }>(
      "GET",
      "/api/v1/history/transactions",
      { params: { lastPeriod: Math.min(86400, Math.max(60, lastPeriodSeconds)) } },
    );
    return (res.data.transactions ?? []).map((t) => ({
      reference: String(t.reference ?? ""),
      dateUtc: String(t.dateUtc ?? t.date ?? ""),
      transactionType: String(t.transactionType ?? ""),
      instrumentName: typeof t.instrumentName === "string" ? t.instrumentName : null,
      size: parseNum(t.size),
      currency: String(t.currency ?? "USD"),
      status: String(t.status ?? "UNKNOWN"),
    }));
  }

  async openPosition(params: {
    epic: string;
    direction: OrderDirection;
    size: number;
    stopLevel?: number | null;
    profitLevel?: number | null;
    guaranteedStop?: boolean;
    trailingStop?: boolean;
  }): Promise<{ dealReference: string; confirmation: Record<string, unknown> }> {
    const body: Record<string, unknown> = {
      epic: params.epic,
      direction: params.direction,
      size: params.size,
      guaranteedStop: Boolean(params.guaranteedStop),
      trailingStop: Boolean(params.trailingStop),
    };
    if (params.stopLevel !== null && params.stopLevel !== undefined) body.stopLevel = params.stopLevel;
    if (params.profitLevel !== null && params.profitLevel !== undefined) body.profitLevel = params.profitLevel;

    const createRes = await this.request<{ dealReference: string }>("POST", "/api/v1/positions", {
      body,
      isOrderWrite: true,
    });
    const confirm = await this.getConfirmation(createRes.data.dealReference);
    return { dealReference: createRes.data.dealReference, confirmation: confirm };
  }

  async modifyPosition(params: {
    dealId: string;
    stopLevel?: number | null;
    profitLevel?: number | null;
    trailingStop?: boolean;
  }): Promise<{ dealReference: string; confirmation: Record<string, unknown> }> {
    const body: Record<string, unknown> = {};
    if (params.stopLevel !== undefined) body.stopLevel = params.stopLevel;
    if (params.profitLevel !== undefined) body.profitLevel = params.profitLevel;
    if (params.trailingStop !== undefined) body.trailingStop = params.trailingStop;

    const res = await this.request<{ dealReference: string }>(
      "PUT",
      `/api/v1/positions/${encodeURIComponent(params.dealId)}`,
      { body, emergency: true },
    );
    const confirmation = await this.getConfirmation(res.data.dealReference);
    return { dealReference: res.data.dealReference, confirmation };
  }

  async closePosition(dealId: string, emergency = false): Promise<{ dealReference: string; confirmation: Record<string, unknown> }> {
    const res = await this.request<{ dealReference: string }>(
      "DELETE",
      `/api/v1/positions/${encodeURIComponent(dealId)}`,
      { emergency },
    );
    const confirmation = await this.getConfirmation(res.data.dealReference);
    return { dealReference: res.data.dealReference, confirmation };
  }

  async cancelWorkingOrder(dealId: string): Promise<{ dealReference: string }> {
    const res = await this.request<{ dealReference: string }>(
      "DELETE",
      `/api/v1/workingorders/${encodeURIComponent(dealId)}`,
    );
    return { dealReference: res.data.dealReference };
  }

  async getConfirmation(dealReference: string): Promise<Record<string, unknown>> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await this.request<Record<string, unknown>>(
          "GET",
          `/api/v1/confirms/${encodeURIComponent(dealReference)}`,
        );
        return res.data;
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new CapitalBrokerError("Unable to retrieve deal confirmation.", "CONFIRM_UNAVAILABLE", 502);
  }

  async logout(): Promise<void> {
    if (!this.cst || !this.securityToken) return;
    try {
      await this.request("DELETE", "/api/v1/session", { requireAuth: false, emergency: true });
    } catch {
      // Ignore logout failure during cleanup
    } finally {
      this.cst = null;
      this.securityToken = null;
    }
  }
}
