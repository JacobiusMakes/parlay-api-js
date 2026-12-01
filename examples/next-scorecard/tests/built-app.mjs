import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir, readFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const sentinel = "CI-FICTIONAL-SCORECARD-KEY-ONLY";
async function verifyClientFiles(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) await verifyClientFiles(file);
    else {
      const bytes = await readFile(file);
      assert.ok(!bytes.includes(sentinel), file);
      assert.ok(!bytes.includes("PARLAYAPI_KEY"), file);
    }
  }
}
await verifyClientFiles(".next/static");

const available = net.createServer();
available.listen(0, "127.0.0.1");
await once(available, "listening");
const port = available.address().port;
await new Promise((resolve) => available.close(resolve));
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, PARLAY_SCORECARD_MODE: "fictional", PARLAYAPI_KEY: sentinel },
  stdio: ["ignore", "inherit", "inherit"],
});
const done = once(child, "exit");
try {
  let first;
  const base = "http://127.0.0.1:" + port;
  for (let i = 0; i < 150 && child.exitCode === null; i++) {
    try { first = await fetch(base, { signal: AbortSignal.timeout(3000) }); break; }
    catch { await pause(100); }
  }
  assert.equal(first?.status, 200);
  const html = await first.text();
  for (const text of ["Harbor Owls", "Prairie Foxes", "Awaiting a score", "Final", ">101<", ">94<"]) assert.ok(html.includes(text), text);
  assert.ok(!html.includes(sentinel));
  assert.match(first.headers.get("cache-control") || "", /no-store|private/);
  const empty = await fetch(base + "/?example=empty");
  assert.equal(empty.status, 200);
  const body = await empty.text();
  assert.ok(body.includes("No games in this response."));
  assert.ok(!body.includes("Harbor Owls") && !body.includes(sentinel));
  console.log("Built app rendered final, missing-score and empty states. Client assets and responses passed the dummy-key check.");
} finally {
  if (child.exitCode === null) child.kill("SIGTERM");
  await done;
}
