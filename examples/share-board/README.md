# Share one odds board between two panels

A ticker and a table ask for the same NBA moneylines while the first read is
still pending. Both can use the result. If the ticker edits its copy, the table
keeps the original price. Refresh after the read finishes and you get a new read.

[Try the no-key exercise in your browser](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/#share-board)
or run the fictional [demo](demo.mjs) from the repository root with Node.js 18+.
The demo works offline without an install or API key.

```sh
node examples/share-board/demo.mjs
node --test test/share-board.mjs
```

```text
Two panels, 1 board read
Ticker: hidden
Table: Comets +125
Refresh: Comets +130 (2 total reads)
```

## Use it in your app

Copy [share-board.mjs](share-board.mjs) beside your module. The helper works
in Node.js 18+ and browsers with ES modules and `structuredClone`. Create the
reader once and pass that same function to both panels.

```js
import { shareInFlight } from "./share-board.mjs";

// Replace this fictional read with your fixed request for one board.
const readBoard = shareInFlight(async () => ({
  events: [{ away_team: "Comets", home_team: "Owls" }]
}));

const [ticker, table] = await Promise.all([readBoard(), readBoard()]);
ticker.events.pop();
console.log(table.events.length); // 1
```

- **Keep each request fixed.** Make a separate reader for each sport, market,
  filter set and authorization context. Never share an instance across users
  or change its credentials while it runs. Each call takes zero arguments.
  Passing even `undefined` rejects the call.
- **Return parsed JSON.** The wrapped function should return a plain JSON
  value or a promise for one. Check HTTP errors and parse the response inside
  that function. Avoid returning a raw `Response`, stream or SDK client.
  Each caller receives a deep copy of the result.
- **Bound the wait.** Set a timeout inside your read. All callers wait for
  that read to finish. A thrown error or rejected promise reaches every
  waiting caller. The helper never retries or retains a settled result.
- **Count calls where they happen.** Sharing works only within a single
  instance in one process or page. Other workers, tabs and servers run
  independently. An underlying client may make multiple HTTP attempts
  per read. Measure those attempts separately.
