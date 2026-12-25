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

tests["timeout covers the body"] = async () => {
  const stall = async (url, init) => new Response(new ReadableStream({ start(c) {
    init.signal.addEventListener("abort", () => c.error(new DOMException("aborted", "AbortError")));
  } }));
  await assert.rejects(new ParlayAPI({ apiKey: "fictional", timeout: 50, fetch: stall }).usage(),
    (e) => e instanceof ParlayAPIError && /within 50 ms/.test(e.message));
};
tests["a body that is not JSON"] = async () => {
  await assert.rejects(reply("<html>").usage(), ParlayAPIError);
};

function socket(code, reason, frames = []) {
  return class {
    constructor() {
      setTimeout(() => {
        this.onopen?.();
        setTimeout(() => {
          for (const data of frames) this.onmessage?.({ data });
          this.onclose?.({ code, reason });
        });
      });
    }
    send() {}
    close() {}
  };
}
async function read(webSocket) {
  const got = [];
  for await (const frame of new ParlayAPI("fictional").streamOdds("nba", { webSocket })) got.push(frame.type);
  return got;
}
tests["a refused stream says why"] = async () => {
  await assert.rejects(read(socket(4001, "Streaming needs Business tier or above")), /4001.*Business tier/);
  await assert.rejects(read(socket(1008, "Invalid API key")), /1008.*Invalid API key/);
  assert.deepEqual(await read(socket(1001, "restart", ['{"type":"connected"}'])), ["connected"]);
  assert.deepEqual(await read(socket(1000, "", ['{"type":"connected"}'])), ["connected"]);
};

tests["PropRow names the live fields"] = async () => {
  const types = readFileSync(new URL("../dist/types/index.d.ts", import.meta.url), "utf8");
  const row = types.slice(types.indexOf("interface PropRow"), types.indexOf("type JsonRecord"));
  assert.match(row, /\bplayer\?: string/);
  assert.match(row, /\bmarket_key\?: string/);
};

tests["both key variable names"] = async () => {
  const sent = async () => {
    let key;
    await new ParlayAPI({ fetch: async (u, i) => { key = i.headers["X-API-Key"]; return new Response("{}"); } }).usage();
    return key;
  };
  process.env.PARLAY_API_KEY = "second";
  assert.equal(await sent(), "second");
  process.env.PARLAYAPI_KEY = "first";
  assert.equal(await sent(), "first");
  delete process.env.PARLAYAPI_KEY;
  delete process.env.PARLAY_API_KEY;
};

for (const [name, run] of Object.entries(tests)) {
  let late;
  await Promise.race([run(), new Promise((_, reject) => { late = setTimeout(() => reject(new Error(name + ": still waiting")), 3000); })])
    .finally(() => clearTimeout(late));
  console.log("ok", name);
}
