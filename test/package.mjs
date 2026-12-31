// Run after npm run build. Exercise the packed distribution as a new consumer.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const consumer = mkdtempSync(join(tmpdir(), "parlay-js-consumer-"));
const npmCli = process.env.npm_execpath;
const node = (args, cwd) => execFileSync(process.execPath, args, { cwd, encoding: "utf8" });
const npm = (args, cwd) => npmCli
  ? node([npmCli, ...args], cwd)
  : execFileSync("npm", args, { cwd, encoding: "utf8" });

try {
  const [pack] = JSON.parse(npm(["pack", "--json", "--ignore-scripts", "--pack-destination", consumer], root));
  if (pack.files.some(({ path }) => /^(examples|test)\//.test(path)))
    throw new Error("Repository examples or tests entered the SDK tarball.");
  node(["--test", "test/nba-slate.mjs"], root);
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ private: true }));
  npm(["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "./" + pack.filename], consumer);

  const check = [
    'assert.equal(VERSION, ' + JSON.stringify(pack.version) + ');',
    'assert.equal(resolveSportKey("nba"), "basketball_nba");',
    'assert.equal(resolveSportKey("epl"), "soccer_epl");',
    'assert.equal(resolveSportKey("mma"), "mma");',
    'assert.equal(resolveSportKey("constructor"), "constructor");',
    'assert.deepEqual(devig(-110, -110), [0.5, 0.5]);',
    'assert.equal(ParlayAPI.devigDecimal, devigDecimal);',
    'assert.deepEqual(devig(-100, 100), [0.5, 0.5]);',
    'assert.throws(() => devig(1.5, 2.8), /devigDecimal/);',
    'assert.throws(() => devig(-110, Infinity));',
    'assert.throws(() => devigDecimal(1, 2.8));',
    'assert.throws(() => devigDecimal(1.5, NaN));',
    'assert.ok(Math.abs(devigDecimal(1.5, 2.8)[0] - 28/43) < 1e-12);',
    'for (const method of ["multiplicative", "additive", "power"]) {',
    '  const a = devig(-200, 180, method), d = devigDecimal(1.5, 2.8, method);',
    '  assert.ok(a.every((p, i) => Math.abs(p - d[i]) < 1e-12));',
    '}',
    'for (const pair of [[-2000, 100], [10000, 10000], [-10000, -10000]]) {',
    '  const [p, q] = devig(...pair, "power");',
    '  assert.ok(Math.abs(p + q - 1) < 1e-12 && p >= q);',
    '}',
    'assert.ok(Math.abs(marketHold([-110, -110]) - 1 / 21) < 1e-12);',
  ].join("\n");
  writeFileSync(join(consumer, "runtime.mjs"), 'import assert from "node:assert/strict";\nimport { VERSION, ParlayAPI, devig, devigDecimal, marketHold, resolveSportKey } from "parlay-api";\n' + check);
  writeFileSync(join(consumer, "runtime.cjs"), 'const assert = require("node:assert/strict");\nconst { VERSION, ParlayAPI, devig, devigDecimal, marketHold, resolveSportKey } = require("parlay-api");\n' + check);
  node(["runtime.mjs"], consumer);
  node(["runtime.cjs"], consumer);
  copyFileSync(join(root, "test", "first-errors.mjs"), join(consumer, "first-errors.mjs"));
  node(["first-errors.mjs"], consumer);
  copyFileSync(join(root, "README.md"), join(consumer, "README.md"));
  copyFileSync(join(root, "test", "first-points.mjs"), join(consumer, "first-points.mjs"));
  node(["first-points.mjs"], consumer);
  copyFileSync(join(root, "test", "nba-balance.mjs"), join(consumer, "nba-balance.mjs"));
  node(["nba-balance.mjs"], consumer);
  copyFileSync(join(root, "test", "public-preview.mjs"), join(consumer, "public-preview.mjs"));
  node(["public-preview.mjs"], consumer);
  copyFileSync(join(root, "test", "rate-limits.mjs"), join(consumer, "rate-limits.mjs"));
  node(["rate-limits.mjs"], consumer);
  copyFileSync(join(root, "examples", "rate-limit-budget", "replay.mjs"), join(consumer, "replay.mjs"));
  const replay = node(["replay.mjs"], consumer);
  for (const line of [
    "One transient limit: 2 calls, one result",
    "Persistent limit: 3 calls, RateLimitedError",
    "Plan denial: 1 call, TierGatedError",
  ]) {
    if (!replay.includes(line)) throw new Error("Missing replay outcome: " + line);
  }

  const types = 'import { ParlayAPI, devig, devigDecimal, marketHold, resolveSportKey } from "parlay-api";\n'
    + 'const overround: number = marketHold([-110, -110] as const);\n'
    + 'const key: string = resolveSportKey("nba");\n'
    + 'const client: ParlayAPI = new ParlayAPI({ sandbox: true, maxRetries: 2 });\n'
    + 'const preview: Promise<import("parlay-api").OddsPreview> = client.previewOdds("nba");\n'
    + 'const decimal: [number, number] = devigDecimal(1.5, 2.8, "power");\n'
    + 'const staticFair: [number, number] = ParlayAPI.devigDecimal(1.5, 2.8);\n'
    + 'const fair: [number, number] = devig(-110, -110);\n';
  for (const name of ["consumer.mts", "consumer.cts"]) writeFileSync(join(consumer, name), types);
  node([join(root, "node_modules/typescript/bin/tsc"), "--noEmit", "--strict", "--module", "node16",
    "--target", "es2020", "consumer.mts", "consumer.cts"], consumer);
  console.log("Packed SDK installed offline. ESM, CommonJS and both TypeScript consumers passed.");
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
