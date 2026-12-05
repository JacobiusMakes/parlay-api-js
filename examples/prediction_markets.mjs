// Node.js 18+. With no arguments this makes one keyless Super Bowl search.
import { ParlayAPI, ParlayAPIError } from "parlay-api";

const sources = ["kalshi", "polymarket"];

function describeSearch(result, query) {
  if (result?.query !== query || !Array.isArray(result.markets) ||
      result.count !== result.markets.length) {
    throw new Error("The response did not confirm the query and candidate count.");
  }
  const lines = [`Search: ${query} | Returned candidates: ${result.count}`];
  if (Number.isFinite(result.credits_charged)) {
    lines.push(`Credits reported for this request: ${result.credits_charged}`);
  }
  for (const source of sources) {
    const status = result.source_status?.[source];
    const completed = status?.ok === true && !status.errors?.length;
    lines.push(`${source}: ${completed ? "source check succeeded" : "source check incomplete or unavailable"}`);
  }
  for (const market of result.markets) {
    if (!sources.includes(market?.source) || !market.title || !market.market_id) {
      throw new Error("A candidate is missing its requested venue, title or contract ID.");
    }
    lines.push("", `${market.source} · ${market.title}`, `Contract: ${market.market_id}`);
    if (market.outcome) lines.push(`Outcome: ${market.outcome}`);
    const prices = market.prices;
    const hasFields = prices && typeof prices === "object" && Object.keys(prices).length > 0;
    lines.push(hasFields ? `Venue price fields: ${JSON.stringify(prices)}` : "No price fields supplied.");
    if (market.price_note) lines.push(market.price_note);
  }
  return lines.join("\n");
}

async function main(args) {
  if (args.length === 1 && args[0] === "--nfl-snapshot") {
    const apiKey = process.env.PARLAYAPI_KEY?.trim();
    if (!apiKey) throw new Error("Set PARLAYAPI_KEY privately before requesting the metered NFL snapshot.");
    const client = new ParlayAPI({ apiKey, maxRetries: 0 });
    const snapshot = await client.predictionMarkets("americanfootball_nfl", { sources });
    console.log(JSON.stringify(snapshot, null, 2));
    return;
  }
  if (args.length > 1 || args[0]?.startsWith("-")) {
    throw new Error('Use a single quoted search phrase, or --nfl-snapshot for the metered route.');
  }
  const query = (args[0] ?? "Super Bowl").trim();
  if (query.length < 2 || query.length > 120) throw new Error("Use a search phrase of 2 to 120 characters.");
  const client = new ParlayAPI({ apiKey: "", maxRetries: 0 });
  const result = await client.searchPredictionMarkets(query, { sources, limit: 3 });
  console.log(describeSearch(result, query));
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof ParlayAPIError) {
    console.error(error.status ? `Request stopped at HTTP ${error.status}.` : "Could not complete the request.");
  } else if (error instanceof SyntaxError) {
    console.error("The response could not be read as JSON.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
}
