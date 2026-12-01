// Run in the installed-package consumer. Every response and timer is local.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as esm from "parlay-api";
const cjs = createRequire(import.meta.url)("parlay-api");

async function exercise(sdk, replies, options = {}) {
  const calls = [], waits = [], cancelled = [];
  const attemptTimeout = 32_123; // Distinguish per-fetch timeouts from backoff timers.
  const client = new sdk.ParlayAPI({
    apiKey: "fictional", timeout: attemptTimeout, maxRetries: options.maxRetries,
    fetch: async (url, init) => {
      const n = calls.length;
      calls.push({ url, body: init.body, method: init.method, signal: init.signal });
      const reply = replies[n];
      assert.ok(reply, "unexpected extra request");
      if (reply instanceof Error) throw reply;
      const [status, after] = reply;
      const headers = { "x-requests-last": String(n) };
      if (after !== undefined) headers["Retry-After"] = after;
      const data = Buffer.from(status === 200 ? '[]' : 'limit fixture');
      const body = new ReadableStream({
        start(controller) { controller.enqueue(data); if (status !== 429 || n === replies.length-1) controller.close(); },
        cancel() { cancelled.push(n); },
      });
      return new Response(body, { status, headers });
    },
  });
  const originalTimer = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...args) => {
    if (ms === attemptTimeout) return originalTimer(fn, ms, ...args);
    waits.push(ms);
    return originalTimer(fn, 0, ...args);
  };
  let result, failure;
  try {
    result = await (options.post ? client.parlayVerdict([{sport:"nba"},{sport:"nba"}]) : client.sports());
  } catch (error) {
    failure = error;
  } finally {
    globalThis.setTimeout = originalTimer;
  }
  assert.equal(calls.length, replies.length);
  assert.equal(new Set(calls.map(c=>c.signal)).size,calls.length);
  assert.equal(new Set(calls.map(c=>c.url)).size,1);
  assert(calls.every(c=>!c.signal.aborted));
  if (options.error) {
    assert.ok(failure instanceof sdk[options.error], String(failure));
  } else {
    assert.ifError(failure); assert.deepEqual(result, []);
  }
  if (!(replies.at(-1) instanceof Error)) assert.equal(client.lastQuota.requestsLast, replies.length-1);
  return {calls, waits, cancelled};
}

for (const sdk of [esm,cjs]) {
  for(const maxRetries of [undefined, 0]) {
    const r=await exercise(sdk,[[429,"0"]],{maxRetries,error:"RateLimitedError"});
    assert.deepEqual(r.waits,[]);
  }
  let r=await exercise(sdk,[[429,"1"],[429,"0"],[200]],{maxRetries:2});
  assert.deepEqual(r.waits,[1000,0]);assert.deepEqual(r.cancelled,[0,1]);
  r=await exercise(sdk,[[429],[429,"invalid"],[429]],{maxRetries:2,error:"RateLimitedError"});
  assert(r.waits[0]>=500 && r.waits[0]<750 && r.waits[1]>=1000 && r.waits[1]<1250);
  r=await exercise(sdk,[[429,"31"]],{maxRetries:2,error:"RateLimitedError"});
  assert.deepEqual(r.waits,[]);
  r=await exercise(sdk,[[429,new Date(Date.now()-5000).toUTCString()],[200]],{maxRetries:1});
  assert.deepEqual(r.waits,[0]);
  r=await exercise(sdk,[[429,new Date(Date.now()+120000).toUTCString()]],{maxRetries:1,error:"RateLimitedError"});
  assert.deepEqual(r.waits,[]);
  for(const [status,error] of [[401,"InvalidAPIKeyError"],[403,"TierGatedError"],[503,"ParlayAPIError"]]) {
    r=await exercise(sdk,[[status]],{maxRetries:2,error});assert.deepEqual(r.waits,[]);
  }
  r=await exercise(sdk,[new Error("transport unavailable")],{maxRetries:2,error:"ParlayAPIError"});
  assert.deepEqual(r.waits,[]);
  r=await exercise(sdk,[[429,"0"],[200]],{maxRetries:1,post:true});
  assert(r.calls.every(c=>c.method==="POST"));assert.equal(r.calls[0].body,r.calls[1].body);
  for(const maxRetries of [-1,1.5,Infinity,NaN]) assert.throws(()=>new sdk.ParlayAPI({maxRetries}),RangeError);
}
console.log("Rate-limit recovery passed in the installed ES module and CommonJS client.");
