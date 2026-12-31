# ParlayAPI JavaScript/TypeScript client

TypeScript and JavaScript SDK for ParlayAPI: sports odds and player props (including PrizePicks, Underdog, DraftKings and FanDuel) from about 30 sportsbooks, exchanges and fantasy apps.

Free 1,000 credits a month, no card. Starter is $5 a month for 20,000 credits ([all plans](https://parlay-api.com/pricing)).

```sh
npm install https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.9.0/parlay-api-0.9.0.tgz
```

```js
import { ParlayAPI } from "parlay-api";

const client = new ParlayAPI({ sandbox: true, apiKey: "" }); // fictional data, ignore both environment keys
const games = await client.odds("nba");
const props = await client.props("nba");
console.log(games.length, "games,", props.length, "prop rows");
```

Keep the demo keyless. For a real project, [preview NBA moneylines without a key](#read-a-public-nba-moneyline-from-your-terminal) or [check player points coverage for zero credits](#check-nba-player-points-before-paying-for-a-page) with your key. Using an AI assistant instead? The [MCP server](https://github.com/JacobiusMakes/parlay-api-mcp#claude-code) connects to Claude Code with one command.

Use the reported charge to check usage. An empty player props page can still cost three credits.

Not included: live Pinnacle odds (a delayed pregame feed only), in-play bet365 or Caesars, Kalshi game prices for NBA, NFL, NHL or college games, and bet placement.

## About this client

An open-source client for private sports odds research with [ParlayAPI](https://parlay-api.com). It uses native `fetch`, includes TypeScript types, and builds ESM and CommonJS modules. The event-market search below works without an account. Metered routes use your API key and account credits. Available sports, bookmakers, markets and historical records vary by request.

## Read a public NBA moneyline from your terminal

From a terminal with Node.js 18 or later, run one public odds request. The command uses the versioned SDK release and needs no account or project setup.

```sh
npm exec --yes --package=https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.9.0/parlay-api-0.9.0.tgz -- parlay-preview nba
```

The first line reports how many events the sample returned. When a team price is present, the next lines identify the matchup, event ID, bookmaker, team, American price and available market timestamp. Add `--json` to inspect the complete response. An empty sample is a successful result with zero events. An unsupported sport or rate limit exits with an error. The command makes one API request and sends no configured account key.

After installing the SDK in a project, use the same public route from JavaScript or TypeScript:

```js
import { ParlayAPI } from "parlay-api";

const board = await new ParlayAPI().previewOdds("nba");
console.log(board.sport_key, board.events_returned);
```

To inspect the sample without installing Node, [open the public odds preview](https://parlay-api.com/try?utm_source=github&utm_medium=sdk_readme&utm_campaign=js_public_preview). For deterministic example data, use the [fictional sandbox](#first-request).

## Which NBA games have recent moneylines at both books?

A five-game preview can include games whose scheduled start has passed. In a sample captured on December 18, 2026 at 05:06:33 UTC, three starts had passed. Utah at Boston and Orlando at Brooklyn both had two-sided DraftKings and BetRivers prices in the preceding two minutes.

From the [repository](https://github.com/JacobiusMakes/parlay-api-js), save one public response and run the [offline slate check](https://github.com/JacobiusMakes/parlay-api-js/blob/main/examples/nba-slate.mjs) with Node.js 18+. The example lives in the repository, outside the installed package.

```sh
npm exec --yes --package=https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.9.0/parlay-api-0.9.0.tgz -- parlay-preview nba --json > board.json &&
  node examples/nba-slate.mjs < board.json
```

Already looking at prices? [Open DraftKings and BetRivers side by side](https://jacobiusmakes.github.io/parlayapi-collections/two-books/?league=nba&vs=betrivers&via=js_slate), click **Check the NBA sample**, then **Save this sample as board.json**. From the repository root, run `node examples/nba-slate.mjs < board.json` with that file. This reuses the exact response without a second API call.

Why might the browser show a payout that Node skips? The browser compares two market times up to two minutes apart. The Node example checks the age of each price against your clock. Two quotes posted five seconds apart can both be too old by the time you run the script.

Compare `returned` with `paired`. Each game lists both books’ prices by team and market timestamps, or a reason it was skipped. The example requires a reported future start and checks timestamps against your clock. To replay a saved file, pass its actual UTC receipt time as the only argument, such as `2026-12-18T05:06:33Z`. A recent timestamp alone cannot confirm a price change, game state or availability.

Need a particular game outside the five-game sample? [Start an NBA moneyline project](https://parlay-api.com/signup?next=%2Fplayground%3Fsport%3Dbasketball_nba%26markets%3Dh2h%23project&utm_source=github&utm_medium=sdk_example&utm_campaign=js_nba_slate&utm_content=upcoming_pair) and check [plan limits](https://parlay-api.com/pricing) before sending a metered request.

## Try the SDK in a browser

[Grade three basketball player props](https://jacobiusmakes.github.io/parlayapi-notebooks/last-two-shots/). A guard has 25 points and two free throws left. [Edit the JavaScript in LiveCodes](https://livecodes.io/?config=https%3A%2F%2Fjacobiusmakes.github.io%2Fparlayapi-notebooks%2Flast-two-shots%2Fplayground.json&editor=codejar&welcome=false) and change `made` from 1 to 2. Watch the Over 26.5 switch from a loss to a win. The exercise uses fictional prices and plain JavaScript.

[Grade the Cubs’ 8–7 Game 7 win](https://jacobiusmakes.github.io/parlayapi-notebooks/baseball-run-line/). Chicago won the moneyline. Give Chicago a run line of −1.5 and Cleveland covers instead. Change the score or edit the four fictional American prices to see which outputs move.

[Edit and run the JavaScript in LiveCodes](https://livecodes.io/?config=https%3A%2F%2Fjacobiusmakes.github.io%2Fparlayapi-notebooks%2Fbaseball-run-line%2Fplayground.json&editor=codejar&welcome=false). Change Chicago’s score to 9 to see the run-line winner change, or set both fictional prices to −110 to get an even 50.0% share.

To use the same released SDK math on a web page, paste this into an HTML file. It loads the ES module from the 0.5.0 release through a commit-pinned CDN URL. Both prices belong to the same fictional moneyline.

```html
<meta charset="utf-8">
<output id="chicago-share"></output>
<script type="module">
  import { devig } from "https://cdn.jsdelivr.net/gh/JacobiusMakes/parlayapi-notebooks@190bb4278efecc8677f812f06ca6486c4f08274f/docs/baseball-run-line/parlay-api-0.5.0.js";
  const [chicago] = devig(-150, +130);
  document.getElementById("chicago-share").textContent =
    "Chicago’s no-vig share: " + (100 * chicago).toFixed(1) + "%";
</script>
```

The page displays **58.0%** with no API key or sports-data request. The calculation normalizes the two implied probabilities to sum to one.

## Install in a Node.js project

Install the prebuilt SDK from its versioned GitHub release in a project using Node.js 18 or later.

```sh
npm install https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.9.0/parlay-api-0.9.0.tgz
node --input-type=module -e 'import { devig } from "parlay-api"; console.log(devig(-110, -110))'
```

The second command runs locally and prints `[ 0.5, 0.5 ]`. The package includes CommonJS (`require("parlay-api")`), ES modules and TypeScript declarations. To try a synthetic odds board, run the [first request](#first-request). Already have a key? [Check one NBA moneyline](#check-your-first-nba-moneyline-with-your-own-key).

### Web page or Deno, no bundler

The ES module is one file with no dependencies. In the folder where you installed the SDK, save
this as `page.html`, run `python3 -m http.server --bind 127.0.0.1` there and open
`http://localhost:8000/page.html`. It shows made-up sandbox data and needs no key.

```html
<meta charset="utf-8">
<output id="count"></output>
<script type="module">
  import { ParlayAPI } from "./node_modules/parlay-api/dist/esm/index.js";
  const games = await new ParlayAPI({ sandbox: true }).odds("nba");
  document.getElementById("count").textContent = games.length + " games";
</script>
```

Anyone can read a key that is in a web page, so keep a real key on your server.

Deno 2 runs the Node.js examples in that folder: `deno run --allow-net first-request.mjs`.
Add `--allow-env` when the key comes from an environment variable.

## Search Super Bowl prediction markets

A search for “Super Bowl” can turn up a halftime song as well as a football contract. Read the venue, contract ID and exact question before comparing prices. Similar titles can settle on different events.

[Download the Node.js search starter](https://github.com/JacobiusMakes/parlay-api-js/releases/download/event-market-search-v1/event-market-search.zip), extract it and run these commands inside its folder with Node.js 18 or later. The archive includes SDK 0.5.0.

```sh
npm ci --offline --ignore-scripts
node examples/prediction_markets.mjs
node examples/prediction_markets.mjs "World Series"
```

Each search makes one keyless request for up to three candidates across Kalshi and Polymarket. The output includes each venue’s response status and the price fields it supplied. A successful search can return zero candidates. A source warning leaves that venue’s coverage uncertain.

To request the separate NFL sport snapshot, [get a project key](https://parlay-api.com/signup?utm_source=github&utm_medium=sdk_example&utm_campaign=event_market_search), set `PARLAYAPI_KEY` in your private environment and run `node examples/prediction_markets.mjs --nfl-snapshot`. That route is documented at one credit per request.

## Measure the margin in one quote

Use the American prices for every outcome offered by one bookmaker on the same event, market and line at the same time. This fictional two-way quote yields a 4.76% overround. It measures the margin implied by the quoted prices. Realized revenue also depends on the bets placed.

```js
import { marketHold } from "parlay-api";
const overround = marketHold([-110, -110]);
console.log((100 * overround).toFixed(2) + "%"); // 4.76%
```

## Run a Next.js scorecard

The [private Next.js example](https://github.com/JacobiusMakes/parlay-api-js/tree/main/examples/next-scorecard) renders fictional NBA
games and an empty board before you connect a service. A server-side SDK request
can load one synthetic or account snapshot. Scores are matched to team names,
and an unavailable score stays empty.

## Build from source

To work on the client itself, clone the source and compile it locally.

```sh
git clone https://github.com/JacobiusMakes/parlay-api-js.git
cd parlay-api-js
npm install --ignore-scripts
npm run build
node examples/quickstart.mjs
```

The [quickstart](examples/quickstart.mjs) prints a fictional basketball matchup and up to three bookmakers with prices for both teams. An empty board and a game missing a complete pair have separate messages. Run it without an API key. From another local project, install the built checkout with `npm install /absolute/path/to/parlay-api-js`.

## Read two fictional NBA scanner responses

[Download the NBA scanner starter](https://github.com/JacobiusMakes/parlay-api-js/releases/download/nba-sandbox-scanners-v1/nba-sandbox-scanners.zip) for Node.js 18 or later. Extract it and run `npm ci --offline --ignore-scripts` inside the extracted directory. The ZIP includes the published 0.5.0 SDK. The same commands work in a built source checkout.

```sh
node examples/arb_finder.mjs
node examples/ev_scanner.mjs
```

Each script makes one public sandbox request and prints the number of fictional records and up to three matchups. The arbitrage and expected-value responses are both arrays. The examples work with an empty API key, including when a key is set in the environment.

To inspect real pregame prices after the rehearsal, [open the public NBA preview](https://parlay-api.com/try?utm_source=github&utm_medium=sdk_example&utm_campaign=js_sandbox_scanners). Compare the event, bookmaker, market and team before comparing prices.

## Plan a request schedule before polling

### Will one more market push a scoreboard over budget?

Checking NBA moneylines every minute for six hours a night over 30 nights takes
10,800 calls. Adding spreads to the same request can double the credits without
adding a call. With a 20,000-credit budget, the second schedule is 1,600 over.

| One US region | Calls | Estimated credits | Open in the calculator |
| --- | ---: | ---: | --- |
| Moneyline every minute | 10,800 | 10,800 | [Check one market](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/1/6/30/1/h2h) |
| Add spreads | 10,800 | 21,600 | [Check both markets](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/1/6/30/1/h2h-spreads) |
| Both every five minutes | 2,160 | 4,320 | [Try fewer checks](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/5/6/30/1/h2h-spreads) |

### Check a schedule in Node.js or CI

Save [odds-budget.mjs](https://github.com/JacobiusMakes/parlay-api-js/blob/main/examples/odds-budget.mjs)
in your project. It runs offline on Node.js 18+ without an install or key. Edit any
example above and use **Copy schedule link**. Pass your monthly credit budget
for this job and the quoted link. Never paste a key or an authenticated request.

```sh
node odds-budget.mjs 20000 'https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/5/6/30/1/h2h-spreads'
```

The example leaves **15,680 credits** in the job budget. Exit code `0` means the
estimate fits, `1` means it exceeds the limit, and `2` means the inputs need
correction. An over-budget run prints how many full days fit and a slower
schedule if one fits. It leaves your job unchanged. A slower poll can miss
short price moves.

The example models league odds with one request per league per refresh and
one credit per returned market in one region. It assumes all selected markets
are returned each time. Check [current billing rules](https://parlay-api.com/pricing)
and allow separately for other jobs, retries and extra pages. Player props
and single-event calls have different costs.

### Do the ticker and table request the same odds?

[Share one pending NBA board read](https://github.com/JacobiusMakes/parlay-api-js/tree/main/examples/share-board) across both panels.
Run the fictional example offline in Node.js 18+ or [try it in your browser](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/#share-board).
Each panel gets its own copy. A later refresh starts a new read.

### Plan other workloads

Use the free [API workload planner](https://parlay-api.com/tools/api-workload?utm_source=github&utm_medium=sdk_readme&utm_campaign=parlay-api-js)
to write down your active window, refresh interval, separately polled sports,
requests per refresh and active days. Include every required endpoint and page.
The planner needs no account or key and does not make API requests.

Leave credit cost unknown until you verify the unit cost for your exact request
shape in the current documentation. The estimate uses your assumptions; it does
not establish live coverage, entitlement or the freshness of returned records.

For several request shapes with different or unknown unit costs, use the
[offline request-budget kit](https://github.com/JacobiusMakes/parlayapi-notebooks/tree/main/labs/request-budget).
It includes a CSV template, exact JSON export and a self-contained notebook.
Unpriced work keeps the total credit estimate unknown.

## First request

Save this example as `first-request.mjs` in the project where you installed the SDK and run `node first-request.mjs`. It requests synthetic sandbox quotes without using an API key.

```js
import { ParlayAPI } from "parlay-api";

const client = new ParlayAPI({ sandbox: true, apiKey: "" });
const odds = await client.odds("basketball_nba", {
  regions: "us",
  markets: ["h2h"],
});
console.log(odds[0]?.bookmakers ?? []);
```

Use a short league name such as `nba`, `nfl`, `mlb`, `nhl` or `epl` anywhere the client takes a sport key. For example, `client.odds("nba")` requests `basketball_nba`. The exported `SPORT_ALIASES` table lists the mappings. The full `mma` key retains its all-competitions meaning.

### Check your first NBA moneyline with your own key

[Create an account](https://parlay-api.com/signup?utm_source=github&utm_medium=sdk_readme&utm_campaign=js_prebuilt_install) or use your existing key. Save it privately when it appears. With the [SDK installed](#install-in-a-nodejs-project), save the next block as `nba-check.mjs` in your project. Keep the key out of this file.

This script requests pregame NBA moneylines in one US region. Budget **one credit** for each run. The example sends the key in a header and leaves it out of the URL. It prints the first two-sided price pair it finds and the market’s reported update time when available.

```js
import { ParlayAPI, CreditLimitExceededError } from "parlay-api";
const key = process.env.PARLAY_API_KEY;
if (!key || /[^!-~]/.test(key)) {
  console.error("Set PARLAY_API_KEY or use the hidden prompt in the README. No request sent.");
  process.exit(1);
}
const billing = "https://parlay-api.com/dashboard/billing";
let balance;
const client = new ParlayAPI({
  apiKey: "", maxRetries: 0,
  async fetch(url, init) {
    if (new URL(url).origin !== "https://parlay-api.com") throw Error();
    const headers = new Headers(init.headers);
    headers.set("X-API-Key", key);
    const response = await fetch(url, { ...init, headers, redirect: "error" });
    balance = response.headers.get("x-requests-remaining");
    return response;
  }
});
try {
  const games = await client.odds("nba", { regions: "us", markets: ["h2h"], includeLive: false });
  if (!Array.isArray(games) || !games.every(g =>
    g?.sport_key === "basketball_nba" && Array.isArray(g.bookmakers)
  )) throw Error();
  let found = false;
  search: for (const game of games) {
    const teams = [game.away_team, game.home_team];
    if (!teams.every(t => typeof t === "string" && t.trim()) || teams[0] === teams[1]) continue;
    for (const book of game.bookmakers) {
      if (typeof book?.key !== "string" || !book.key.trim() || !Array.isArray(book.markets)) continue;
      const market = book.markets.find(m => m?.key === "h2h");
      const rows = market?.outcomes;
      if (!Array.isArray(rows) || rows.length !== 2) continue;
      const prices = teams.map(t => rows.find(r => r?.name === t)?.price);
      if (!prices.every(p => Number.isSafeInteger(p) && Math.abs(p) >= 100)) continue;
      console.log(book.key, teams[0], prices[0], "at", teams[1], prices[1]);
      console.log("Market update:", market.last_update || "unavailable");
      found = true;
      break search;
    }
  }
  if (!found) console.log(games.length ? "No complete two-team moneyline found." : "Zero games returned.");
  if (/^[0-9]+$/.test(balance) && Number.isSafeInteger(Number(balance))) {
    console.log("Credits left on this response:", balance);
    for (const seconds of [600, 60, 15]) {
      const perNight = 4 * 3600 / seconds;
      const nights = Math.min(30, Math.floor(Number(balance) / perNight));
      console.log(seconds + "s checks:", nights + "/30 four-hour nights at one credit per check");
    }
    if (Number(balance) < 720) console.log("Review usage before scheduling more checks:", billing);
  } else {
    console.log("Remaining credits unknown. Check usage:", billing);
  }
} catch (e) {
  const status = e?.status;
  if (e instanceof CreditLimitExceededError) {
    console.error("HTTP 403: wait for the credit reset or review plans:", billing);
  } else if (status === 401) {
    console.error("HTTP 401: check the selected PARLAY_API_KEY in your dashboard. No retry.");
  } else if (status === 402) {
    console.error("HTTP 402: review your account billing:", billing);
  } else if (status === 403) {
    console.error("HTTP 403: check access for this key and route.");
  } else if (status === 429) {
    console.error("HTTP 429: stop polling and check your rate limit.");
  } else {
    console.error(status ? "HTTP " + status : "Could not verify the NBA response.");
  }
  process.exitCode = 1;
}
```

If you used [the setup guide](https://parlay-api.com/getting-started), run `node nba-check.mjs` once in the same terminal. This example and the player points check both read only `PARLAY_API_KEY`. They ignore `PARLAYAPI_KEY`, even if the first variable is blank. If you only have the older variable, use the hidden prompt below. Replace both the script and the prompt if you saved an earlier copy.

The balance belongs to the key used for this request. If the number surprises you, confirm the account in your dashboard before changing plans. Never share the key or paste it into a support message.

<details>
<summary>Run with a hidden key prompt on macOS or Linux</summary>

Paste this whole block into an interactive Bash or Zsh terminal in that folder. Enter your key only at the `ParlayAPI key (hidden):` prompt. Leave it blank to cancel. The command sets the key for this Node process only.

```bash
(
  set +x
  if [[ ! -t 0 ]] || ! command -v node >/dev/null; then
    echo "Open a terminal with Node.js 18 or later." >&2
    exit 1
  fi
  if [[ ! -f nba-check.mjs ]]; then
    echo "Open the folder containing nba-check.mjs." >&2
    exit 1
  fi
  tty_mode=$(stty -g) || exit 1
  trap 'stty "$tty_mode"' EXIT
  trap 'exit 1' INT HUP TERM
  stty -echo || exit 1
  printf "ParlayAPI key (hidden): " >&2
  IFS= read -rs key || exit 1
  stty "$tty_mode" || exit 1
  trap - EXIT INT HUP TERM
  printf "\n" >&2
  if [[ -z "$key" || "$key" == *[[:space:]]* ]]; then
    echo "Stopped before sending a request." >&2
    exit 1
  fi
  unset PARLAYAPI_KEY || exit 1
  PARLAY_API_KEY="$key" node nba-check.mjs
)
```

</details>

A line such as `demo_book Comets 125 at Owls -140` means both teams had prices at the same book in that response. Those names and prices are fictional. Check the event and market timestamps before relying on a quote. A successful empty list is different from an error. On HTTP 429, stop and check your rate limit before another request.

#### How many nights will my balance cover?

The same response can tell you how much polling fits. With 960 credits left, you can cover **four full nights** at one check per minute or **one night** at 15 seconds. Slowing to ten minutes covers all 30 nights with 240 credits to spare. The script reads the remaining balance from the response header without a second API call.

Use this as a budget for one US NBA moneyline market at one credit per check, four hours per night. It ignores resets and assumes no other use. For an existing account, [check billing and usage](https://parlay-api.com/dashboard/billing) before changing plans. A rate limit calls for slower requests. A generic access refusal alone cannot tell you whether you need more credits.

**Starting a new private tracker?** These options cover 30 nights from a full allowance.

| Time between checks | Credits used | Monthly plan and allowance |
| --- | ---: | --- |
| 10 minutes | 720 | [Free · 1,000 credits](https://parlay-api.com/signup?utm_source=github&utm_medium=sdk_readme&utm_campaign=node_nba_balance&utm_content=ten_min_free) |
| 1 minute | 7,200 | [Starter · 20,000 credits](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=sdk_readme&utm_campaign=node_nba_balance&utm_content=minute_starter) |
| 15 seconds | 28,800 | [Pro · 100,000 credits](https://parlay-api.com/signup?tier=pro&billing_interval=month&utm_source=github&utm_medium=sdk_readme&utm_campaign=node_nba_balance&utm_content=quarter_minute_pro) |

The script runs once. [Adjust the one-minute schedule](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/1/4/30/1/h2h) to match your hours and active days. Leave room for retries and other requests. [Compare current plans](https://parlay-api.com/pricing). Polling more often does not guarantee new prices.

Keep keys out of browser bundles and public repositories. This client does not grant permission to redistribute the underlying data publicly. See [API documentation](https://parlay-api.com/docs) for current endpoint availability, pricing and access requirements.

## Check NBA player points before paying for a page

Does your book show any rows for player points? Check with your own key for **zero credits**. This Node.js 18+ example uses built-in fetch and makes one coverage request. It never requests prices.

Save the block as `nba-points.mjs`. Set `PARLAY_API_KEY` privately in your terminal using [the setup guide](https://parlay-api.com/getting-started) and run `node nba-points.mjs`. Only that variable is read.

```js
const key = process.env.PARLAY_API_KEY;
if (!key || /[^!-~]/.test(key)) {
  console.error("Set PARLAY_API_KEY first. No request sent.");
  process.exitCode = 1;
} else {
  const url = "https://parlay-api.com/v1/sports/basketball_nba/props/coverage?markets=player_points&limit=50";
  try {
    const response = await fetch(url, {
      headers: { "X-API-Key": key }, redirect: "error", signal: AbortSignal.timeout(12000)
    });
    if (response.status !== 200) {
      console.error("HTTP", response.status, "Coverage unknown. No retry.");
      process.exitCode = 1;
    } else {
      const data = await response.json();
      if (data?.sport_key !== "basketball_nba" || !Array.isArray(data.sources)) throw Error();
      const counts = new Map();
      let total = 0;
      for (const { bookmaker, api_visible_rows: count } of data.sources) {
        if (typeof bookmaker !== "string" || !/^[A-Za-z0-9_.:-]{1,150}$/.test(bookmaker) ||
            counts.has(bookmaker) || !Number.isSafeInteger(count) || count < 0) throw Error();
        counts.set(bookmaker, count);
        total += count;
      }
      if (total > 50) throw Error();
      for (const [book, count] of counts) console.log(book + ":", count);
      if (!total) console.log("No visible rows in this sample. Check the filters and game time.");
    }
  } catch {
    console.error("Coverage unknown. Check the response before trying again.");
    process.exitCode = 1;
  }
}
```

Counts can be cached for 120 seconds. The 50-row limit can hide a book, and a positive count doesn’t confirm your player, line or price. If you need a quote, [request one price page separately](https://parlay-api.com/player-props-api#quickstart) with the same filters. Budget three credits per successful page, even when empty.

**Can I cover one more game night?** At one price page every five minutes for three hours, each night takes 36 pages, or 108 credits. Assuming no other usage, extra pages or retries this month:

- Nine nights use **972 credits** and fit [Free · 1,000 credits](https://parlay-api.com/signup?utm_source=github&utm_medium=sdk_readme&utm_campaign=node_points_coverage&utm_content=nine_nights).
- Ten nights use **1,080 credits** and fit [Starter · $5/month for 20,000 credits](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=sdk_readme&utm_campaign=node_points_coverage&utm_content=ten_nights).

Already have a key? [Check usage and billing](https://parlay-api.com/dashboard/billing) before scheduling more reads.

## API and local calculations

The source includes methods for sports, events, odds, props, historical queries and other API endpoints. A method's presence does not establish that data is available for a particular request. Inspect returned records and bookmaker timestamps before comparing quotes. Calculated opportunities are not guarantees of profit or execution.

### Removing the margin from two prices

Suppose a book offers 1.50 and 2.80 on opposite sides of the same NBA moneyline including overtime. Dividing each reciprocal by the sum gives 65.12% and 34.88%. These are market estimates. Use both sides from one book at the same time.

```js
import { devig, devigDecimal } from "parlay-api";
const american = devig(-200, +180);
const decimal = devigDecimal(1.50, 2.80);
console.log(decimal.map(p => (100 * p).toFixed(2) + "%"));
```

Choose the format from the source. Decimal 101.00 and American +101 are both valid but mean very different things. In 0.9.0, `devig` throws for prices between −100 and +100. Earlier versions could silently return nearly 50/50 for this decimal example. Use `devigDecimal` directly to avoid rounding to whole American prices.

Both helpers accept `"multiplicative"` (default), `"additive"` or `"power"` as a third argument. A soccer market with a draw has three outcomes. Dropping the draw would change the question.

`toaCompat: true` selects compatible `/v4` routes for supported methods. Validate the endpoints, parameters and returned fields used by your application when migrating.

[Compare NBA responses from The Odds API and ParlayAPI](https://jacobiusmakes.github.io/parlayapi-collections/same-line/). Run the [offline Node checker](https://github.com/JacobiusMakes/parlayapi-collections/tree/main/docs/same-line) on two saved JSON arrays before changing a live integration. It flags mismatched spread and total points even when the prices agree. The example uses fictional teams and requires no keys.

Sandbox mode only changes methods with a sandbox route; other methods can still use live endpoints. Start with the included quickstart rather than assuming every method is keyless.

Without an `apiKey` option, Node reads `PARLAY_API_KEY`, then `PARLAYAPI_KEY`, and requests made with either can use credits. Pass `apiKey: ""` to send no key.

## Handling a rate-limited request

| Client option | Default | Effect |
| --- | --- | --- |
| `maxRetries` | `0` | Number of additional attempts after HTTP 429. A value of 2 permits at most 3 HTTP calls for one method invocation. |
| `timeout` | `30000` ms | Timeout for each fetch attempt, including reading the answer. Raise it if large answers arrive slowly: a request cut off here may already have used credits. Time spent waiting between attempts is additional. |

```js
import { ParlayAPI, RateLimitedError } from "parlay-api";

const client = new ParlayAPI({ maxRetries: 2, timeout: 5000 });
try {
  const sports = await client.sports();
  console.log(sports.length);
} catch (error) {
  if (!(error instanceof RateLimitedError)) throw error;
  console.error("Polling paused after a rate-limit response.");
}
```

The client honors a usable `Retry-After` value in whole seconds or as an HTTP date. If the server asks for more than 30 seconds, the call stops with the rate-limit error. With no usable header, the first two delays start at 500 ms and 1 second, with up to 249 ms of jitter. Each delay is capped at 30 seconds. A timeout, network failure, or any other HTTP error ends that call immediately. On metered routes, include every possible attempt in your request budget.

[Run three rate-limit cases locally](https://github.com/JacobiusMakes/parlay-api-js/tree/v0.5.0/examples/rate-limit-budget) and calculate an upper bound for one scheduled job. The example uses fictional responses.

## Errors and streaming

The client exposes typed errors and parses quota headers into `lastQuota`. Streaming access depends on the endpoint and account plan. `streamOdds` uses the runtime's global `WebSocket`; provide `options.webSocket` if your runtime lacks it. A dropped connection is opened again and starts with a fresh `initial_state`; replace your stored rows with it. Pass `reconnect: false` to end the loop on a drop.

### Follow one game from the first snapshot

For a single-game scorecard, pass the event ID from your odds response. Use Node 22+ on a server with [Business or higher odds streaming access](https://parlay-api.com/pricing) and keep your key in the server environment.

```js
import { ParlayAPI } from "parlay-api";

const eventId = process.env.NBA_EVENT_ID?.trim();
const apiKey = process.env.PARLAYAPI_KEY?.trim();
if (!eventId || !apiKey) throw new Error("Set NBA_EVENT_ID and PARLAYAPI_KEY first");

const client = new ParlayAPI({ apiKey });
for await (const frame of client.streamOdds("nba", { eventId })) {
  if (frame.type === "initial_state") {
    console.log("Snapshot rows for the selected game", frame.data.length);
    break; // Snapshot check only. Keep iterating for updates.
  }
}
```

Upgrading from 0.7.0? Reinstall using the command at the top. In 0.8.0 the server confirms the selection in `connected.filters.event_id` on every connection. Remove any wait for a separate `subscribed` frame. If the confirmation is missing or different, the iterator throws before returning prices. An empty or partial snapshot is possible even with a valid ID. Never log the connection URL, which contains your key.

### Handle credit and lookback errors

Since SDK 0.4.4, the service codes `OUT_OF_USAGE_CREDITS` and `CREDIT_LIMIT_REACHED` raise
`CreditLimitExceededError`. A plan lookback denial raises `TierGatedError`. Catch these
separately when deciding whether to pause scheduled reads or check the requested date.
[See six first-response examples](https://github.com/JacobiusMakes/parlay-api-python/tree/v0.3.5/examples/first-response).

Practice choosing a next check with the
[offline first-response rehearsal](https://github.com/JacobiusMakes/parlayapi-notebooks/tree/main/labs/response-triage).
Its twelve invented cases distinguish authentication, access, rate-limit and
transport outcomes, with explicit attempt and wait budgets. The Python command
runs without keys or API requests.

## Development

```sh
npm run build
npm run test:package
npm test
```

The build produces ESM, CommonJS and type declarations. The existing smoke test makes network requests to sandbox and public endpoints and checks an invalid-key response; it is not an offline test suite.

## License

MIT. The client source license does not license redistribution of API data.
