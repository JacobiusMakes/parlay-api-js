// Run inside the temporary installed-package consumer created by package.mjs.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const readme = readFileSync("README.md", "utf8");
const section = readme.split("### Check your first NBA moneyline with your own key")[1];
const snippet = section.split("```js\n")[1].split("\n```")[0];
writeFileSync("nba-check.mjs", snippet);
const secret = "private-fixture-key";
const pair = [{ sport_key: "basketball_nba", home_team: "Owls", away_team: "Comets",
  bookmakers: [{ key: "demo_book", markets: [{ key: "h2h", outcomes: [
    { name: "Owls", price: -140 }, { name: "Comets", price: 125 }
  ] }] }] }];

function run({remaining, games = pair, status = 200, error, key = secret}) {
  const shouldCall = Boolean(key) && !/[^!-~]/.test(key);
  const headers = remaining == null ? {} : {"x-requests-remaining": String(remaining)};
  const body = status === 200 ? games : {detail: {error, message: secret}};
  const mock = `
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      const parsed = new URL(url);
      if (calls++ || parsed.origin !== "https://parlay-api.com" ||
          parsed.pathname !== "/v1/sports/basketball_nba/odds" ||
          parsed.searchParams.get("markets") !== "h2h" ||
          parsed.searchParams.get("include_live") !== "false" ||
          parsed.searchParams.get("regions") !== "us" ||
          parsed.searchParams.has("apiKey") || parsed.href.includes(process.env.PARLAY_API_KEY) ||
          options.headers.get("X-API-Key") !== process.env.PARLAY_API_KEY ||
          options.redirect !== "error") process.exit(90);
      return new Response(${JSON.stringify(JSON.stringify(body))}, ${JSON.stringify({status, headers})});
    };
    process.on("exit", () => { if (calls !== ${shouldCall ? 1 : 0}) process.exitCode = 91; });
  `;
  writeFileSync("fixture.mjs",mock);
  const result = spawnSync(process.execPath, ["--import", "./fixture.mjs", "nba-check.mjs"],
    {encoding:"utf8", env:{PARLAYAPI_KEY:"previous-key",
      ...(key === null ? {} : {PARLAY_API_KEY:key})},timeout:5000});
  assert.equal(result.status, status === 200 && shouldCall ? 0 : 1, result.stderr);
  const text = result.stdout + result.stderr;
  assert.ok(!text.includes(secret) && !text.includes("previous-key"));
  return text;
}

for (const n of [0, 23, 24, 239, 240, 719, 720, 959, 960, 7199, 7200, 28799, 28800]) {
  const result = run({remaining:n});
  assert.match(result, /demo_book Comets 125 at Owls -140/);
  for (const [seconds, cost] of [[600,24],[60,240],[15,960]]) {
    assert.ok(result.split("\n").includes(seconds+"s checks: "+Math.min(30, Math.floor(n/cost))+"/30 four-hour nights at one credit per check"));
  }
  assert.equal(result.includes("/dashboard/billing"), n < 720);
}
for (const remaining of [null,"", "0junk", "-1", "1.5", "9007199254740992"]) {
  const result = run({remaining});
  assert.match(result, /Remaining credits unknown/);
  assert.doesNotMatch(result, /four-hour nights/);
}
assert.match(run({games:[],remaining:960}),/Zero games returned[\s\S]+60s checks: 4\/30/);
for (const key of [null, "", " ", "bad key", "bad\nkey", "café"]) {
  assert.match(run({key}), /hidden prompt/);
}
assert.match(section, /unset PARLAYAPI_KEY \|\| exit 1\n  PARLAY_API_KEY="\$key" node nba-check\.mjs/);
for (const [status,error,expected] of [
  [401,"UNAUTHORIZED","HTTP 401: check the selected PARLAY_API_KEY"], [402,"PAST_DUE","review your account billing"],
  [403,"OUT_OF_USAGE_CREDITS","credit reset"],[403,"CREDIT_LIMIT_REACHED","credit reset"],
  [403,"HISTORICAL_LIMIT","check access"],[403,"FORBIDDEN","check access"],
  [429,"RATE_LIMITED","stop polling"],[503,"OUTAGE","HTTP 503"]
]) {
  const result = run({status,error,remaining:960});
  assert.ok(result.includes(expected), result);
  assert.doesNotMatch(result, /four-hour nights/);
  if (expected !== "credit reset" && status !== 402) assert.doesNotMatch(result,/billing|change your plan/);
}
console.log("NBA balance checks passed");
