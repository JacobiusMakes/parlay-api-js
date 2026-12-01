// Run in the installed-package consumer created by package.mjs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as esm from "parlay-api";
const cjs = createRequire(import.meta.url)("parlay-api");

const cases = [
  [401, { detail: { error: "UNAUTHORIZED", message: "Invalid key" } }, "InvalidAPIKeyError", "Invalid key"],
  [403, { detail: { error: "OUT_OF_USAGE_CREDITS", message: "Allowance reached" } }, "CreditLimitExceededError", "Allowance reached"],
  [403, { detail: { error: "CREDIT_LIMIT_REACHED", message: "No balance" } }, "CreditLimitExceededError", "No balance"],
  [403, { detail: { error: "HISTORICAL_LIMIT", message: "Outside plan limit" } }, "TierGatedError", "Outside plan limit"],
  [403, { detail: { error: "TIER_INSUFFICIENT", message: "Requires a different tier" } }, "TierGatedError", "Requires a different tier"],
  [403, { detail: "Credit limit exceeded" }, "CreditLimitExceededError", "Credit limit exceeded"],
  [403, { message: "Insufficient credits" }, "CreditLimitExceededError", "Insufficient credits"],
  [403, { detail: { error: "FORBIDDEN", message: "Cannot view credit history" } }, "TierGatedError", "Cannot view credit history"],
  [429, { detail: { message: "Rate limit reached" } }, "RateLimitedError", "Rate limit reached"],
  [503, "Temporarily unavailable", "ParlayAPIError", "HTTP 503: Temporarily unavailable"],
  [403, { detail: { message: ["unexpected"] } }, "TierGatedError", "HTTP 403"],
];

for (const sdk of [esm, cjs]) {
  for (const [status, body, name, message] of cases) {
    let attempts = 0;
    const client = new sdk.ParlayAPI({
      apiKey: "fixture",
      fetch: async () => {
        attempts++;
        return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
      },
    });
    await assert.rejects(client.odds("basketball_nba", { markets: "h2h" }), (error) => {
      assert.ok(error instanceof sdk[name], name);
      assert.equal(error.name, name);
      assert.equal(error.status, status);
      assert.equal(error.message, message);
      return true;
    });
    assert.equal(attempts, 1);
  }
}
