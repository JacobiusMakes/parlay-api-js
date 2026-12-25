// Run after `npm run build`: the key is a header, and live row names type as sent.
import assert from "node:assert/strict";
import { ParlayAPI } from "../dist/esm/index.js";

delete process.env.PARLAY_API_KEY;
delete process.env.PARLAYAPI_KEY;
const calls = [];
const fetch = async (url, init) => {
  calls.push({ url: new URL(url), init });
  return Response.json([]);
};

for (const name of ["PARLAY_API_KEY", "PARLAYAPI_KEY"]) {
  process.env[name] = `key-from-${name}`;
  await new ParlayAPI({ fetch }).odds("nba");
  const { url, init } = calls.at(-1);
  assert.equal(url.searchParams.has("apiKey"), false);
  assert.ok(!url.href.includes("key-from-"));
  assert.equal(new Headers(init.headers).get("x-api-key"), `key-from-${name}`);
  assert.equal(init.redirect, "manual");
  delete process.env[name];
}
await new ParlayAPI({ fetch }).odds("nba");
assert.equal(new Headers(calls.at(-1).init.headers).has("x-api-key"), false);
// A redirect is refused, whichever way the runtime reports it.
for (const answer of [new Response(null, { status: 302, headers: { Location: "https://other.example/" } }),
                      { type: "opaqueredirect", status: 0, ok: false, headers: new Headers() }]) {
  await assert.rejects(new ParlayAPI({ apiKey: "k", fetch: async () => answer }).odds("nba"),
    /^ParlayAPIError: redirect refused|redirect refused/);
}
// A runtime that rejects redirect: "error" still sends a keyed request.
await new ParlayAPI({ apiKey: "k", fetch: async (url, init) => {
  if (init.redirect === "error") throw new TypeError("Invalid redirect value");
  return Response.json([]);
} }).odds("nba");
// With the real fetch, the key never reaches the redirect target.
const { createServer } = await import("node:http");
const seen = [];
const server = createServer((req, res) => {
  seen.push(req.url);
  res.writeHead(302, { Location: "/elsewhere" }).end();
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
await assert.rejects(new ParlayAPI({ apiKey: "k", baseUrl }).odds("nba"), /redirect refused/);
server.close();
assert.equal(seen.length, 1);
// Printing or serializing a client does not show the key.
const { inspect } = await import("node:util");
const shown = new ParlayAPI({ apiKey: "hidden-key" });
assert.equal(shown.apiKey, "hidden-key");
assert.ok(!inspect(shown, { depth: 5 }).includes("hidden-key"));
assert.ok(!JSON.stringify(shown).includes("hidden-key"));
// Every bad answer is a ParlayAPIError, and a refusal keeps code and hint.
const answer = (body, status = 200) => new ParlayAPI({ apiKey: "k", fetch: async () => new Response(body, { status }) });
await assert.rejects(answer("<html>").usage(), e => e.name === "ParlayAPIError" && e.status === 200);
const cut = { status: 403, ok: false, type: "basic", headers: new Headers(), text: async () => { throw new TypeError("terminated"); } };
await assert.rejects(new ParlayAPI({ apiKey: "k", fetch: async () => cut }).usage(), e => e.name === "ParlayAPIError" && e.status === 403);
await assert.rejects(answer(JSON.stringify({ detail: { error: "OUT_OF_USAGE_CREDITS", message: "m", hint: "h" } }), 403).usage(),
  e => e.name === "CreditLimitExceededError" && e.code === "OUT_OF_USAGE_CREDITS" && e.hint === "h");
await assert.rejects(answer(JSON.stringify({ detail: [{ loc: ["query", "limit"], msg: "too big", input: "999" }] }), 422).usage(),
  { message: "HTTP 422: query.limit: too big" });
console.log("key-header ok");
