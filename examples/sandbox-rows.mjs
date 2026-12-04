export function sandboxRows(response, field = "opportunities") {
  let rows = response;
  if (!Array.isArray(response)) {
    if (!response || typeof response !== "object") throw new Error("Expected a sandbox row list.");
    if (response.sport_key != null && response.sport_key !== "basketball_nba") {
      throw new Error("The response identifies a different sport.");
    }
    rows = Object.hasOwn(response, field) ? response[field] : response.opportunities;
    if (!Array.isArray(rows)) throw new Error("Expected a sandbox row list.");
    if (response.count != null && response.count !== rows.length) {
      throw new Error("The reported count differs from the number of rows.");
    }
  }
  for (const row of rows) {
    if (row?.is_sandbox !== true || (row.sport_key != null && row.sport_key !== "basketball_nba") ||
        typeof row.home_team !== "string" || !row.home_team.trim() ||
        typeof row.away_team !== "string" || !row.away_team.trim() || row.away_team === row.home_team) {
      throw new Error("Expected a fictional NBA row with two named teams.");
    }
  }
  return rows;
}

export function printMatchups(rows) {
  for (const row of rows.slice(0, 3)) {
    console.log(`  ${row.away_team} at ${row.home_team}`);
  }
}
