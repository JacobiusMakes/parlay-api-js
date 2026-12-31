/**
 * ParlayAPI JavaScript / TypeScript SDK.
 *
 * Zero-dependency fetch-based client for https://parlay-api.com, mirroring
 * the official Python SDK (pip install parlay-api). Works in Node.js 18+
 * (native fetch) and modern browsers.
 *
 * Read the public odds sample without an account:
 *
 *   import { ParlayAPI } from "parlay-api";
 *   const board = await new ParlayAPI().previewOdds("nba");
 *   console.log(board.sport_key, board.events_returned);
 *
 * With a key (free tier: 1,000 credits/month, no card):
 *
 *   const client = new ParlayAPI({ apiKey: "YOUR_KEY" });
 *   const props = await client.props("basketball_nba", {
 *     markets: ["player_points", "player_rebounds"],
 *     bookmakers: ["draftkings", "fanduel"],
 *   });
 *
 * Migrating from the-odds-api: pass `toaCompat: true` and the client calls
 * compatible /v4 paths for supported methods. Check the endpoints and fields
 * your application uses before you switch.
 */

declare const process:
  | { env?: Record<string, string | undefined> }
  | undefined;

export const VERSION = "0.9.0";

const DEFAULT_BASE_URL = "https://parlay-api.com";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_USER_AGENT = `parlay-api-js/${VERSION}`;

/* ------------------------------------------------------------------ */
/* Errors                                                             */
/* ------------------------------------------------------------------ */

/** Base error for all SDK failures. */
export class ParlayAPIError extends Error {
  /** HTTP status code, when the error came from an HTTP response. */
  status?: number;
  /** The service's error code, where it sends one. */
  code?: string;
  /** The service's advice, where it sends one. */
  hint?: string;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ParlayAPIError";
    this.status = status;
  }
}

/** The API key is missing, malformed, or revoked (HTTP 401). */
export class InvalidAPIKeyError extends ParlayAPIError {
  constructor(message: string) {
    super(message, 401);
    this.name = "InvalidAPIKeyError";
  }
}

/** The account hit its monthly credit cap (HTTP 403). */
export class CreditLimitExceededError extends ParlayAPIError {
  constructor(message: string) {
    super(message, 403);
    this.name = "CreditLimitExceededError";
  }
}

/** The per-second rate limit fired (HTTP 429). */
export class RateLimitedError extends ParlayAPIError {
  constructor(message: string) {
    super(message, 429);
    this.name = "RateLimitedError";
  }
}

/** The requested feature requires a higher tier (HTTP 403). */
export class TierGatedError extends ParlayAPIError {
  constructor(message: string) {
    super(message, 403);
    this.name = "TierGatedError";
  }
}

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

/** Snapshot of API key usage state, parsed from x-requests-* headers. */
export interface Quota {
  requestsUsed: number | null;
  requestsRemaining: number | null;
  requestsLast: number | null;
}

export interface Sport {
  key: string;
  group: string;
  title: string;
  description: string;
  active: boolean;
  has_outrights?: boolean;
  [extra: string]: unknown;
}

export interface Outcome {
  name: string;
  price: number;
  point?: number;
  description?: string;
  [extra: string]: unknown;
}

export interface Market {
  key: string;
  last_update?: string;
  outcomes: Outcome[];
  [extra: string]: unknown;
}

export interface Bookmaker {
  key: string;
  title: string;
  last_update?: string;
  markets: Market[];
  [extra: string]: unknown;
}

/** One event with nested bookmakers, markets, and outcomes. */
export interface OddsEvent {
  id: string;
  sport_key: string;
  sport_title?: string;
  commence_time: string;
  home_team: string | null;
  away_team: string | null;
  bookmakers: Bookmaker[];
  [extra: string]: unknown;
}

/** A public odds sample for one supported sport, including successful empty boards. */
export interface OddsPreview {
  demo: true;
  sport_key: string;
  events_returned: number;
  events: OddsEvent[];
  [extra: string]: unknown;
}

export interface EventSummary {
  id: string;
  sport_key: string;
  sport_title?: string;
  commence_time: string;
  home_team: string | null;
  away_team: string | null;
  [extra: string]: unknown;
}

/** One (book, player, market, line) prop row. */
export interface PropRow {
  sport_key?: string;
  event_id?: string;
  bookmaker?: string;
  /** The player. Live rows use this name. */
  player?: string;
  /** Sandbox rows repeat the player here; live rows do not send it. */
  player_name?: string;
  /** The market as a key, such as "player_points". */
  market_key?: string;
  /** Live rows: the market's label, such as "Points". */
  market?: string;
  home_team?: string;
  away_team?: string;
  commence_time?: string;
  canonical_event_id?: string;
  /** ISO 8601 time of the price. */
  last_update?: string;
  age_seconds?: number;
  line?: number | null;
  over_price?: number | null;
  under_price?: number | null;
  [extra: string]: unknown;
}

/** Whether the last props or closing-odds answer left rows out. */
export interface Page {
  more: boolean;
  /** Pass as `offset` to read the next page. */
  nextOffset: number | null;
}

export type JsonRecord = Record<string, unknown>;

type ParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<string | number>;

type Params = Record<string, ParamValue>;

export interface ParlayAPIOptions {
  /**
   * Your ParlayAPI key. Optional: keyless endpoints (sports, sandbox,
   * status) work without one, so you can explore before signing up.
   * Falls back to PARLAY_API_KEY, then PARLAYAPI_KEY, in Node.
   */
  apiKey?: string;
  /** Override for testing or self-hosted instances. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Default 30000. */
  timeout?: number;
  /** Additional attempts after an explicit HTTP 429. Default 0. */
  maxRetries?: number;
  /** Custom User-Agent header (Node only; browsers ignore it). */
  userAgent?: string;
  /**
   * Route data methods through the keyless /v1/sandbox mirror, which
   * serves realistic synthetic data and costs no credits. Great for
   * development and CI. Methods without a sandbox twin fall through to
   * the live path.
   */
  sandbox?: boolean;
  /**
   * the-odds-api compatibility mode: route sports/odds/events/scores and
   * historicalOdds through compatible /v4 paths.
   */
  toaCompat?: boolean;
  /** Bring-your-own fetch (for tests or exotic runtimes). */
  fetch?: typeof fetch;
}

