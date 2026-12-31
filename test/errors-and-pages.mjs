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

tests["a 422 with gaps reads cleanly"] = async () => {
  for (const [items, text] of [[[{ loc: null, msg: "bad" }], "bad"],
    [[{}, { path: "query.limit" }], "query.limit"]]) {
    await assert.rejects(reply(JSON.stringify({ detail: items }), 422).usage(),
      (e) => e.message.endsWith(text) && !/undefined|: :/.test(e.message));
  }
};

tests["a custom fetch with only json()"] = async () => {
  const fetch = async () => ({ ok: true, status: 200, headers: new Headers(), json: async () => [1] });
  assert.deepEqual(await new ParlayAPI({ apiKey: "fictional", fetch }).sports(), [1]);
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
  assert.deepEqual(await read(socket(1000, "", ['{"type":"connected"}'])), ["connected"]);
};

async function dropsThenEnds(closes) {
  let opened = 0;
  const dropping = class {
    constructor() {
      const code = closes[opened++];
      setTimeout(() => {
        this.onopen?.();
        setTimeout(() => {
          this.onmessage?.({ data: '{"type":"initial_state","data":[]}' });
          this.onerror?.();
          this.onclose?.({ code, reason: "" });
        });
      });
    }
    send() {}
    close() {}
  };
  assert.deepEqual(await read(dropping), Array(closes.length).fill("initial_state"));
  assert.equal(opened, closes.length);
}
// Runs the reconnect waits at once and returns how long each one was asked to be.
// `lasted` is how long each connection stays up, on a made-up clock.
async function waitsOf(run, { random = 0.5, lasted = [] } = {}) {
  const real = { timeout: globalThis.setTimeout.bind(globalThis), random: Math.random, now: Date.now };
  const waits = [];
  let clock = 0;
  globalThis.setTimeout = (fn, ms, ...rest) => {
    if (ms >= 100) { waits.push(Math.round(ms)); return real.timeout(fn, 0, ...rest); }
    return real.timeout(fn, ms, ...rest);
  };
  Math.random = () => random;
  Date.now = () => clock;
  try {
    await run(() => { clock += lasted.shift() ?? 0; });
  } finally {
    globalThis.setTimeout = real.timeout;
    Math.random = real.random;
    Date.now = real.now;
  }
  return waits;
}
tests["one game from the first snapshot, including reconnects"] = async () => {
  const eventId = "ef/9 + #?&event_id=wrong";
  const opened = [], sent = [], results = [];
  const client = new ParlayAPI({ apiKey: "demo+&" });
  const options = { eventId, webSocket: class {
    constructor(address) {
      const url = new URL(address);
      opened.push(url);
      const attempt = opened.length;
      // The server chooses the first snapshot before it reads any subscribe message.
      const requested = url.searchParams.get("event_id");
      const data = [{ event_id: "book-specific-id" }, { event_id: "other-game" }];
      if (requested === eventId) data.pop();
      setTimeout(() => {
        this.onopen();
        setTimeout(() => {
          for (const frame of [
            { type: "connected", filters: { event_id: requested } },
            { type: "initial_state", data },
          ]) this.onmessage({ data: JSON.stringify(frame) });
          this.onclose({ code: attempt === 1 ? 1006 : 1000 });
        });
      });
    }
    send(data) { sent.push(data); }
    close() {}
  }};
  const delays = await waitsOf(async () => {
    for await (const frame of client.streamOdds("nba", options)) {
      if (frame.type === "initial_state") results.push(frame.data);
      // A caller reusing the options object cannot redirect this subscription.
      options.eventId = "other-game";
    }
  });
  assert.deepEqual(results, [[{ event_id: "book-specific-id" }], [{ event_id: "book-specific-id" }]]);
  assert.deepEqual(delays, [1000]);
  assert.equal(opened.length, 2);
  for (const url of opened) {
    assert.equal(url.pathname, "/ws/odds/basketball_nba");
    assert.deepEqual([...url.searchParams], [["apiKey", "demo+&"], ["event_id", eventId]]);
  }
  assert.deepEqual(sent, []);
};

tests["a gateway must confirm the requested game before sending prices"] = async () => {
  for (const first of [
    { type: "connected", filters: { event_id: "different" } },
    { type: "connected" }, { type: "initial_state", data: [] }, null,
  ]) {
    const ws = socket(1000, "", [JSON.stringify(first), '{"type":"initial_state","data":[]}']);
    const stream = new ParlayAPI("demo").streamOdds("nba", { webSocket: ws, eventId: "fixture" });
    await assert.rejects(stream.next(), /event filter/);
  }
};

tests["an empty eventId keeps the sport stream and a URL without apiKey still encodes the filter"] = async () => {
  const client = new ParlayAPI({ apiKey: "" });
  for (const eventId of [undefined, "", "game-3"]) {
    const data = { type: "connected", filters: { event_id: eventId || null } };
    const Fake = socket(1000, "", [JSON.stringify(data)]);
    let opened;
    class WS extends Fake {
      constructor(url) { super(); opened = url; }
    }
    const got = [];
    for await (const frame of client.streamOdds("nba", { eventId, webSocket: WS })) got.push(frame);
    assert.deepEqual(got, [data]);
    assert.equal(opened, client.websocketUrl("nba") + (eventId ? "?event_id=game-3" : ""));
  }
};

