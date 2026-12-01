import assert from "node:assert/strict";
import test from "node:test";
import { fictionalBoard, makeReader, parseGames } from "../lib/scores.mjs";

const game = {
  id: "practice", sport_key: "basketball_nba", completed: true,
  home_team: "Owls", away_team: "Foxes",
  scores: [{ name: "Owls", score: "101" }, { name: "Foxes", score: "0" }],
};
const dummyKey = "fictional-scorecard-test-key";
test("named scores preserve zero and away/home ordering", () => {
  assert.deepEqual(parseGames([game])[0].score, [0, 101]);
});
test("missing, negative and duplicate points stay unknown", () => {
  for (const scores of [null, [], [game.scores[0]], [...game.scores, game.scores[0]],
    [game.scores[0], { name: "Foxes", score: "-4" }]]) {
    assert.equal(parseGames([{ ...game, scores }])[0].score, null);
  }
});
test("demo exposes completed, awaiting and empty states without a request", () => {
  assert.equal(fictionalBoard().games[0].completed, true);
  assert.equal(fictionalBoard().games[1].score, null);
  assert.deepEqual(fictionalBoard("empty").games, []);
});
test("unidentified games, duplicate fixture IDs and contradictory sports are rejected", () => {
  for (const rows of [null, [game, game], [{ ...game, home_team: "" }], [{ ...game, sport_key: "soccer_epl" }]]) {
    assert.throws(() => parseGames(rows));
  }
});
for (const mode of ["account", "sandbox"]) {
  test(mode + " mode shares one bounded SDK request across concurrent renders", async () => {
    const calls = [];
    const read = makeReader(mode, dummyKey, async (url, init) => {
      calls.push({ url, init });
      return Response.json([game]);
    });
    const result = await Promise.all([read(), read(), read()]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url.origin, "https://parlay-api.com");
    assert.equal(calls[0].url.pathname, mode === "account" ? "/v4/sports/basketball_nba/scores" : "/v1/sandbox/sports/basketball_nba/scores");
    assert.deepEqual([...calls[0].url.searchParams], [["dateFormat", "iso"]]);
    assert.equal(calls[0].init.headers.get("X-API-Key"), mode === "account" ? dummyKey : null);
    assert.equal(calls[0].init.redirect, "error");
    assert.equal(calls[0].init.cache, "no-store");
    assert.deepEqual(result[0].games[0].score, [0, 101]);
    assert.deepEqual(result[0], result[2]);
    assert.ok(!JSON.stringify(result).includes(dummyKey));
  });
}
for (const status of [401, 403, 429, 503]) {
  test("HTTP " + status + " stays stopped after one attempt", async () => {
    let count = 0;
    const read = makeReader("account", dummyKey, () => {
      count++;
      return Response.json({ detail: "upstream-private-test" }, { status });
    });
    const first = await read();
    assert.ok(first.problem);
    assert.ok(!first.problem.includes("upstream-private-test"));
    assert.deepEqual(await read(), first);
    assert.equal(count, 1);
  });
}
test("missing configuration and malformed boards show a bounded error", async () => {
  const noFetch = () => assert.fail("unexpected request");
  assert.ok((await makeReader("account", "", noFetch)()).problem);
  assert.ok((await makeReader("unknown", "", noFetch)()).problem);
  assert.ok((await makeReader("sandbox", "", () => Response.json({}))()).problem);
});
