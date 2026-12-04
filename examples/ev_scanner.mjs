// Run from the built SDK checkout: node examples/ev_scanner.mjs
import { ParlayAPI, devig, edge, kellyStake } from "parlay-api";
import { sandboxRows, printMatchups } from "./sandbox-rows.mjs";

try {
  const client = new ParlayAPI({ sandbox: true, apiKey: "" });
  const response = await client.ev("basketball_nba");
  const rows = sandboxRows(response);
  console.log(`Fictional NBA expected-value sample: ${rows.length} ${rows.length === 1 ? "row" : "rows"}`);
  printMatchups(rows);
} catch (error) {
  console.error("Could not read the NBA expected-value sample.", error.message);
  process.exitCode = 1;
}

// These separate examples use fixed numbers.
const [fairOver, fairUnder] = devig(-110, -110);
console.log(`\nfair probs for -110/-110: ${fairOver.toFixed(3)}/${fairUnder.toFixed(3)}`);
console.log(`edge of +105 vs 52% fair: ${(edge(105, 0.52) * 100).toFixed(2)} pts`);
console.log(`quarter-Kelly stake at 55% win, +100: ${(kellyStake(0.55, 100) * 100).toFixed(2)}% of bankroll`);