export interface OddsOptions {
  regions?: string;
  markets?: string | ReadonlyArray<string>;
  bookmakers?: string | ReadonlyArray<string>;
  oddsFormat?: "american" | "decimal";
  dateFormat?: "iso" | "unix";
  eventIds?: ReadonlyArray<string>;
  commenceTimeFrom?: string;
  commenceTimeTo?: string;
  /** Include live (in-play) events too. */
  includeLive?: boolean;
}

export interface PropsOptions {
  markets?: string | ReadonlyArray<string>;
  bookmakers?: string | ReadonlyArray<string>;
  player?: string;
  eventId?: string;
  oddsFormat?: "american" | "decimal";
  /** "midpoint" (default, zero-vig) or "effective" per-book payout odds. */
  dfsOdds?: "midpoint" | "effective";
  limit?: number;
  offset?: number;
}

export interface ArbitrageOptions {
  /** Minimum calculated profit in percent, e.g. 1.5 for 1.5%. */
  minProfit?: number;
  excludeExchanges?: boolean;
  markets?: string | ReadonlyArray<string>;
  limit?: number;
}

export interface EvOptions {
  /**
   * Preferred book whose no-vig line anchors the fair price. The value sent
   * by default, "pinnacle", is not served, so another book from the service's
   * fallback list is used. The response names it in sharp_book.bookmaker.
   */
  sharpBook?: string;
  /** Minimum edge in percent, e.g. 3 for 3%. */
  minEdge?: number;
  markets?: string | ReadonlyArray<string>;
  limit?: number;
}

export interface HistoricalOddsOptions {
  regions?: string;
  markets?: string | ReadonlyArray<string>;
  oddsFormat?: "american" | "decimal";
}

export interface ClosingOddsOptions {
  markets?: string | ReadonlyArray<string>;
  bookmakers?: string | ReadonlyArray<string>;
  season?: string | number;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  player?: string;
  oddsFormat?: "american" | "decimal";
  /** Page size. A larger result is cut: see `lastPage`. */
  limit?: number;
  offset?: number;
}

export interface PredictionMarketsOptions {
  /** Comma list or array of sources, e.g. "kalshi,polymarket". */
  sources?: string | ReadonlyArray<string>;
}

export interface PredictionMarketSearchOptions {
  sources?: string | ReadonlyArray<string>;
  limit?: number;
  minVolume?: number;
  sort?: string;
  includeClosed?: boolean;
}

export interface VerdictOptions {
  sport: string;
  side: string;
  market?: string;
  home?: string;
  away?: string;
  event?: string;
  team?: string;
  player?: string;
  line?: number;
  book?: string;
  price?: string | number;
  region?: string;
  books?: string | ReadonlyArray<string>;
  bankroll?: number;
  kelly?: number;
  sharpBook?: string;
}

export interface ParlayVerdictLeg {
  sport: string;
  market?: string;
  side: string;
  home?: string;
  away?: string;
  team?: string;
  player?: string;
  line?: number;
  [extra: string]: unknown;
}

export interface ParlayVerdictOptions {
  region?: string;
  books?: string | ReadonlyArray<string>;
  book?: string;
  stake?: number;
  bankroll?: number;
  kelly?: number;
  sharpBook?: string;
}

export interface BestBetsOptions {
  region?: string;
  books?: string | ReadonlyArray<string>;
  limit?: number;
  minEdge?: number;
  minBooks?: number;
  markets?: string | ReadonlyArray<string>;
}

export interface MiddlesOptions {
  /** Minimum window width in points/runs/goals. Default 1.0. */
  minGap?: number;
  markets?: string | ReadonlyArray<string>;
  includeProps?: boolean;
}

export type DevigMethod = "multiplicative" | "additive" | "power";

/* ------------------------------------------------------------------ */
/* Math helpers (no network)                                          */
/* ------------------------------------------------------------------ */

/** Convert American odds to implied probability. */
export function americanToImplied(american: number): number {
  if (american > 0) return 100 / (american + 100);
  return -american / (-american + 100);
}

/**
 * Fractional overround across all outcomes of one market from one bookmaker.
 * Prices must refer to the same event, line and observation time.
 */
export function marketHold(prices: ReadonlyArray<number>): number {
  if (!Array.isArray(prices) || prices.length < 2) {
    throw new ParlayAPIError("Include at least two prices for one complete market.");
  }
  let total = 0;
  for (const price of prices) {
    if (!Number.isFinite(price) || Math.abs(price) < 100) {
      throw new ParlayAPIError("American prices must be finite and at most -100 or at least +100.");
    }
    total += americanToImplied(price);
  }
  return total - 1;
}

/** Convert American odds to decimal odds. */
export function americanToDecimal(american: number): number {
  if (american === 0) return 1;
  if (american > 0) return american / 100 + 1;
  return 100 / -american + 1;
}

/** Convert decimal odds to American odds (rounded to int). */
export function decimalToAmerican(decimal: number): number {
  if (decimal <= 1) return 0;
  if (decimal >= 2) return Math.round((decimal - 1) * 100);
  return Math.round(-100 / (decimal - 1));
}

/** Convert implied probability to American odds (rounded). */
export function impliedToAmerican(prob: number): number {
  if (prob <= 0 || prob >= 1) {
    throw new ParlayAPIError(`prob must be in (0, 1), got ${prob}`);
  }
  if (prob < 0.5) return Math.round((1 / prob - 1) * 100);
  return Math.round((-100 * prob) / (1 - prob));
}

