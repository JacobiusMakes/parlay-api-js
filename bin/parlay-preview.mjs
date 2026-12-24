#!/usr/bin/env node
import { ParlayAPI } from "parlay-api";

const usage = "Usage: parlay-preview [sport] [--json]\nExample: parlay-preview nba";
const args = process.argv.slice(2);
const json = args.includes("--json");
const sports = args.filter(arg => arg !== "--json");

function firstTeamPrice(events) {
  for (const event of events) {
    const { id, home_team: home, away_team: away } = event;
    if (![id, home, away].every(v => typeof v === "string" && v.trim()) || home === away) continue;
    for (const book of event.bookmakers) {
      if (typeof book?.key !== "string" || !book.key.trim() || !Array.isArray(book.markets)) continue;
      for (const market of book.markets) {
        if (market?.key !== "h2h" || !Array.isArray(market.outcomes)) continue;
        const outcome = market.outcomes.find(o => (o?.name === home || o?.name === away) &&
          Number.isFinite(o.price) && Math.abs(o.price) >= 100);
        if (outcome) return { event, book, market, outcome };
      }
    }
  }
}

if (args.length === 1 && args[0] === "--help") {
  console.log(usage);
} else if (sports.length > 1 || args.length !== sports.length + Number(json) ||
           sports.some(arg => arg.startsWith("-"))) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const preview = await new ParlayAPI({ apiKey: "", maxRetries: 0 }).previewOdds(sports[0] ?? "nba");
    if (json) {
      console.log(JSON.stringify(preview, null, 2));
    } else {
      console.log(`${preview.sport_key} · ${preview.events_returned} ${preview.events_returned === 1 ? "event" : "events"} returned`);
      const quote = firstTeamPrice(preview.events);
      if (quote) {
        const { event, book, market, outcome } = quote;
        console.log(`${event.away_team} @ ${event.home_team} (${event.id})`);
        console.log(`${book.key} · ${market.key} · ${outcome.name} ${outcome.price > 0 ? "+" : ""}${outcome.price}`);
        console.log("Market timestamp:", typeof market.last_update === "string" && market.last_update.trim() ?
          market.last_update : "unreported");
      } else if (preview.events_returned > 0) {
        console.log("No identified team moneyline price in this sample.");
      } else {
        console.log(typeof preview.empty_note === "string" && preview.empty_note.trim() ? preview.empty_note :
          "No games in this sample. The league may be between games or out of season; try another sport.");
      }
    }
  } catch (error) {
    const status = error?.status ? ` (HTTP ${error.status})` : "";
    console.error(`Public preview stopped${status}: ${error.message}`);
    process.exitCode = 1;
  }
}
