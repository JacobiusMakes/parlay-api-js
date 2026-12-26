// Exercise the actual guide with a packed client, fake keys and no network.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";

const guide = readFileSync("README.md", "utf8");
const example = text => text.split("```js\n")[1].split("\n```")[0];
const sandbox = example(guide);
const fixture = "private-fixture-value";
const other = "legacy-fixture-value";
let sequence = 0;
const run = async (snippet, reply, key = fixture, status = 200) => {
  process.env.PARLAY_API_KEY = key;
  process.env.PARLAYAPI_KEY = other;
  let output = "";
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(url), key: new Headers(init.headers).get("x-api-key"), redirect: init.redirect });
    if (reply instanceof Error) throw reply;
    return Response.json(reply, { status });
  };
  const print = console.log, error = console.error;
  console.log = console.error = (...args) => { output += args.join(" ") + "\n"; };
  const name = `guide-check-${++sequence}.mjs`;
  writeFileSync(name, snippet, { flag: "wx" });
  try {
    await import("./" + name);
  } finally {
    unlinkSync(name);
    console.log = print;
    console.error = error;
  }
  const code = process.exitCode || 0;
  process.exitCode = 0;
  assert(!output.includes(fixture) && !output.includes(other));
  return { calls, output, code };
};

const demo = await run(sandbox, []);
assert.deepEqual(demo.calls.map(c => c.url.pathname), [
  "/v1/sandbox/sports/basketball_nba/odds", "/v1/sandbox/sports/basketball_nba/props"
]);
assert(demo.calls.every(c => c.key === null), "The keyless example must ignore both environment keys");
const check = example(guide.split("## Check NBA player points before paying for a page")[1]);
const row = { bookmaker: "fictional", api_visible_rows: 2 };
const data = { sport_key: "basketball_nba", sources: [row] };
for (const key of ["", " ", "bad key", "bad\nkey"]) {
  const r = await run(check, data, key);
  assert.equal(r.calls.length, 0);
  assert.equal(r.code, 1);
}
for (const [body, status, match, exit] of [
  [data, 200, /fictional: 2/, 0],
  [{ ...data, sources: [] }, 200, /No visible rows/, 0],
  [{ ...data, sources: [{ ...row, api_visible_rows: 0 }] }, 200, /No visible rows/, 0],
  [{ ...data, sport_key: "baseball_mlb" }, 200, /unknown/i, 1],
  [{ ...data, sources: [row, row] }, 200, /unknown/i, 1],
  [{ ...data, sources: [row, { bookmaker: "b", api_visible_rows: 49 }] }, 200, /unknown/i, 1],
  [{ ...data, sources: [{ ...row, api_visible_rows: "2" }] }, 200, /unknown/i, 1],
  [{ ...data, sources: [null] }, 200, /unknown/i, 1],
  [{ message: fixture }, 403, /HTTP 403/, 1],
  [{ message: fixture }, 429, /HTTP 429/, 1],
  [new Error(fixture), 200, /unknown/i, 1],
]) {
  const { calls, output, code } = await run(check, body, fixture, status);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.href, "https://parlay-api.com/v1/sports/basketball_nba/props/coverage?markets=player_points&limit=50");
  assert.equal(calls[0].key, fixture);
  assert.equal(calls[0].redirect, "error");
  assert.equal(code, exit);
  assert.match(output, match);
  if (exit) assert.doesNotMatch(output, /fictional:|No visible rows/);
}
console.log("First points guide passed 16 offline cases.");
