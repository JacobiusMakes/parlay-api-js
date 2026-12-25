// Run after `npm run build`. Offline: injected fetch and fake sockets.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ParlayAPI, ParlayAPIError } from "../dist/esm/index.js";

delete process.env.PARLAYAPI_KEY;
delete process.env.PARLAY_API_KEY;
const reply = (body, status = 200, headers = {}) =>
  new ParlayAPI({ apiKey: "fictional", fetch: async () => new Response(body, { status, headers }) });
const tests = {};

tests["422"] = async () => {
  const refused = [
    { error: "VALIDATION_ERROR", message: "Request failed validation. 1 field invalid.",
      errors: [{ path: "query.limit", message: "Input should be less than or equal to 10000" }] },
    { detail: [{ loc: ["query", "limit"], msg: "Input should be less than or equal to 10000" }] },
  ];
  for (const body of refused) {
    await assert.rejects(reply(JSON.stringify(body), 422).props("nba", { limit: 50000 }),
      /query\.limit: Input should be less than or equal to 10000/);
  }
};

for (const [name, run] of Object.entries(tests)) {
  let late;
  await Promise.race([run(), new Promise((_, reject) => { late = setTimeout(() => reject(new Error(name + ": still waiting")), 3000); })])
    .finally(() => clearTimeout(late));
  console.log("ok", name);
}
