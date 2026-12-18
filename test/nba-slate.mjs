// Node 18+ and fictional responses only. Run with node --test test/nba-slate.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../examples/nba-slate.mjs", import.meta.url));
const asOf = "2026-12-18T05:00:00Z";
const sport = "basketball_nba";
function fixture() {
  const event = {
    id: "sample", sport_key: sport, away_team: "Comets", home_team: "Owls",
    commence_time_reported: true, commence_time: "2026-12-18T20:00:00Z",
    bookmakers: ["betrivers", "draftkings"].map((key, i) => ({
      key, markets: [{ key: "h2h", last_update: "2026-12-18T04:58:00Z",
        outcomes: [{ name: "Owls", price: -150 }, { name: "Comets", price: 125 + i }] }],
    })),
  };
  return { demo: true, sport_key: sport, events_returned: 1, events: [event] };
}

function run(data, at = asOf, status = 0) {
  const r = spawnSync(process.execPath, [cli, at], { encoding: "utf8", timeout: 4000,
    input: typeof data === "string" ? data : JSON.stringify(data) });
  assert.equal(r.status, status, r.stderr);
  if (status) {
    assert.equal(r.stdout, "");
    assert.doesNotMatch(r.stderr, /secret/);
  } else return JSON.parse(r.stdout);
}

test("the sample can include a past start, one future pair and a missing book", () => {
  const b = fixture();
  const e = b.events[0];
  e.bookmakers[0].markets[0].outcomes.reverse();
  b.events.unshift({ ...e, id: "old", commence_time: asOf });
  b.events.push({ ...e, id: "missing", bookmakers: e.bookmakers.slice(1) });
  b.events_returned = 3;
  const report = run(b);
  assert.equal(report.returned, 3);
  assert.equal(report.paired, 1);
  const [past, pair, missing] = report.games;
  assert.equal(past.skipped, "scheduled start reached");
  assert.equal(pair.quotes.draftkings.away, 126);
  assert.equal(pair.quotes.betrivers.away, 125);
  assert.equal(pair.quotes.draftkings.home, -150);
  assert.equal(pair.quotes.betrivers.updated, "2026-12-18T04:58:00Z");
  assert.match(missing.skipped, /betrivers/);
  assert.ok(!past.quotes && !missing.quotes);
});

test("an empty sample is a valid zero, errors and ambiguous boards fail closed", () => {
  const b = fixture();
  assert.equal(run({ ...b, events_returned: 0, events: [] }).paired, 0);
  for (const data of ["secret", {}, { ...b, demo: false }, { ...b, events_returned: 0 },
    { ...b, sport_key: "other" }, { ...b, events: [null] },
    { ...b, events: [{ ...b.events[0], sport_key: "other" }] },
    { ...b, events_returned: 2, events: [...b.events, ...b.events] }]) run(data, asOf, 2);
  for (const at of ["secret", "2026-12-18T05:00:00", "2026-02-30T05:00:00Z"]) run(b, at, 2);
});

for (const [reason, edit] of Object.entries({
  "unreported start": e => e.commence_time_reported = false,
  "impossible date": e => e.commence_time = "2027-02-29T00:00:00Z",
  "closed event": e => e.closed = true,
  "duplicate book": (e, b) => e.bookmakers.push(b),
  "duplicate market": (e, b, m) => b.markets.push(m),
  "suspended book": (e, b) => b.suspended = true,
  "stale book": (e, b) => b.stale_seconds = 121,
  "future clock": (e, b, m) => m.last_update = "2026-12-18T05:00:01Z",
  "old clock": (e, b, m) => m.last_update = "2026-12-18T04:57:59Z",
  "missing clock": (e, b, m) => delete m.last_update,
  "unpriced team": (e, b, m) => m.outcomes[1].price = null,
  "wrong outcome": (e, b, m) => m.outcomes[1].name = "Owls",
  "regulation only": (e, b, m) => m.includes_overtime = false,
  "withdrawal": (e, b, m) => m.outcomes[0].withdrawn = true,
  "alternate line": (e, b, m) => m.outcomes[0].point = 1.5,
})) {
  test(reason + " cannot produce a matched pair", () => {
    const data = fixture(), e = data.events[0], b = e.bookmakers[0];
    edit(e, b, b.markets[0]);
    const result = run(data);
    assert.equal(result.paired, 0);
    assert.ok(result.games[0].skipped && !result.games[0].quotes);
  });
}
