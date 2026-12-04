// Run the actual CLI against in-memory HTTP responses using the built SDK.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const teams = { sport_key: "basketball_nba", away_team: "Comets", home_team: "Owls" };
const prices = [{ name: "Owls", price: -125 }, { name: "Comets", price: 105 }];
const book = (key, outcomes) => ({ key, markets: [{ key: "h2h", outcomes }] });
const fixture = (bookmakers) => [{ ...teams, bookmakers }];
const valid = book("complete", prices);
const partial = book("one-sided", [prices[0]]);
const cases = [
  { board: fixture([partial, valid]), text: "complete: Comets +105 / Owls -125", excludes: "one-sided:" },
  { board: [], text: "zero events" },
  { board: fixture([]), text: "No complete two-team" },
  { board: fixture([partial, book("other", [prices[1]])]), text: "No complete two-team" },
  { board: fixture([book("null", [prices[0], { name: "Comets", price: null }])]), text: "No complete two-team" },
  { board: fixture([book("repeat", [prices[0], prices[0]])]), text: "No complete two-team" },
  { board: [{ ...teams, sport_key: "baseball_mlb", bookmakers: [valid] }], error: "Expected a basketball event" },
  { board: [null], error: "Expected a basketball event" },
  { board: {}, error: "Expected a sandbox event array" },
  { status: 429, error: "HTTP 429" },
  { sports: {}, error: "Expected a sandbox sports list", calls: 1 },
];

for (const test of cases) {
  const script = `
    import assert from "node:assert/strict";
    const test = ${JSON.stringify(test)};
    const paths = [];
    globalThis.fetch = async (raw, options) => {
      const url = new URL(raw);
      assert.equal(url.searchParams.has("apiKey"), false);
      assert.equal(new Headers(options.headers).has("X-API-Key"), false);
      assert.equal(new Headers(options.headers).has("Authorization"), false);
      paths.push(url.pathname);
      if (paths.length === 1) return Response.json(test.sports ?? [{ key: "basketball_nba" }]);
      return Response.json(test.board ?? {}, { status: test.status ?? 200 });
    };
    await import("./examples/quickstart.mjs");
    const expected = ["/v1/sandbox/sports", "/v1/sandbox/sports/basketball_nba/odds"];
    assert.deepEqual(paths, expected.slice(0, test.calls ?? 2));
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8", env: { ...process.env, PARLAYAPI_KEY: "fixture-only" },
  });
  assert.equal(result.status, test.error ? 1 : 0, result.stderr);
  if (test.error) {
    assert.ok(result.stderr.includes(test.error), result.stderr);
    assert.doesNotMatch(result.stderr, /AssertionError/);
    assert.doesNotMatch(result.stdout, /zero events|No complete/);
  } else {
    assert.ok(result.stdout.includes(test.text), result.stdout);
    if (test.excludes) assert.ok(!result.stdout.includes(test.excludes));
  }
}
console.log(`Passed ${cases.length} offline sandbox quickstart cases.`);
