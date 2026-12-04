// Run after npm run build: node examples/quickstart.mjs
import { ParlayAPI } from "parlay-api";

// This example always uses the keyless, fictional sandbox.
const client = new ParlayAPI({ sandbox: true, apiKey: "" });

function named(value) {
  return typeof value === "string" && value.trim() !== "";
}

async function run() {
  const sports = await client.sports();
  if (!Array.isArray(sports) || sports.some((sport) => !named(sport?.key))) {
    throw new Error("Expected a sandbox sports list with sport keys.");
  }
  console.log(`Sandbox sport keys: ${sports.length}`, sports.slice(0, 5).map((s) => s.key));

  const events = await client.odds("basketball_nba", { regions: "us", markets: ["h2h"] });
  if (!Array.isArray(events)) throw new Error("Expected a sandbox event array.");
  if (events.length === 0) {
    console.log("The sandbox returned zero events for this request.");
    return;
  }

  const first = events[0];
  if (!named(first?.away_team) || !named(first.home_team) || first.home_team === first.away_team ||
      (first.sport_key != null && first.sport_key !== "basketball_nba") || !Array.isArray(first.bookmakers)) {
    throw new Error("Expected a basketball event with two named teams and a bookmaker list.");
  }
  console.log(`Fictional matchup: ${first.away_team} @ ${first.home_team}`);
  let displayed = 0;
  for (const book of first.bookmakers) {
    if (!named(book?.key) || !Array.isArray(book.markets)) continue;
    for (const market of book.markets) {
      if (market?.key !== "h2h" || !Array.isArray(market.outcomes) || market.outcomes.length !== 2) continue;
      const prices = [first.away_team, first.home_team].map(
        (team) => market.outcomes.find((outcome) => outcome?.name === team)?.price
      );
      if (!prices.every((price) => Number.isFinite(price) && Math.abs(price) >= 100)) continue;
      const [away, home] = prices.map((price) => price > 0 ? `+${price}` : String(price));
      console.log(` ${book.key}: ${first.away_team} ${away} / ${first.home_team} ${home}`);
      displayed++;
      break;
    }
    if (displayed === 3) break;
  }
  if (!displayed) console.log("No complete two-team moneyline was present for this event.");
}

try {
  await run();
} catch (error) {
  if (error.status) {
    console.error(`Sandbox request stopped (HTTP ${error.status}).`);
  } else {
    console.error("Sandbox quickstart stopped:", error.message);
  }
  process.exitCode = 1;
}
