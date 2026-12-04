import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const matchup = { home_team: "Owls", away_team: "Comets", is_sandbox: true };
for (const [file, route, list] of [
  ["arb_finder", "arbitrage", "arbs"],
  ["ev_scanner", "ev", "opportunities"],
]) {
  const cases = [
    { response: [matchup], output: "1 row" },
    { response: { [list]: [matchup], sport_key: "basketball_nba", count: 1 }, output: "1 row" },
    { response: { opportunities: [] }, output: "0 rows" },
    { response: {}, error: "Expected a sandbox row list." },
    { response: { [list]: [], count: 1 }, error: "reported count" },
    { response: { [list]: [], sport_key: "baseball_mlb" }, error: "different sport" },
    { response: [null], error: "fictional NBA row" },
    { response: [{ ...matchup, is_sandbox: false }], error: "fictional NBA row" },
    { response: { detail: "try later" }, status: 429, error: "Could not read" },
  ];
  for (const fixture of cases) {
    const program = `
      import assert from "node:assert/strict";
      let calls = 0;
      globalThis.fetch = async (input, init) => {
        calls++;
        const url = new URL(input);
        assert.equal(url.origin, "https://parlay-api.com");
        assert.equal(url.pathname, "/v1/sandbox/sports/basketball_nba/${route}");
        assert.equal(url.searchParams.has("apiKey"), false);
        assert.equal(new Headers(init.headers).has("X-API-Key"), false);
        assert.equal(new Headers(init.headers).has("Authorization"), false);
        return Response.json(${JSON.stringify(fixture.response)}, {status: ${fixture.status ?? 200}});
      };
      await import("./examples/${file}.mjs");
      assert.equal(calls, 1);
    `;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", program], {
      encoding: "utf8", env: { ...process.env, PARLAYAPI_KEY: "fixture-only" }
    });
    assert.equal(result.status, fixture.error ? 1 : 0, result.stderr);
    if (fixture.error) {
      assert.ok(result.stderr.includes(fixture.error), result.stderr);
      assert.doesNotMatch(result.stdout, /sample: \d+ rows?/);
    } else {
      assert.ok(result.stdout.includes(fixture.output), result.stdout);
      if (fixture.output.startsWith("1")) assert.match(result.stdout, /Comets at Owls/);
    }
  }
}
console.log("Passed 18 offline scanner examples.");
