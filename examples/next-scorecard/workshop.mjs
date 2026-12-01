import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fictionalBoard } from "./lib/scores.mjs";

const css = readFileSync(new URL("./app/scorecard.css", import.meta.url), "utf8");
const escapeText = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function gameCard(game) {
  const teams = [game.away, game.home].map((team, index) =>
    `<div class="team"><span>${escapeText(team)}</span><strong>${game.score?.[index] ?? "—"}</strong></div>`);
  return `<li><span class="state">${game.completed ? "Final" : game.score ? "Score reported" : "Awaiting a score"}</span>
    ${teams.join("")}${game.completed && !game.score ? "<p>Final score unavailable</p>" : ""}</li>`;
}

function render(empty) {
  const { games } = fictionalBoard(empty ? "empty" : undefined);
  const board = games.length ? `<ul class="games">${games.map(gameCard).join("")}</ul>` :
    '<p class="empty">No games in this response.</p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Score matching workshop · ParlayAPI</title><style>${css}</style></head>
    <body><main><header><h1>Score matching workshop</h1><p>Fictional basketball games</p></header>
    <nav aria-label="Example board"><a href="/"${empty ? "" : ' aria-current="page"'}>Sample games</a>
    <a href="/?example=empty"${empty ? ' aria-current="page"' : ""}>Empty board</a></nav>${board}
    <p>In <code>lib/scores.mjs</code>, reverse the two score entries for the first game.
    Restart the workshop and refresh. Each team keeps its points because the parser matches names.</p>
    <a href="https://github.com/JacobiusMakes/parlay-api-js/tree/main/examples/next-scorecard#read-an-api-snapshot">Run the private Next.js app locally</a>
    </main></body></html>`;
}

const server = createServer((request, response) => {
  const [path, query] = request.url.split("?", 2);
  if (path !== "/" || request.method !== "GET") {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(render(new URLSearchParams(query).get("example") === "empty"));
});

server.listen(3000, "127.0.0.1", () => console.log("Fictional score workshop at http://127.0.0.1:3000"));