/**
 * Remove the vig from a complete two-way market with American odds.
 * Use devigDecimal for decimal odds. Include both sides from the same book and line.
 * Returns [fairOverProb, fairUnderProb] summing to 1.0.
 *
 * Methods:
 *   "multiplicative" (default): each leg divided by the probability sum.
 *   "additive": distributes the vig equally across both legs.
 *   "power": raise both probabilities to an exponent that makes them sum to one.
 */
export function devig(
  overPrice: number,
  underPrice: number,
  method: DevigMethod = "multiplicative"
): [number, number] {
  if (![overPrice, underPrice].every(p => Number.isFinite(p) && Math.abs(p) >= 100)) {
    throw new ParlayAPIError("Expected American odds <= -100 or >= +100. For decimal odds use devigDecimal.");
  }
  // Preserve the distance from one even for very heavy favorites.
  const logProb = (p: number) => -Math.log1p(p > 0 ? p / 100 : 100 / -p);
  return pairedProbabilities(logProb(overPrice), logProb(underPrice), method);
}

/** Remove the vig from two decimal prices on one complete two-way market. */
export function devigDecimal(
  overPrice: number,
  underPrice: number,
  method: DevigMethod = "multiplicative"
): [number, number] {
  if (![overPrice, underPrice].every(p => Number.isFinite(p) && p > 1)) {
    throw new ParlayAPIError("Expected two finite decimal odds greater than 1.");
  }
  return pairedProbabilities(-Math.log(overPrice), -Math.log(underPrice), method);
}

function pairedProbabilities(
  logOver: number,
  logUnder: number,
  method: DevigMethod
): [number, number] {
  const pOver = Math.exp(logOver);
  const pUnder = Math.exp(logUnder);
  const total = pOver + pUnder;
  if (method === "multiplicative") {
    return [pOver / total, pUnder / total];
  }
  if (method === "additive") {
    const halfVig = (total - 1) / 2;
    return [pOver - halfVig, pUnder - halfVig];
  }
  if (method === "power") {
    // The sum decreases from two to zero. Its root can lie outside [0.5, 2].
    // Subtract one from the larger term first to avoid losing a small tail.
    const larger = Math.max(logOver, logUnder);
    const smaller = Math.min(logOver, logUnder);
    const excess = (k: number) => Math.expm1(k * larger) + Math.exp(k * smaller);
    let lo = 0;
    let hi = 1;
    while (excess(hi) > 0) hi *= 2;
    for (let i = 0; i < 64; i++) {
      const mid = lo + (hi - lo) / 2;
      if (excess(mid) > 0) lo = mid;
      else hi = mid;
    }
    return [Math.exp(logOver * hi), Math.exp(logUnder * hi)];
  }
  throw new ParlayAPIError(`unknown devig method: ${String(method)}`);
}

/**
 * Percentage-point edge of a book price vs a fair probability.
 * Positive means the bet is +EV.
 */
export function edge(bookPrice: number, fairProb: number): number {
  return fairProb - americanToImplied(bookPrice);
}

/**
 * Fractional Kelly stake as a fraction of bankroll. Returns 0 when the
 * bet is -EV. Default fraction is quarter Kelly.
 */
export function kellyStake(
  probWin: number,
  americanOdds: number,
  fraction = 0.25
): number {
  const b = americanToDecimal(americanOdds) - 1;
  if (b <= 0) return 0;
  const fullKelly = (probWin * b - (1 - probWin)) / b;
  return Math.max(0, fullKelly * fraction);
}

/* ------------------------------------------------------------------ */
/* Sport key aliases                                                  */
/* ------------------------------------------------------------------ */

/**
 * Short aliases for full sport keys (e.g. `nba` for `basketball_nba`).
 * People coming from the sandbox quickstart usually type the short form
 * first, so the client resolves these before the request goes out.
 */
export const SPORT_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  nba: "basketball_nba",
  wnba: "basketball_wnba",
  ncaab: "basketball_ncaab",
  nfl: "americanfootball_nfl",
  ncaaf: "americanfootball_ncaaf",
  cfb: "americanfootball_ncaaf",
  mlb: "baseball_mlb",
  nhl: "icehockey_nhl",
  epl: "soccer_epl",
  mma: "mma",
  ufc: "mma_mixed_martial_arts",
});

/**
 * Resolve a short sport alias to its full sport key. The input is
 * lowercased first; unknown strings pass through untouched so new sport
 * keys added server-side never break.
 */
export function resolveSportKey(key: string): string {
  const alias = key.toLowerCase();
  return Object.prototype.hasOwnProperty.call(SPORT_ALIASES, alias) ? SPORT_ALIASES[alias] : key;
}

/* ------------------------------------------------------------------ */
/* Client                                                             */
/* ------------------------------------------------------------------ */

export class ParlayAPI {
  apiKey: string;
  baseUrl: string;
  timeout: number;
  userAgent: string;
  sandbox: boolean;
  toaCompat: boolean;

  private readonly maxRetries: number;
  private _fetch: typeof fetch;
  private _lastQuota: Quota | null = null;
  private _lastPage: Page | null = null;

