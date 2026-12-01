// Smoke test against the LIVE sandbox endpoints (keyless, no credits).
// Run after `npm run build`: node test/smoke.mjs
import assert from "node:assert/strict";
import {
  ParlayAPI,
  SPORT_ALIASES,
  resolveSportKey,
  devig,
  marketHold,
  ParlayAPIError,
  edge,
  kellyStake,
  americanToDecimal,
  decimalToAmerican,
  impliedToAmerican,
} from "../dist/esm/index.js";

let passed = 0;
const check = (name, condition) => {
  assert.ok(condition, name);
  passed += 1;
  console.log(`ok ${passed} ${name}`);
};

// ---- offline math ----
check("two-way quoted overround", Math.abs(marketHold([-110, -110]) - 1 / 21) < 1e-12);
check("three-way static helper", Math.abs(ParlayAPI.marketHold([-110, -105, 250])
  - (110 / 210 + 105 / 205 + 100 / 350 - 1)) < 1e-12);
check("negative overround is preserved", marketHold([110, 110]) < 0);
for (const invalid of [[100], [100, NaN], [100, Infinity], [100, 50], [100, 0]]) {
  assert.throws(() => marketHold(invalid), ParlayAPIError);
}

const [fo, fu] = devig(-110, -110);
check("devig -110/-110 is 50/50", Math.abs(fo - 0.5) < 1e-9 && Math.abs(fu - 0.5) < 1e-9);
const [po] = devig(-1500, 700, "power");
check("power devig returns a probability", po > 0 && po < 1);
check("edge(+100, 0.55) is +5 pts", Math.abs(edge(100, 0.55) - 0.05) < 1e-9);
check("kellyStake -EV clamps to 0", kellyStake(0.4, -110) === 0);
check("american<->decimal round trip", decimalToAmerican(americanToDecimal(-135)) === -135);
check("impliedToAmerican(0.5) is -100", impliedToAmerican(0.5) === -100);

// ---- sport key aliases (offline) ----
check("alias table maps nba", SPORT_ALIASES.nba === "basketball_nba");
check("alias table maps mlb", SPORT_ALIASES.mlb === "baseball_mlb");
check("resolveSportKey lowercases aliases", resolveSportKey("NBA") === "basketball_nba");
check("resolveSportKey passes full keys through", resolveSportKey("basketball_nba") === "basketball_nba");
check("resolveSportKey passes unknown keys through", resolveSportKey("some_future_key") === "some_future_key");

// ---- constructor forms ----
const byString = new ParlayAPI("test_key");
check("string constructor sets apiKey", byString.apiKey === "test_key");
const sandbox = new ParlayAPI({ sandbox: true, apiKey: "" });
check("sandbox client is keyless-safe", sandbox.sandbox === true);
const toa = new ParlayAPI({ toaCompat: true });
check("toaCompat flag stored", toa.toaCompat === true);
check(
  "websocketUrl shape",
  sandbox.websocketUrl("basketball_nba").startsWith("wss://parlay-api.com/ws/odds/basketball_nba")
);
check(
  "websocketUrl resolves aliases",
  sandbox.websocketUrl("nba").startsWith("wss://parlay-api.com/ws/odds/basketball_nba")
);

// Inspect query and body serialization locally. These methods normally use account credits.
const captured = [];
const fixtureClient = new ParlayAPI({
  apiKey: "",
  fetch: async (url, init) => {
    captured.push({ url: new URL(url), body: init.body ? JSON.parse(init.body) : null });
    return new Response("{}", { headers: { "content-type": "application/json" } });
  },
});
await fixtureClient.verdict({ sport: "epl", side: "draw" });
const legs = [{ sport: "NBA", side: "home" }, { sport: "mma", side: "away" }];
await fixtureClient.parlayVerdict(legs);
check("verdict resolves the league in its query", captured[0].url.searchParams.get("sport") === "soccer_epl");
check("parlay leg keys are resolved independently", captured[1].body.legs[0].sport === "basketball_nba" && captured[1].body.legs[1].sport === "mma");
check("the caller's original leg keeps its spelling", legs[0].sport === "NBA");

// ---- live sandbox endpoints (keyless) ----
const sports = await sandbox.sports();
check("sandbox sports returns rows", Array.isArray(sports) && sports.length > 0);
check("sport rows have keys", typeof sports[0].key === "string");

const odds = await sandbox.odds("basketball_nba", {
  markets: ["h2h", "spreads", "totals"],
});
check("sandbox odds returns events", Array.isArray(odds) && odds.length > 0);

const aliasOdds = await sandbox.odds("nba", {
  markets: ["h2h", "spreads", "totals"],
});
check(
  "sandbox odds alias returns the same events",
  Array.isArray(aliasOdds) &&
    aliasOdds.length === odds.length &&
    aliasOdds.every((e, i) => e.id === odds[i].id)
);
const event = odds[0];
check("event has bookmakers", Array.isArray(event.bookmakers) && event.bookmakers.length > 0);
check(
  "bookmaker has h2h outcomes",
  event.bookmakers[0].markets.some((m) => m.key === "h2h" && m.outcomes.length >= 2)
);

const props = await sandbox.props("basketball_nba");
check("sandbox props returns rows", Array.isArray(props) && props.length > 0);

const arbs = await sandbox.arbitrage("basketball_nba");
check("sandbox arbitrage responds", arbs !== null && typeof arbs === "object");

const evs = await sandbox.ev("basketball_nba");
check("sandbox ev responds", evs !== null && typeof evs === "object");

const events = await sandbox.events("basketball_nba");
check("sandbox events responds", Array.isArray(events));

const consensus = await sandbox.consensus("basketball_nba");
check("sandbox consensus responds", consensus !== null && typeof consensus === "object");

const futures = await sandbox.futures("basketball_nba");
check("sandbox futures responds", futures !== null && typeof futures === "object");

const scores = await sandbox.scores("basketball_nba");
check("sandbox scores responds", scores !== null && typeof scores === "object");

// ---- live keyless endpoints ----
const live = new ParlayAPI();
const liveSports = await live.sports();
check("live /v1/sports keyless", Array.isArray(liveSports) && liveSports.length > 50);

const toaSports = await toa.sports();
check("toaCompat /v4/sports works", Array.isArray(toaSports) && toaSports.length > 0);

// ---- error mapping ----
const bad = new ParlayAPI({ apiKey: "definitely_not_a_key" });
let errName = "none";
try {
  await bad.usage();
} catch (err) {
  errName = err.name;
}
check(
  "bad key maps to a typed error",
  ["InvalidAPIKeyError", "TierGatedError", "CreditLimitExceededError", "ParlayAPIError"].includes(errName)
);

console.log(`\nSMOKE OK: ${passed} checks passed`);
