// Fictional NBA moneylines, entirely offline. Run with Node.js 18+.
import { shareInFlight } from "./share-board.mjs";

let reads = 0;
const readBoard = shareInFlight(async () => {
  const price = [125, 130][reads++];
  return { events: [{ away_team: "Comets", home_team: "Owls", moneyline: { Comets: price } }] };
});

// Both panels start before either has a result.
const [ticker, table] = await Promise.all([readBoard(), readBoard()]);
console.log(`Two panels, ${reads} board read`);
ticker.events[0].moneyline.Comets = "hidden";
console.log(`Ticker: ${ticker.events[0].moneyline.Comets}`);
console.log(`Table: Comets +${table.events[0].moneyline.Comets}`);

// A later refresh starts a new read.
const next = await readBoard();
console.log(`Refresh: Comets +${next.events[0].moneyline.Comets} (${reads} total reads)`);