function dropping(closes, beforeClose = () => {}) {
  let opened = 0;
  return class {
    constructor() {
      const code = closes[opened++];
      setTimeout(() => {
        this.onopen?.();
        setTimeout(() => {
          this.onmessage?.({ data: '{"type":"initial_state","data":[{}]}' });
          beforeClose();
          this.onclose?.({ code, reason: "" });
        });
      });
    }
    send() {}
    close() {}
  };
}
tests["a stream closed right after its snapshot waits longer each time"] = async () => {
  const closes = [1013, 1013, 1013, 1013, 1013, 1013, 1013, 1000];
  assert.deepEqual(await waitsOf(() => read(dropping(closes))),
    [1000, 2000, 4000, 8000, 16000, 30000, 30000]);
};
tests["a connection that lasted a minute starts the waits again"] = async () => {
  const waits = await waitsOf((tick) => read(dropping([1006, 1006, 1006, 1006, 1000], tick)),
    { lasted: [0, 0, 60_000, 59_999] });
  assert.deepEqual(waits, [1000, 2000, 1000, 2000]);
};
tests["reconnect waits are spread"] = async () => {
  const wait = async (random) => (await waitsOf(() => read(dropping([1012, 1000])), { random }))[0];
  assert.equal(await wait(0), 500);
  assert.equal(await wait(0.999), 1499);
};

tests["a null key still reads the environment"] = async () => {
  const sent = async (apiKey) => {
    let key;
    await new ParlayAPI({ apiKey, fetch: async (u, i) => { key = i.headers["X-API-Key"]; return new Response("{}"); } }).usage();
    return key;
  };
  process.env.PARLAYAPI_KEY = "fromenv";
  try {
    assert.equal(await sent(null), "fromenv");
    assert.equal(await sent(undefined), "fromenv");
    assert.equal(await sent(""), undefined);
  } finally {
    delete process.env.PARLAYAPI_KEY;
  }
};

tests["the README web server listens only on this machine"] = async () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const lines = readme.split("\n").filter((line) => line.includes("http.server"));
  assert.ok(lines.length > 0);
  for (const line of lines) assert.match(line, /--bind 127\.0\.0\.1/);
};

// The waits are made instant, so three reconnects fit the limit of one test.
tests["a dropped stream is opened again"] = () => waitsOf(() => dropsThenEnds([1006, 1012, 1000]));
tests["a stream closed as going away, or with no code, is opened again"] = () => waitsOf(() => dropsThenEnds([1001, 1005, 1000]));

// Deno reports 0, not 1006, when a connection ends without a close frame.
tests["a drop with no close code, as Deno reports it, is opened again"] = () => waitsOf(() => dropsThenEnds([0, 0, 1000]));

tests["the connection cap after a drop is waited out, then throws"] = async () => {
  const full = (n) => Array(n).fill(4002);
  const waits = await waitsOf(() => read(dropping([1006, ...full(5), 1006, ...full(5), 1000])));
  assert.equal(waits.length, 12);
  assert.deepEqual(await waitsOf(() => assert.rejects(read(dropping([1006, ...full(6)])), /4002/)),
    [1000, 2000, 4000, 8000, 16000, 30000]);
  // On the first connect it is a refusal at once, as before.
  assert.deepEqual(await waitsOf(() => assert.rejects(read(dropping([4002])), /4002/)), []);
  await assert.rejects(read(dropping([1006, 4001])), /4001/);
};

// Browsers and edge runtimes throw when fetch is called as a method of another object.
function strictFetch() {
  if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
  return Promise.resolve(new Response("[]", { headers: { "content-type": "application/json" } }));
}

tests["fetch is called as a browser allows it"] = async () => {
  const real = globalThis.fetch;
  globalThis.fetch = strictFetch;
  try {
    assert.deepEqual(await new ParlayAPI({ sandbox: true, apiKey: "" }).sports(), []);
    assert.deepEqual(await new ParlayAPI({ sandbox: true, apiKey: "", fetch: strictFetch }).sports(), []);
  } finally {
    globalThis.fetch = real;
  }
};

tests["an environment that may not be read does not stop the client"] = async () => {
  const real = Object.getOwnPropertyDescriptor(process, "env");
  Object.defineProperty(process, "env", {
    configurable: true,
    get() { throw new Error("NotCapable: Requires env access"); },
  });
  try {
    assert.deepEqual(await new ParlayAPI({ sandbox: true, fetch: strictFetch }).sports(), []);
  } finally {
    Object.defineProperty(process, "env", real);
  }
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
  assert.equal(await sent(), "second"); // PARLAY_API_KEY is read first, as in the Python client
  delete process.env.PARLAYAPI_KEY;
  delete process.env.PARLAY_API_KEY;
};

tests["a cut answer can be seen and paged"] = async () => {
  const asked = [];
  const cut = new ParlayAPI({ apiKey: "fictional", fetch: async (url) => {
    asked.push(new URL(url));
    return new Response("[]", { headers: { "x-archive-truncated": "game_lines", "x-archive-next-offset": "5000" } });
  } });
  await cut.closingOdds("nba", { limit: 5000, offset: 0 });
  assert.equal(asked[0].searchParams.get("limit"), "5000");
  assert.equal(asked[0].searchParams.get("offset"), "0");
  assert.deepEqual(cut.lastPage, { more: true, nextOffset: 5000 });
  const whole = reply("[]", 200, { "x-archive-truncated": "false" });
  await whole.closingOdds("nba");
  assert.deepEqual(whole.lastPage, { more: false, nextOffset: null });
  const props = reply("[]", 200, { "x-result-has-more": "true", "x-next-offset": "100" });
  await props.props("nba");
  assert.deepEqual(props.lastPage, { more: true, nextOffset: 100 });
  const other = reply("[]");
  await other.sports();
  assert.equal(other.lastPage, null);
};

const realTimeout = setTimeout; // a test may replace the global one while it runs
for (const [name, run] of Object.entries(tests)) {
  let late;
  await Promise.race([run(), new Promise((_, reject) => { late = realTimeout(() => reject(new Error(name + ": still waiting")), 3000); })])
    .finally(() => clearTimeout(late));
  console.log("ok", name);
}
