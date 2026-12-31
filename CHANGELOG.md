# Changelog

## 0.9.0 - 2026-12-31

- Use `devigDecimal(1.50, 2.80)` for two decimal prices. This avoids intermediate rounding.
- Migration change: `devig` expects American prices. It now rejects nonfinite values and magnitudes below 100. Confirm the format of any saved inputs before recomputing results.
- Fixed the power method for pairs whose fitted exponent lies outside the old 0.5 to 2 range. For example, -2000 and +100 used to produce probabilities totaling about 115.7%.

## 0.8.0 - 2026-12-31

One game from the first snapshot

In 0.7.0, passing `eventId` to `streamOdds` sent a subscription after connecting. The first snapshot could already contain the whole sport. This could happen again after a disconnect.

0.8.0 includes the selected event in the standard odds WebSocket connection request and checks the server's confirmation on every connection. A missing or different filter stops the iterator before it yields prices. Omitting the option or passing an empty string keeps the sport-wide feed.

**Migration for single-game users.** Use the `connected` frame's `filters.event_id` instead of waiting for a separate `subscribed` frame. A custom gateway must pass through `event_id` and the standard confirmation. The WebSocket URL still carries a private key. Keep it out of logs.

The first snapshot may be empty or partial. Use the service's fixture matching since individual source identifiers can differ. Access and credit rules are unchanged.

## 0.7.0 - 2026-12-25

Read this before upgrading from 0.6.0:

- The API key is sent in the `X-API-Key` header. 0.6.0 put it into the request address, where
  proxies and logs can keep it. A custom gateway that read `?apiKey=` must read the header. The
  WebSocket address still carries it.
- With a key set, a redirect is refused, so the key cannot reach another host. If your `baseUrl`
  redirects, set it to the final address.
- `PARLAY_API_KEY` is read before `PARLAYAPI_KEY`. If you have both set to different keys, the
  client now uses `PARLAY_API_KEY`. If only `PARLAY_API_KEY` is set, calls that went without a key
  before now send it and can use credits. Pass `apiKey: ""` to send none.
- `apiKey` is no longer listed when a client is printed, serialized or copied with `{...client}`.
  `client.apiKey` reads as before.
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
- Errors carry `code` and `hint` where the service sends them, and every bad answer is a
  `ParlayAPIError`, with its `status` when one arrived.
- `PropRow` lists the fields live rows carry, and the `futures` type says it returns an array.
- `closingOdds` takes `limit` and `offset`; `lastPage` says when an answer was cut.
- An undefined key no longer crashes, and no custom User-Agent is set in web pages.
- Requests work in web pages. Every call failed there with `Illegal invocation` unless you passed
  your own `fetch`.
- Deno: the client no longer stops with `NotCapable` when it runs without `--allow-env`.
- Plainer README and type comments.

## Earlier versions

See the [releases](https://github.com/JacobiusMakes/parlay-api-js/releases).
