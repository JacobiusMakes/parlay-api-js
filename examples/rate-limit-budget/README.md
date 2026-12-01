# Budget retries before you schedule a poll

A job that polls four times a minute can make twelve HTTP calls in that minute if every poll permits two retries. With overlapping jobs, even that estimate can be too low. Decide how many calls one scheduled run may make and what the next run should do if the current one is still waiting.

The small Node example below uses three invented server responses. It runs locally and needs no credentials. A successful response, exhausted retry budget and plan denial each reach a different outcome.

```mermaid
flowchart LR
    A[One scheduled poll] --> B[First HTTP call]
    B -->|200| C[Use this response]
    B -->|403| D[Stop and check account access]
    B -->|429 with 1 second delay| E[Wait one second]
    E --> F[Second HTTP call]
    F -->|200| C
    F -->|429 with 1 second delay| G[Wait one second]
    G --> H[Third HTTP call]
    H -->|429| I[Stop this poll]
```

## Run the three cases

In a Node.js 18 or newer project, install the [ParlayAPI JavaScript client](https://github.com/JacobiusMakes/parlay-api-js/releases/tag/v0.5.0) and download [replay.mjs](https://raw.githubusercontent.com/JacobiusMakes/parlay-api-js/v0.5.0/examples/rate-limit-budget/replay.mjs). The program injects a local fetch function. Its one-second waits are real.

```sh
npm install https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.5.0/parlay-api-0.5.0.tgz
node replay.mjs
```

| Fixture | HTTP calls | What the job receives |
| --- | ---: | --- |
| 429, then 200 | 2 | One fictional result after the wait |
| Three successive 429s | 3 | A rate-limit error after two waits |
| 403 | 1 | A plan-denial error immediately |

Set `maxRetries: 0` when your scheduler already handles retries. If both layers retry twice, one scheduled job can make nine calls before it stops. A timeout or dropped connection leaves the server outcome uncertain. The client returns the error to the caller. On an explicit 429, it can honor a valid `Retry-After` of up to 30 seconds. If the server requests a longer pause, the caller gets the rate-limit error and can reschedule.

## Size a polling window

Write down the planned number of polls, calls per poll and maximum additional attempts. Twenty polls with one request each and two additional attempts allow up to 60 calls. This is a ceiling on HTTP calls. A monthly credit estimate also needs the cost of the route, any market multipliers and which attempts were charged. Inspect the actual response headers and usage before expanding the job.

ParlayAPI maintains the example client. The same budgeting exercise works with another HTTP client. To compare which price observations different polling intervals would capture, [run the timing example](https://jacobiusmakes.github.io/parlayapi-notebooks/polling-or-streaming/).
