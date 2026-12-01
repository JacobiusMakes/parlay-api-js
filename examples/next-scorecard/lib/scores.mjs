const sport = "basketball_nba";
const fakeGames = [
  {
    id: "practice-1", sport_key: sport, completed: true,
    away_team: "Harbor Owls", home_team: "Prairie Foxes",
    scores: [{ name: "Prairie Foxes", score: "94" }, { name: "Harbor Owls", score: "101" }],
  },
  {
    id: "practice-2", sport_key: sport, completed: false,
    away_team: "Valley Lynx", home_team: "Bay Herons", scores: null,
  },
];

function points(scores, team) {
  if (!Array.isArray(scores)) return null;
  const matches = scores.filter((row) => row?.name === team);
  if (matches.length !== 1) return null;
  const value = matches[0].score;
  return (typeof value === "number" || typeof value === "string") &&
    /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

export function parseGames(rows) {
  if (!Array.isArray(rows)) throw new Error("Unexpected score response");
  const ids = new Set();
  return rows.map((row) => {
    if (!row || row.sport_key !== sport || typeof row.id !== "string" || !row.id.trim() ||
        ids.has(row.id) || typeof row.completed !== "boolean" ||
        ![row.home_team, row.away_team].every((n) => typeof n === "string" && n.trim()) ||
        row.home_team === row.away_team) {
      throw new Error("The response contains an unidentified or ambiguous game.");
    }
    ids.add(row.id);
    const away = points(row.scores, row.away_team);
    const home = points(row.scores, row.home_team);
    const score = away === null || home === null ? null : [away, home];
    return { id: row.id, away: row.away_team, home: row.home_team, score, completed: row.completed };
  });
}

export function fictionalBoard(example) {
  return { mode: "fictional", games: parseGames(example === "empty" ? [] : fakeGames) };
}

// Cache the promise, including a failure, so concurrent renders share one attempt.
export function makeReader(mode, key, transport = fetch) {
  let snapshot;
  async function load() {
    if (!["sandbox", "account"].includes(mode)) return { problem: "Choose a valid scorecard mode." };
    if (mode === "account" && !key?.trim()) return { problem: "Set the server-side account key." };
    const sandbox = mode === "sandbox";
    const path = sandbox ? "/v1/sandbox/sports/basketball_nba/scores" : "/v4/sports/basketball_nba/scores";
    const { ParlayAPI } = await import("parlay-api");
    const client = new ParlayAPI({
      apiKey: "", sandbox, toaCompat: !sandbox, timeout: 10000,
      fetch: (input, init) => {
        const url = new URL(input);
        if (url.origin !== "https://parlay-api.com" || url.pathname !== path || url.searchParams.has("apiKey")) {
          throw new Error("Unexpected request scope");
        }
        const headers = new Headers(init.headers);
        if (!sandbox) headers.set("X-API-Key", key.trim());
        return transport(url, { ...init, headers, cache: "no-store", redirect: "error" });
      },
    });
    try {
      const games = parseGames(await client.scores(sport, { dateFormat: "iso" }));
      return { mode, games, fetchedAt: new Date().toISOString() };
    } catch (error) {
      if (error.status === 429) return { problem: "Rate limit reached. Wait before restarting." };
      if ([401, 403].includes(error.status)) return { problem: "Check the account key, access and allowance." };
      return { problem: "The score request or its response could not be verified." };
    }
  }
  return () => (snapshot ??= load());
}
