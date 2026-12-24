import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const row = { source: "kalshi", title: "Will the fictional halftime show feature a piano?",
  market_id: "demo-piano", outcome: "Piano", prices: { yes_bid: 0, yes_ask: 0.43, last: null } };
const board = { query: "Super Bowl", count: 1, markets: [row], credits_charged: 0,
  source_status: { kalshi: { ok: true }, polymarket: { ok: false } } };
const cases = [
  { body: board, matches: ["demo-piano", '"yes_bid":0', '"yes_ask":0.43', '"last":null', "polymarket: source check incomplete", "request: 0"] },
  { args: ["World Series"], body: { ...board, query: "World Series", count: 0, markets: [] }, matches: ["Returned candidates: 0"] },
  { body: { ...board, markets: [{ ...row, prices: {} }] }, matches: ["No price fields"] },
  { body: { ...board, markets: [{ ...row, source: "polymarket", prices: { outcomes: ["Yes", "No"], outcome_prices: ["0.4", "0.6"] } }] }, matches: ['"outcomes":["Yes","No"]', '"outcome_prices":["0.4","0.6"]'] },
  { body: { ...board, markets: [] }, error: "did not confirm" },
  { body: { ...board, query: "different" }, error: "did not confirm" },
  { body: { ...board, markets: [null] }, error: "candidate is missing" },
  { status: 429, error: "HTTP 429" },
  { args: ["--nfl-snapshot"], key: "", calls: 0, error: "Set PARLAYAPI_KEY" },
  { args: ["--nfl-snapshot"], body: { sample: "a".repeat(2200), tail: "end-of-fixture" }, matches: ["end-of-fixture"] },
  { args: ["--unknown"], calls: 0, error: "Use a single quoted" },
  { args: [" "], calls: 0, error: "2 to 120" },
];

for (const fixture of cases) {
  const script = `
    import assert from "node:assert/strict";
    const fixture = ${JSON.stringify(fixture)};
    const args = fixture.args ?? [];
    process.argv = ["node", "prediction_markets.mjs", ...args];
    let calls = 0;
    globalThis.fetch = async (input, options) => {
      calls++;
      const url = new URL(input);
      assert.equal(url.origin, "https://parlay-api.com");
      assert.equal(options.method, "GET");
      assert.equal(url.searchParams.get("sources"), "kalshi,polymarket");
      if (args[0] === "--nfl-snapshot") {
        assert.equal(url.pathname, "/v1/prediction-markets/americanfootball_nfl");
        assert.equal(url.searchParams.has("apiKey"), false);
        assert.equal(new Headers(options.headers).get("x-api-key"), "test-only-key");
      } else {
        assert.equal(url.pathname, "/v1/prediction-markets/search");
        assert.equal(url.searchParams.get("q"), args[0] ?? "Super Bowl");
        assert.equal(url.searchParams.get("limit"), "3");
        assert.equal(url.searchParams.has("apiKey"), false);
        const headers = new Headers(options.headers);
        assert.equal(headers.has("authorization") || headers.has("x-api-key"), false);
      }
      return Response.json(fixture.body ?? {}, { status: fixture.status ?? 200 });
    };
    await import("./examples/prediction_markets.mjs");
    assert.equal(calls, fixture.calls ?? 1);
  `;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    env: { ...process.env, PARLAYAPI_KEY: fixture.key ?? "test-only-key" }, encoding: "utf8"
  });
  assert.equal(result.status, fixture.error ? 1 : 0, result.stderr);
  if (fixture.error) {
    assert.ok(result.stderr.includes(fixture.error), result.stderr);
    assert.equal(result.stdout, "");
  }
  for (const match of fixture.matches ?? []) assert.ok(result.stdout.includes(match), result.stdout);
  assert.ok(!result.stderr.includes("test-only-key"));
}
console.log(`${cases.length} event-market example cases passed.`);