  /**
   * Accepts an options object or a bare key string:
   *
   *   new ParlayAPI()                        keyless: explore first
   *   new ParlayAPI("KEY")                   same as the Python SDK
   *   new ParlayAPI({ apiKey: "KEY" })       options form
   *   new ParlayAPI({ sandbox: true })       keyless synthetic data
   */
  constructor(options: ParlayAPIOptions | string = {}) {
    const opts: ParlayAPIOptions =
      typeof options === "string" ? { apiKey: options } : options;
    let envKey: string | undefined;
    if (opts.apiKey == null) { // null too: plain JavaScript can pass it
      try {
        if (typeof process !== "undefined" && process && process.env) {
          envKey = process.env.PARLAY_API_KEY?.trim() || process.env.PARLAYAPI_KEY?.trim();
        }
      } catch {
        // Deno throws here without --allow-env: go on without a key.
      }
    }
    // Not enumerable, so printing or serializing a client does not show the key.
    Object.defineProperty(this, "apiKey", { writable: true, enumerable: false });
    this.apiKey = opts.apiKey ?? envKey ?? "";
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeout = opts.timeout ?? DEFAULT_TIMEOUT_MS;
    this.userAgent = opts.userAgent ?? DEFAULT_USER_AGENT;
    this.sandbox = opts.sandbox ?? false;
    this.toaCompat = opts.toaCompat ?? false;
    this.maxRetries = opts.maxRetries ?? 0;
    if (!Number.isSafeInteger(this.maxRetries) || this.maxRetries < 0) {
      throw new RangeError("maxRetries must be a non-negative safe integer");
    }
    this._fetch = opts.fetch ?? fetch;
  }

  /** The most recent x-requests-* headers parsed from a response. */
  get lastQuota(): Quota | null {
    return this._lastQuota;
  }

  /**
   * Set by the last answer that says whether it was cut (props and closing
   * odds); null after any other answer.
   */
  get lastPage(): Page | null {
    return this._lastPage;
  }

  /* ---------------- core HTTP plumbing ---------------- */

