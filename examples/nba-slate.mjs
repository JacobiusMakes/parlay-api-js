// Read parlay-preview nba --json from stdin. No network or account key.
import { readFileSync } from "node:fs";

const sport = "basketball_nba";
const books = ["draftkings", "betrivers"];
const named = s => typeof s === "string" && s.trim() !== "" && s === s.trim();
function utc(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT[0-2]\d:[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19) ? ms : NaN;
}
function usable(row) {
  return row && typeof row === "object" && (!("sport_key" in row) || row.sport_key === sport)
    && ["active", "is_active", "available", "is_available", "is_open", "includes_overtime"]
      .every(k => !(k in row) || row[k] === true)
    && !["stale", "is_stale", "suspended", "is_suspended", "withdrawn", "inactive", "closed",
      "is_closed", "locked", "is_locked", "cancelled", "completed", "is_live", "live", "removed",
      "delayed", "is_delayed", "is_estimate", "estimated", "synthetic", "is_alternate",
      "draw_no_bet", "regulation_only"].some(k => row[k])
    && ["period", "period_key", "point", "line", "handicap", "player", "settlement_type",
      "regulation", "scope", "overtime", "market_type", "market_scope"].every(k => row[k] == null)
    && (!("status" in row) || ["scheduled", "upcoming", "open", "pregame", "active"].includes(row.status));
}

function quote(event, key, at) {
  const rows = event.bookmakers.filter(b => b?.key === key);
  if (!rows.length) return "book absent";
  const [book] = rows;
  if (rows.length !== 1 || !usable(book) || !Array.isArray(book.markets)) return "check book";
  const markets = book.markets.filter(m => m?.key === "h2h");
  const [market] = markets;
  if (markets.length !== 1 || !usable(market)) return "check moneyline";
  const recent = value => at - utc(value) >= 0 && at - utc(value) <= 120000;
  if (!recent(market.last_update) || ("last_update" in book && !recent(book.last_update)) ||
    ("stale_seconds" in book && !(Number.isFinite(book.stale_seconds) && book.stale_seconds >= 0 && book.stale_seconds <= 120)))
    return "missing or out-of-window timestamp";
  const outcomes = market.outcomes;
  if (!Array.isArray(outcomes) || outcomes.length !== 2 || !outcomes.every(usable)) return "check outcomes";
  const [away, home] = [event.away_team, event.home_team].map(team => outcomes.find(o => o.name === team)?.price);
  if (![away, home].every(n => Number.isSafeInteger(n) && Math.abs(n) >= 100 && Math.abs(n) <= 5000))
    return "check team prices";
  return { away, home, updated: market.last_update };
}

function slate(board, at) {
  const events = board?.events;
  if (board?.demo !== true || board.sport_key !== sport || !Array.isArray(events) ||
      events.length > 5 || board.events_returned !== events.length) throw Error();
  const seen = new Set();
  const games = events.map(e => {
    if (e?.sport_key !== sport || !named(e.id) || seen.has(e.id) || !Array.isArray(e.bookmakers) ||
        !named(e.away_team) || !named(e.home_team) || e.away_team.toLowerCase() === e.home_team.toLowerCase()) throw Error();
    seen.add(e.id);
    const game = { id: e.id, away: e.away_team, home: e.home_team };
    const start = utc(e.commence_time);
    if (e.commence_time_reported !== true || !Number.isFinite(start)) return { ...game, skipped: "unconfirmed schedule" };
    if (start <= at) return { ...game, skipped: "scheduled start reached" };
    if (!usable(e)) return { ...game, skipped: "check event status" };
    const quotes = {};
    for (const book of books) {
      const pair = quote(e, book, at);
      if (typeof pair === "string") return { ...game, skipped: book + " · " + pair };
      quotes[book] = pair;
    }
    return { ...game, scheduled: e.commence_time, quotes };
  });
  return { checkedAt: new Date(at).toISOString(), returned: events.length,
    paired: games.filter(game => game.quotes).length, games };
}

try {
  const at = process.argv.length === 2 ? Date.now() : utc(process.argv[2]);
  if (process.argv.length > 3 || !Number.isFinite(at)) throw Error();
  console.log(JSON.stringify(slate(JSON.parse(readFileSync(0, "utf8")), at), null, 2));
} catch {
  console.error("Expected a complete NBA preview on stdin and an optional UTC receipt time ending in Z.");
  process.exitCode = 2;
}
