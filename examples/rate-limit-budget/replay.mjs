// Run with Node 18+ after installing the SDK. All replies are invented.
import assert from "node:assert/strict";
import { ParlayAPI, RateLimitedError, TierGatedError } from "parlay-api";

async function replay(label, replies, expectedError) {
  let requests = 0;
  const client = new ParlayAPI({
    apiKey: "fictional-example-only",
    maxRetries: 2,
    fetch: async () => {
      const status = replies[requests++];
      assert.ok(status, "Unexpected extra attempt");
      return new Response(status === 200 ? '["fixture"]' : "Example response", {
        status,
        headers: { "Retry-After": "1" },
      });
    },
  });

  try {
    const rows = await client.sports();
    assert.equal(expectedError, undefined);
    assert.deepEqual(rows, ["fixture"]);
    console.log(label, requests, "calls, one result");
  } catch (error) {
    if (!expectedError || !(error instanceof expectedError)) throw error;
    console.log(label, requests, requests === 1 ? "call," : "calls,", error.name);
  }
  assert.equal(requests, replies.length);
}

await replay("One transient limit:", [429, 200]);
await replay("Persistent limit:", [429, 429, 429], RateLimitedError);
await replay("Plan denial:", [403], TierGatedError);