  private buildUrl(path: string, params?: Params): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value === null || value === undefined || value === "") continue;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        search.set(key, value.join(","));
      } else if (typeof value === "boolean") {
        search.set(key, value ? "true" : "false");
      } else {
        search.set(key, String(value));
      }
    }
    const qs = search.toString();
    return `${this.baseUrl}${path}${qs ? `?${qs}` : ""}`;
  }

  private async fetchOnce(url: string, method: "GET" | "POST", jsonBody?: unknown,
                          credentials?: RequestCredentials) {
    // Refuse an unusable key here: a runtime header error would repeat its value.
    const key = (this.apiKey ?? "").trim();
    if (credentials !== "omit" && !/^[\x21-\x7e]*$/.test(key)) {
      throw new InvalidAPIKeyError("The API key contains spaces or other characters a key cannot have.");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      // Not in web pages or web workers: a browser that sends a custom
      // User-Agent asks for it in the CORS preflight, which can be refused.
      const runtime = globalThis as { document?: unknown; WorkerGlobalScope?: unknown };
      if (runtime.document === undefined && runtime.WorkerGlobalScope === undefined) {
        headers["User-Agent"] = this.userAgent;
      }
      const init: RequestInit = { method, signal: controller.signal, headers };
      if (credentials) init.credentials = credentials;
      // The key travels in a header so it stays out of URLs, logs and history.
      // The public preview ("omit") never sends it. A redirect is not followed,
      // so the header cannot reach another host. "manual" because some runtimes
      // (older Cloudflare Workers) reject "error".
      if (key && credentials !== "omit") {
        headers["X-API-Key"] = key;
        init.redirect = "manual";
      }
      if (jsonBody !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(jsonBody);
      }
      // Called bare, not as this._fetch(): browsers refuse
      // a fetch whose `this` is another object ("Illegal invocation").
      const send = this._fetch;
      const response = await send(url, init);
      // Browsers answer an opaque redirect, servers the 3xx itself.
      if (init.redirect === "manual" && (response.type === "opaqueredirect" ||
          (response.status >= 300 && response.status < 400))) {
        throw new ParlayAPIError("redirect refused: the request was not sent on");
      }
      // The timer keeps running until the caller has read the body.
      const done = () => clearTimeout(timer);
      const failed = (err: unknown) => this.networkError(err, controller, response.status);
      return { response, done, failed };
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ParlayAPIError) throw err;
      throw this.networkError(err, controller);
    }
  }

  private networkError(err: unknown, controller: AbortController, status?: number): ParlayAPIError {
    const why = controller.signal.aborted ? `no complete answer within ${this.timeout} ms` : String(err);
    return new ParlayAPIError(`network error: ${why}`, status);
  }

  private async request<T>(
    path: string,
    params?: Params,
    method: "GET" | "POST" = "GET",
    jsonBody?: unknown
  ): Promise<T> {
    return this.send<T>(this.buildUrl(path, params), method, jsonBody);
  }

  private async send<T>(url: string, method: "GET" | "POST", jsonBody?: unknown,
                        credentials?: RequestCredentials): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const { response, done, failed } = await this.fetchOnce(url, method, jsonBody, credentials);
      this._lastQuota = {
        requestsUsed: headerInt(response, "x-requests-used"),
        requestsRemaining: headerInt(response, "x-requests-remaining"),
        requestsLast: headerInt(response, "x-requests-last"),
      };
      this._lastPage = readPage(response);

      if (response.status === 429 && attempt < this.maxRetries) {
        const delay = retryDelayMs(response.headers.get("Retry-After"), attempt);
        if (delay !== null) {
          done();
          await response.body?.cancel();
          await new Promise<void>(resolve => setTimeout(resolve, delay));
          continue;
        }
      }
      let text: string;
      try {
        // A custom fetch may hand back an object that only has json().
        if (response.ok && typeof response.text !== "function") return (await response.json()) as T;
        text = await response.text();
      } catch (err) {
        if ((err as Error | undefined)?.name === "SyntaxError") {
          throw new ParlayAPIError("The answer was not JSON. Try again shortly.", response.status);
        }
        throw failed(err);
      } finally {
        done();
      }
      if (!response.ok) throwForStatus(response.status, text);
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ParlayAPIError("The answer was not JSON. Try again shortly.", response.status);
      }
    }
  }

  /** Resolve a data path, honoring sandbox and toaCompat modes. */
  private sportPath(
    sportKey: string,
    suffix: string,
    opts: { sandbox?: boolean; v4?: boolean } = {}
  ): string {
    sportKey = resolveSportKey(sportKey);
    const tail = suffix ? `/${suffix}` : "";
    if (this.sandbox && opts.sandbox) {
      return `/v1/sandbox/sports/${sportKey}${tail}`;
    }
    if (this.toaCompat && opts.v4) {
      return `/v4/sports/${sportKey}${tail}`;
    }
    return `/v1/sports/${sportKey}${tail}`;
  }

  /* ---------------- core data (the-odds-api compatible) ---------------- */

  /**
   * List available sports and leagues. Keyless.
   * Each row has key, group, title, description, active.
   */
  sports(): Promise<Sport[]> {
    if (this.sandbox) return this.request("/v1/sandbox/sports");
    if (this.toaCompat) return this.request("/v4/sports");
    return this.request("/v1/sports");
  }

  /** Read the public odds sample. Always uses the public route and omits credentials. */
  async previewOdds(sportKey: string): Promise<OddsPreview> {
    if (typeof sportKey !== "string" || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/i.test(sportKey.trim())) {
      throw new ParlayAPIError("Expected a sport key such as nba or basketball_nba.");
    }
    const key = resolveSportKey(sportKey.trim().toLowerCase());
    const preview = await this.send<OddsPreview>(
      `${this.baseUrl}/v1/try/${key}/odds`, "GET", undefined, "omit"
    );
    if (preview?.demo !== true || preview.sport_key !== key || !Array.isArray(preview.events) ||
        preview.events_returned !== preview.events.length ||
        !preview.events.every(event => event && event.sport_key === key && Array.isArray(event.bookmakers))) {
      throw new ParlayAPIError("Unexpected public odds preview for " + key + ".");
    }
    return preview;
  }

  /**
   * Game odds for a sport across books. Markets accepts core keys
   * (h2h, spreads, totals, outrights) as a comma string or array.
   */
  odds(sportKey: string, options: OddsOptions = {}): Promise<OddsEvent[]> {
    const params: Params = {
      regions: options.regions ?? "us",
      markets: options.markets ?? "h2h",
      oddsFormat: options.oddsFormat ?? "american",
      dateFormat: options.dateFormat,
      bookmakers: options.bookmakers,
      eventIds: options.eventIds,
      commenceTimeFrom: options.commenceTimeFrom,
      commenceTimeTo: options.commenceTimeTo,
      include_live: options.includeLive,
    };
    return this.request(
      this.sportPath(sportKey, "odds", { sandbox: true, v4: true }),
      params
    );
  }

  /** Upcoming events for a sport without odds. */
  events(
    sportKey: string,
    options: {
      dateFormat?: "iso" | "unix";
      commenceTimeFrom?: string;
      commenceTimeTo?: string;
    } = {}
  ): Promise<EventSummary[]> {
    return this.request(
      this.sportPath(sportKey, "events", { sandbox: true, v4: true }),
      {
        dateFormat: options.dateFormat,
        commenceTimeFrom: options.commenceTimeFrom,
        commenceTimeTo: options.commenceTimeTo,
      }
    );
  }

  /** Final and live scores. */
  scores(
    sportKey: string,
    options: { daysFrom?: number; dateFormat?: "iso" | "unix" } = {}
  ): Promise<JsonRecord[]> {
    return this.request(
      this.sportPath(sportKey, "scores", { sandbox: true, v4: true }),
      { daysFrom: options.daysFrom, dateFormat: options.dateFormat }
    );
  }

  /* ---------------- historical ---------------- */

  /**
   * Historical odds snapshot for an ISO-8601 date. Coverage varies by sport
   * and date, and how far back you can ask depends on your plan.
   */
  historicalOdds(
    sportKey: string,
    date: string,
    options: HistoricalOddsOptions = {}
  ): Promise<JsonRecord[] | JsonRecord> {
    sportKey = resolveSportKey(sportKey);
    const params: Params = {
      date,
      regions: options.regions ?? "us",
      markets: options.markets ?? "h2h",
      oddsFormat: options.oddsFormat ?? "american",
    };
    if (this.toaCompat) {
      return this.request(`/v4/historical/sports/${sportKey}/odds`, params);
    }
    return this.request(`/v1/historical/sports/${sportKey}/odds`, params);
  }

  /**
   * Historical closing odds. NFL game lines start in September 2006; player
   * prop closing lines for NBA, MLB and NHL start in April 2026. Coverage
   * varies, and how far back you can ask depends on your plan.
   * Filter by season, date range, bookmakers, or player.
   */
  closingOdds(
    sportKey: string,
    options: ClosingOddsOptions = {}
  ): Promise<JsonRecord[] | JsonRecord> {
    sportKey = resolveSportKey(sportKey);
    return this.request(`/v1/historical/sports/${sportKey}/closing-odds`, {
      markets: options.markets,
      bookmakers: options.bookmakers,
      season: options.season,
      date: options.date,
      dateFrom: options.dateFrom,
      dateTo: options.dateTo,
      player: options.player,
      oddsFormat: options.oddsFormat,
      limit: options.limit,
      offset: options.offset,
    });
  }

  /* ---------------- ParlayAPI extensions ---------------- */

  /**
   * Player prop snapshots across sources. Each row carries one
   * (book, player, market, line) combination with over/under prices
   * when paired. DFS pick'em props ship with line set even when
   * prices are null.
   */
  async props(sportKey: string, options: PropsOptions = {}): Promise<PropRow[]> {
    const raw = await this.request<PropRow[] | { props?: PropRow[] }>(
      this.sportPath(sportKey, "props", { sandbox: true }),
      {
        markets: options.markets,
        bookmakers: options.bookmakers,
        player: options.player,
        eventId: options.eventId,
        oddsFormat: options.oddsFormat,
        dfsOdds: options.dfsOdds,
        limit: options.limit,
        offset: options.offset,
      }
    );
    // Some surfaces wrap the rows as { sport_key, count, props: [...] }.
    if (raw && !Array.isArray(raw) && Array.isArray(raw.props)) {
      return raw.props;
    }
    return raw as PropRow[];
  }

  /** Available prop market keys for a sport, with per-book coverage. */
  propMarkets(sportKey: string): Promise<JsonRecord[]> {
    return this.request(`/v1/sports/${resolveSportKey(sportKey)}/props/markets`);
  }

  /** Futures and outright markets grouped by competition. */
  // The answer is an array. The record half of the type keeps 0.6.0 code compiling.
  futures(sportKey: string): Promise<JsonRecord & JsonRecord[]> {
    return this.request(this.sportPath(sportKey, "futures", { sandbox: true }));
  }

  /**
   * Prediction-market prices (Kalshi, Polymarket) mapped onto the same
   * sport keys as the sportsbook endpoints.
   */
  predictionMarkets(
    sportKey: string,
    options: PredictionMarketsOptions = {}
  ): Promise<JsonRecord | JsonRecord[]> {
    return this.request(`/v1/prediction-markets/${resolveSportKey(sportKey)}`, {
      sources: options.sources,
    });
  }

  /** Free-text search across prediction-market event markets. */
  searchPredictionMarkets(
    query: string,
    options: PredictionMarketSearchOptions = {}
  ): Promise<JsonRecord | JsonRecord[]> {
    return this.request("/v1/prediction-markets/search", {
      q: query,
      sources: options.sources,
      limit: options.limit,
      min_volume: options.minVolume,
      sort: options.sort,
      include_closed: options.includeClosed,
    });
  }

  /* ---------------- value hunting ---------------- */

  /**
   * Calculated arbitrage opportunities across books, including
   * 3-way (home/draw/away) soccer markets. minProfit is a percent.
   */
  arbitrage(
    sportKey: string,
    options: ArbitrageOptions = {}
  ): Promise<JsonRecord[] | JsonRecord> {
    const params: Params = { minProfit: options.minProfit ?? 0 };
    if (options.excludeExchanges) params.exclude_exchanges = true;
    if (options.markets) params.markets = options.markets;
    if (options.limit) params.limit = options.limit;
    return this.request(
      this.sportPath(sportKey, "arbitrage", { sandbox: true }),
      params
    );
  }

  /**
   * Positive-EV bets against a baseline book's no-vig fair line. The
   * sharpBook value sent by default, "pinnacle", is not served, so another
   * book is used and named in sharp_book.bookmaker. minEdge is a percent,
   * e.g. 3 for 3%.
   */
  ev(
    sportKey: string,
    options: EvOptions = {}
  ): Promise<JsonRecord[] | JsonRecord> {
    const params: Params = {
      sharpBook: options.sharpBook ?? "pinnacle",
      minEdge: options.minEdge ?? 2.0,
    };
    if (options.markets) params.markets = options.markets;
    if (options.limit) params.limit = options.limit;
    return this.request(this.sportPath(sportKey, "ev", { sandbox: true }), params);
  }

  /**
   * Consensus (average / best / worst) odds across all books, a sharp
   * baseline per (event, market, player, line).
   */
  consensus(
    sportKey: string,
    options: { markets?: string | ReadonlyArray<string> } = {}
  ): Promise<JsonRecord[] | JsonRecord> {
    return this.request(
      this.sportPath(sportKey, "consensus", { sandbox: true }),
      { markets: options.markets }
    );
  }

  /**
   * Cross-book middles: Over at a low line on one book, Under at a
   * higher line on another, with the window and per-$100 economics.
   */
  middles(
    sportKey: string,
    options: MiddlesOptions = {}
  ): Promise<JsonRecord> {
    return this.request(`/v1/sports/${resolveSportKey(sportKey)}/middles`, {
      min_gap: options.minGap ?? 1.0,
      include_props: options.includeProps ?? true,
      markets: options.markets,
    });
  }

  /* ---------------- decision layer ---------------- */

  /**
   * Grade one bet in a single call: no-vig fair price, best bettable
   * book, your-price EV, optional Kelly stake, line movement, and a
   * BET / LEAN / FAIR / PASS call. Costs 5 credits.
   */
  verdict(options: VerdictOptions): Promise<JsonRecord> {
    return this.request("/v1/verdict", {
      sport: resolveSportKey(options.sport),
      side: options.side,
      market: options.market ?? "h2h",
      home: options.home,
      away: options.away,
      event: options.event,
      team: options.team,
      player: options.player,
      line: options.line,
      book: options.book,
      price: options.price,
      region: options.region,
      books: options.books,
      bankroll: options.bankroll,
      kelly: options.kelly ?? 0.5,
      sharpBook: options.sharpBook ?? "pinnacle",
    });
  }

  /**
   * Grade a 2 to 12 leg parlay in one call: combined no-vig fair price,
   * the single best book for the slip, EV, weakest leg, and same-game
   * correlation warnings. Costs 10 credits.
   */
  parlayVerdict(
    legs: ReadonlyArray<ParlayVerdictLeg>,
    options: ParlayVerdictOptions = {}
  ): Promise<JsonRecord> {
    const body: JsonRecord = {
      legs: legs.map(leg => ({ ...leg, sport: resolveSportKey(leg.sport) })),
    };
    if (options.region) body.region = options.region;
    if (options.books) {
      body.books = Array.isArray(options.books)
        ? options.books.join(",")
        : options.books;
    }
    if (options.book) body.book = options.book;
    if (options.stake !== undefined) body.stake = options.stake;
    if (options.bankroll !== undefined) body.bankroll = options.bankroll;
    if (options.kelly !== undefined) body.kelly = options.kelly;
    if (options.sharpBook) body.sharpBook = options.sharpBook;
    return this.request("/v1/parlay/verdict", undefined, "POST", body);
  }

  /**
   * Bets ranked by calculated edge and scoped to books you can bet at,
   * plus edge alerts. Costs 10 credits.
   */
  bestBets(
    sportKey: string,
    options: BestBetsOptions = {}
  ): Promise<JsonRecord> {
    return this.request(`/v1/sports/${resolveSportKey(sportKey)}/best-bets`, {
      region: options.region,
      books: options.books,
      limit: options.limit ?? 20,
      min_edge: options.minEdge ?? 2.0,
      min_books: options.minBooks ?? 4,
      markets: options.markets,
    });
  }

  /**
   * Remember which books/region you can bet at so verdict and bestBets
   * scope recommendations without repeating it every call. No credits.
   */
  setBettableBooks(options: {
    region?: string;
    books?: string | ReadonlyArray<string>;
  }): Promise<JsonRecord> {
    return this.request(
      "/v1/verdict/prefs",
      { region: options.region, books: options.books },
      "POST"
    );
  }

  /** Return your saved book/region preference. No credits. */
  bettableBooks(): Promise<JsonRecord> {
    return this.request("/v1/verdict/prefs");
  }

  /** Current API key usage: tier, credits used/remaining/total. */
  usage(): Promise<JsonRecord> {
    return this.request("/v1/usage");
  }

  /* ---------------- streaming (Business tier and above) ---------------- */

  /**
   * Build the WebSocket URL for a sport's live odds stream. Connect with
   * any standard WS client. The URL carries your key (browser WebSockets
   * cannot set headers), so keep it out of logs. On connect the server sends the full current
   * snapshot, then pushes frames as prices change.
   *
   * WebSocket and SSE streaming require Business tier or above.
   */
  websocketUrl(sportKey: string): string {
    sportKey = resolveSportKey(sportKey);
    const scheme = this.baseUrl.startsWith("https") ? "wss" : "ws";
    const host = this.baseUrl.split("://", 2)[1];
    const apiKey = (this.apiKey ?? "").trim();
    const key = apiKey ? `?apiKey=${encodeURIComponent(apiKey)}` : "";
    return `${scheme}://${host}/ws/odds/${sportKey}${key}`;
  }

  /**
   * Async iterator over live odds updates via WebSocket. Requires
   * Business tier or above, and a runtime with a global WebSocket
   * (browsers, Node 22+, or pass one via options.webSocket).
   *
   *   for await (const frame of client.streamOdds("basketball_nba")) {
   *     console.log(frame);
   *   }
   *
   * Pass eventId to request one fixture from the first snapshot onward.
   * Every connection must confirm filters.event_id in its connected frame.
   * There is no separate subscribed frame. Source row IDs can differ.
   *
   * A dropped connection (close 1001, 1005, 1006, 1011, 1012 or 1013, or no close
   * code, which is what Deno reports) is opened again
   * after about 1 s. The wait doubles to about 30 s while connections keep closing
   * within a minute, and is spread at random. Each new connection starts with "connected"
   * and a fresh "initial_state": replace what you stored with it. A refusal
   * (key, plan, credits, connection cap, filter) throws; only the connection cap met
   * on a reconnect is tried 5 more times first, about a minute, while the server may
   * still be counting the dropped connection. A normal close
   * (1000) ends the loop. Pass reconnect: false to end on a drop.
   */
  async *streamOdds(
    sportKey: string,
    options: {
      eventId?: string;
      reconnect?: boolean;
      webSocket?: new (url: string) => WebSocket;
    } = {}
  ): AsyncGenerator<JsonRecord, void, unknown> {
    const WS =
      options.webSocket ??
      (typeof globalThis !== "undefined" &&
      (globalThis as { WebSocket?: new (url: string) => WebSocket }).WebSocket
        ? (globalThis as unknown as { WebSocket: new (url: string) => WebSocket })
            .WebSocket
        : undefined);
    if (!WS) {
      throw new ParlayAPIError(
        "no global WebSocket found: use a browser, Node 22+, or pass options.webSocket"
      );
    }
    // The server selects the initial snapshot before it reads client messages.
    // Pin the requested fixture across retries, even if the caller reuses options.
    const eventId = options.eventId;
    if (eventId != null && typeof eventId !== "string") {
      throw new ParlayAPIError("eventId must be a string");
    }
    let waitMs = 1000;
    let connectedOnce = false;
    let capRetries = 0;
    let dropped = false;
    const pause = async () => {
      // Spread, so that clients cut by one server restart do not all return together.
      const spread = waitMs * (0.5 + Math.random());
      await new Promise<void>((resolve) => setTimeout(resolve, spread));
      waitMs = Math.min(waitMs * 2, 30_000);
    };
    for (;;) {
      let address = this.websocketUrl(sportKey);
      if (eventId) {
        address += (address.includes("?") ? "&" : "?") + "event_id=" + encodeURIComponent(eventId);
      }
      const ws = new WS(address);
      try {
        await new Promise<void>((resolve, reject) => {
          ws.onopen = () => resolve();
          ws.onerror = () => reject(new ParlayAPIError("websocket connect failed"));
        });
      } catch (error) {
        // The first connect fails as before; a later one is tried again.
        if (!connectedOnce) throw error;
        await pause();
        continue;
      }
      connectedOnce = true;
      const openedAt = Date.now();
      let awaitingFilter = Boolean(eventId);
      const queue: JsonRecord[] = [];
      let notify: (() => void) | null = null;
      let done = false;
      let code = 0;
      ws.onmessage = (event: MessageEvent) => {
        const data =
          typeof event.data === "string" ? event.data : String(event.data);
        try {
          queue.push(JSON.parse(data) as JsonRecord);
        } catch {
          queue.push({ raw: data });
        }
        if (notify) {
          const n = notify;
          notify = null;
          n();
        }
      };
      let refusal: ParlayAPIError | null = null;
      ws.onerror = () => {}; // a close event always follows and carries the code
      ws.onclose = (event?: unknown) => {
        // The service says why it refuses a stream (key, plan, credits,
        // connection cap, filter) in the close frame: 1008 or 4000-4999.
        const closed = event as { code?: number; reason?: string } | undefined;
        code = closed?.code ?? 0;
        if (code === 1008 || (code >= 4000 && code < 5000)) {
          refusal = new ParlayAPIError(
            `stream refused (close ${code}): ${closed?.reason || "no reason given"}`);
        }
        // Only a connection that lasted starts the waits again: one closed right
        // after its snapshot (say 1013, too much to send) must not return every second.
        if (Date.now() - openedAt >= 60_000) waitMs = 1000;
        done = true;
        if (notify) {
          const n = notify;
          notify = null;
          n();
        }
      };
      try {
        while (!done || queue.length > 0) {
          if (queue.length === 0) {
            await new Promise<void>((resolve) => {
              notify = resolve;
            });
            continue;
          }
          while (queue.length > 0) {
            const frame = queue.shift() as JsonRecord;
            if (awaitingFilter) {
              if (!isRecord(frame) || frame.type !== "connected" ||
                  !isRecord(frame.filters) || frame.filters.event_id !== eventId) {
                throw new ParlayAPIError("stream did not confirm the requested event filter");
              }
              awaitingFilter = false;
            }
            yield frame;
          }
        }
        // Right after a drop the server may still count the old connection (4002).
        if (code === 4002 && dropped && options.reconnect !== false && capRetries < 5) {
          capRetries += 1;
        } else {
          if (refusal) throw refusal;
          capRetries = 0;
        }
      } finally {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      }
      // 0 is a connection that ended without a close frame, as Deno reports it.
      if (capRetries === 0 &&
          (options.reconnect === false || ![0, 1001, 1005, 1006, 1011, 1012, 1013].includes(code))) return;
      dropped = true;
      await pause();
    }
  }

  /* ---------------- math helpers as statics (Python SDK parity) ------- */

  static americanToImplied = americanToImplied;
  static americanToDecimal = americanToDecimal;
  static decimalToAmerican = decimalToAmerican;
  static impliedToAmerican = impliedToAmerican;
  static devig = devig;
  static devigDecimal = devigDecimal;
  static marketHold = marketHold;
  static edge = edge;
  static kellyStake = kellyStake;
}

