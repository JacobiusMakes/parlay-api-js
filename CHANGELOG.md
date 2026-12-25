# Changelog

## 0.6.1 - 2026-12-25

Read this before upgrading from 0.6.0:

- The API key is sent in the `X-API-Key` header. 0.6.0 put it into the request address, where
  proxies and logs can keep it. The WebSocket address still carries it.
- `timeout` (30 seconds by default) now also covers reading the answer. A large, slow answer
  can now raise after its credits were used.
- `streamOdds` opens a dropped connection again (close 1001, 1005, 1006, 1011, 1012, 1013, or no
  close code, which is what Deno reports), after about 1 s, doubling to about 30 s. Each new
  connection sends a fresh `initial_state`. `reconnect: false` turns that off.
- `streamOdds` throws when the server refuses the stream (bad key, plan change, credits used up,
  payment overdue). The loop used to end without a word. The connection cap met on a reconnect is
  tried 5 more times first, about a minute, while the server may still count the dropped one.

Also:

- A 422 error names the refused parameter and why.
- `PARLAY_API_KEY` is read when `PARLAYAPI_KEY` is not set. If only that one is set, calls that
  went without a key before now send it and can use credits. Pass `apiKey: ""` to send none.
- `closingOdds` takes `limit` and `offset`; `lastPage` says when an answer was cut.
- An undefined key no longer crashes, and no custom User-Agent is set in web pages.
- Requests work in web pages. Every call failed there with `Illegal invocation` unless you passed
  your own `fetch`.
- Deno: the client no longer stops with `NotCapable` when it runs without `--allow-env`.
- Plainer README and type comments.

## Earlier versions

See the [releases](https://github.com/JacobiusMakes/parlay-api-js/releases).
