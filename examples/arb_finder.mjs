// Run from the built SDK checkout: node examples/arb_finder.mjs
import { ParlayAPI } from "parlay-api";
import { sandboxRows, printMatchups } from "./sandbox-rows.mjs";

try {
  const client = new ParlayAPI({ sandbox: true, apiKey: "" });
  const response = await client.arbitrage("basketball_nba");
  const rows = sandboxRows(response, "arbs");
  console.log(`Fictional NBA arbitrage sample: ${rows.length} ${rows.length === 1 ? "row" : "rows"}`);
  printMatchups(rows);
} catch (error) {
  console.error("Could not read the NBA arbitrage sample.", error.message);
  process.exitCode = 1;
}
