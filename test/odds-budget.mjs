// Run with node --test test/odds-budget.mjs. No package install or key needed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const entry = fileURLToPath(new URL("../examples/odds-budget.mjs", import.meta.url));
const base = "https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/";
const nightly = base + "nba/1/6/30/1/h2h";
const both = nightly + "-spreads";

function cli(expected, ...args) {
  const result = spawnSync(process.execPath, [entry, ...args], { encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, expected, result.stderr);
  if (expected === 2) {
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /^Usage:/);
    assert.doesNotMatch(result.stderr, /private-canary|https:/);
  } else {
    assert.equal(result.stderr, "");
  }
  return result.stdout;
}

test("exact fit includes the last day", () => {
  const out = cli(0, "10800", nightly);
  assert.match(out, /^WITHIN: 10800 estimated credits/);
  assert.ok(out.includes("Compare plans: " + nightly + "\n"));
  assert.match(out, /\n0 credits left/);
});

test("adding spreads leaves call count unchanged, exits 1 and offers a valid slower schedule", () => {
  const out = cli(1, "20000", both);
  assert.match(out, /^OVER: 21600 estimated credits/);
  assert.match(out, /10800 calls x 2 markets/);
  assert.match(out, /1600 credits over.*27 of 30 full days/);
  const slower = out.match(/Review slower schedule: (.*)/)[1];
  assert.equal(slower, base + "nba/5/6/30/1/h2h-spreads");
  assert.match(cli(0, "20000", slower), /WITHIN: 4320/);
});

test("a single credit over still fails", () => {
  assert.match(cli(1, "10799", nightly), /1 credit over.*29 of 30/);
});

test("preserve NFL markets and league count in a 15 minute alternative", () => {
  const out = cli(1, "10000", base + "nfl/5/8/30/3/h2h-spreads-totals");
  assert.match(out, /8640 calls x 3 markets/);
  assert.ok(out.includes(base + "nfl/15/8/30/3/h2h-spreads-totals"));
  assert.match(out, /Every 15 min: 8640 credits/);
});

test("no room even at the slowest preset", () => {
  const out = cli(1, "0", base + "nhl/60/1/1/1/totals");
  assert.match(out, /covers 0 of 1/);
  assert.doesNotMatch(out, /Review slower/);
});

test("reject unknown versions, extra fields and invalid or private inputs", () => {
  for (const link of [
    both.replace("schedule-v1", "schedule-v2"), both.replace("nba", "mlb"),
    both.replace("nba", "NBA"), both.replace("/1/6", "/2/6"), both + "/extra",
    both.replace("/30/", "/32/"), both.replace("/6/", "/06/"), both.replace("/6/", "/25/"),
    both.replace("/1/h2h", "/51/h2h"), both.replace("/1/h2h", "/0/h2h"),
    both.replace("h2h-spreads", "spreads-h2h"), nightly + "-h2h", nightly + "-props",
    both + "?key=private-canary", "https://private-canary.example/", both + "\n",
  ]) cli(2, "20000", link);
  for (const limit of ["1.5", "-1", "", "1e5", "9007199254740992", "private-canary"]) cli(2, limit, both);
  cli(2);
  cli(2, "20000", both, "private-canary");
});