/* ------------------------------------------------------------------ */
/* Internals                                                          */
/* ------------------------------------------------------------------ */

// A longer server pause is a stop condition. Retrying early would ignore it.
function retryDelayMs(header: string | null, attempt: number): number | null {
  const maxWait = 30_000;
  const value = header?.trim() ?? "";
  let requested = NaN;
  if (/^\d+$/.test(value)) {
    requested = Number(value) * 1000;
  } else if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i.test(value)) {
    requested = Date.parse(value) - Date.now();
  }
  if (!Number.isNaN(requested)) {
    return requested > maxWait ? null : Math.max(0, requested);
  }
  const backoff = 500 * 2 ** Math.min(attempt, 6);
  return Math.min(maxWait, backoff + Math.floor(Math.random() * 250));
}

function headerInt(response: Response, name: string): number | null {
  const raw = response.headers.get(name);
  if (raw === null) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function readPage(response: Response): Page | null {
  const props = response.headers.get("x-result-has-more");
  const archive = response.headers.get("x-archive-truncated");
  if (props !== null) {
    return { more: props === "true", nextOffset: headerInt(response, "x-next-offset") };
  }
  if (archive !== null) {
    return { more: archive !== "false", nextOffset: headerInt(response, "x-archive-next-offset") };
  }
  return null;
}

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function throwForStatus(status: number, raw: string): never {
  let code: unknown;
  let message: unknown = raw;
  let hint: unknown;
  try {
    const body: unknown = JSON.parse(raw);
    const detail = isRecord(body) ? body.detail ?? body : body;
    code = isRecord(detail) ? detail.error : undefined;
    message = isRecord(detail) ? detail.message : detail;
    hint = isRecord(detail) ? detail.hint : undefined;
    if (typeof message !== "string" && isRecord(body)) message = body.message;
    // A refused parameter is named only in the list beside the message.
    const fields = isRecord(detail) ? detail.errors : detail;
    if (status === 422 && Array.isArray(fields)) {
      const named = fields.slice(0, 5).filter(isRecord)
        .map(e => [e.path || (Array.isArray(e.loc) ? e.loc.join(".") : ""), e.message ?? e.msg]
          .filter(Boolean).join(": "))
        .filter(Boolean);
      if (named.length) message = [typeof message === "string" ? message : "", named.join("; ")].join(" ").trim();
    }
  } catch {
    // Gateways can return plain text.
  }
  const msg = typeof message === "string" && message ? message : `HTTP ${status}`;
  // Set only when sent, so an error without them looks as it did before.
  const fail: (error: ParlayAPIError) => never = error => {
    if (typeof code === "string") error.code = code;
    if (typeof hint === "string") error.hint = hint;
    throw error;
  };
  if (status === 401) fail(new InvalidAPIKeyError(msg));
  if (status === 403) {
    if (code === "OUT_OF_USAGE_CREDITS" || code === "CREDIT_LIMIT_REACHED") {
      fail(new CreditLimitExceededError(msg));
    }
    const generic = code == null || code === "FORBIDDEN";
    if (generic && /^(credit limit exceeded|monthly credit limit reached|insufficient credits|out of credits|credit quota exceeded|credits exhausted)/i.test(msg)) {
      fail(new CreditLimitExceededError(msg));
    }
    fail(new TierGatedError(msg));
  }
  if (status === 429) fail(new RateLimitedError(msg));
  fail(new ParlayAPIError(msg === `HTTP ${status}` ? msg : `HTTP ${status}: ${msg}`, status));
}

/** OddsAPI is another name for ParlayAPI. */
export { ParlayAPI as OddsAPI };

export default ParlayAPI;
