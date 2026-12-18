// Run offline with node --test test/share-board.mjs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { shareInFlight } from "../examples/share-board/share-board.mjs";

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("late joiners share one pending read and get independent nested JSON", async () => {
  const first = deferred();
  const source = { events: [{ prices: [125, -145] }], next: null };
  let reads = 0;
  const read = shareInFlight((...args) => {
    assert.deepEqual(args, []);
    reads++;
    return first.promise;
  });

  const a = read();
  const b = read();
  await Promise.resolve();
  assert.equal(reads, 1);
  const c = read();
  await Promise.resolve();
  assert.equal(reads, 1);
  first.resolve(source);

  const [ticker, table, chart] = await Promise.all([a, b, c]);
  ticker.events[0].prices[0] = 200;
  table.events.pop();
  assert.deepEqual(chart, { events: [{ prices: [125, -145] }], next: null });
  assert.notEqual(chart.events[0].prices, source.events[0].prices);
  assert.deepEqual(source, chart);
  assert.equal(reads, 1);
});

test("a refresh after fulfillment starts a new read without retaining the last value", async () => {
  let reads = 0;
  const read = shareInFlight(() => ({ sequence: ++reads }));
  assert.deepEqual(await read(), { sequence: 1 });
  assert.deepEqual(await Promise.all([read(), read()]), [{ sequence: 2 }, { sequence: 2 }]);
  assert.equal(reads, 2);
});

test("every waiter sees the same failure, and only an explicit later call starts again", async () => {
  const pending = deferred();
  const error = new Error("fixture unavailable");
  let reads = 0;
  const read = shareInFlight(() => ++reads === 1 ? pending.promise : { events: [] });
  const results = Promise.allSettled([read(), read(), read()]);
  await Promise.resolve();
  pending.reject(error);
  for (const result of await results) {
    assert.equal(result.status, "rejected");
    assert.equal(result.reason, error);
  }
  assert.equal(reads, 1);
  assert.deepEqual(await read(), { events: [] });
  assert.equal(reads, 2);
});

test("a synchronous throw also reaches both waiters and releases the next call", async () => {
  let reads = 0;
  const read = shareInFlight(() => {
    if (++reads === 1) throw new Error("bad fixture");
    return null;
  });
  await Promise.all([assert.rejects(read(), /bad fixture/), assert.rejects(read(), /bad fixture/)]);
  assert.equal(reads, 1);
  assert.equal(await read(), null);
  assert.equal(reads, 2);
});

test("invalid calls cannot launch, join or disrupt an authorized read", async () => {
  assert.throws(() => shareInFlight(null), TypeError);
  const pending = deferred();
  let reads = 0;
  const read = shareInFlight(() => { reads++; return pending.promise; });
  await assert.rejects(read(undefined), TypeError);
  assert.equal(reads, 0);
  const initial = read();
  await assert.rejects(read("other-board"), TypeError);
  const final = read();
  pending.resolve({ board: "A" });
  assert.deepEqual(await Promise.all([initial, final]), [{ board: "A" }, { board: "A" }]);
  assert.equal(reads, 1);
});

test("separate instances are independent even if given the same function", async () => {
  const requests = [deferred(), deferred()];
  let reads = 0;
  const source = () => requests[reads++].promise;
  const a = shareInFlight(source);
  const b = shareInFlight(source);
  const result = Promise.all([a(), b(), b(), a()]);
  await Promise.resolve();
  assert.equal(reads, 2);
  requests[1].resolve("B");
  requests[0].resolve("A");
  assert.deepEqual(await result, ["A", "B", "B", "A"]);
});

test("an unsupported, uncloneable value does not block the next read", async () => {
  let reads = 0;
  const read = shareInFlight(() => ++reads === 1 ? { callback() {} } : []);
  await assert.rejects(read(), { name: "DataCloneError" });
  assert.deepEqual(await read(), []);
  assert.equal(reads, 2);
});

test("the offline demo shows overlap, isolation and a new read", () => {
  const path = fileURLToPath(new URL("../examples/share-board/demo.mjs", import.meta.url));
  const output = execFileSync(process.execPath, [path], { encoding: "utf8", timeout: 5000 });
  assert.deepEqual(output.trim().split(/\r?\n/), [
    "Two panels, 1 board read",
    "Ticker: hidden",
    "Table: Comets +125",
    "Refresh: Comets +130 (2 total reads)",
  ]);
});
