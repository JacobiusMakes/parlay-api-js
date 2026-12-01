import { getBoard } from "../lib/server-board.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page({ searchParams }) {
  const { example } = await searchParams;
  const board = await getBoard(example);
  const labels = { fictional: "Fictional practice games", sandbox: "API sandbox · synthetic games", account: "Private account snapshot" };
  return <main>
    <header>
      <h1>NBA scorecard</h1>
      <p>{board.problem || labels[board.mode]}</p>
    </header>
    {board.fetchedAt && <p className="read-time">Request completed <time dateTime={board.fetchedAt}>{board.fetchedAt}</time></p>}
    {board.mode === "fictional" && <nav aria-label="Example board">
      <a href="/" aria-current={example !== "empty" ? "page" : undefined}>Sample games</a>
      <a href="/?example=empty" aria-current={example === "empty" ? "page" : undefined}>Empty board</a>
    </nav>}
    {board.games?.length === 0 && <p className="empty">No games in this response.</p>}
    {board.games?.length > 0 && <ul className="games">{board.games.map((game) =>
      <li key={game.id}>
        <span className="state">{game.completed ? "Final" : game.score ? "Score reported" : "Awaiting a score"}</span>
        {[game.away, game.home].map((name, side) => <div className="team" key={name}>
          <span>{name}</span><strong aria-label={name + " points"}>{game.score ? game.score[side] : "—"}</strong>
        </div>)}
        {!game.score && game.completed && <span className="state">Final score unavailable</span>}
      </li>)}</ul>}
  </main>;
}
