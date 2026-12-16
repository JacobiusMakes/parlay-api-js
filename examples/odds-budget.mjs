// Offline check for the public calculator's schedule-v1 format. Node.js 18+.
// This estimates one scheduled league odds job, not the balance on an account.
const base = "https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/";
const intervals = [1, 5, 15, 60];
const marketOrder = ["h2h", "spreads", "totals"];

function check(args) {
  const [limit, link] = args;
  if (args.length !== 2 || !/^(?:0|[1-9][0-9]*)$/.test(limit)
      || !Number.isSafeInteger(Number(limit)) || !link.startsWith(base)) return 2;

  const [league, step, window, active, count, markets] = link.slice(base.length).split("/");
  const interval = Number(step), hours = Number(window), days = Number(active), leagues = Number(count);
  const inRange = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;
  if (!["nba", "nfl", "nhl"].includes(league) || !intervals.includes(interval)
      || !inRange(hours, 24) || !inRange(days, 31) || !inRange(leagues, 50) || !markets) return 2;

  // Rebuild from the allowlist. Extra segments, duplicate markets, noncanonical
  // numbers, query strings and stray credentials are rejected without echoing them.
  const selected = marketOrder.filter(k => markets.split("-").includes(k));
  const schedule = minutes => base + [league, minutes, hours, days, leagues, selected.join("-")].join("/");
  if (!selected.length || link !== schedule(interval)) return 2;

  const amount = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
  const cap = Number(limit);
  const calls = leagues * hours * 60 * days / interval;
  const credits = calls * selected.length;
  const fits = credits <= cap;
  console.log(`${fits ? "WITHIN" : "OVER"}: ${amount(credits, "estimated credit")} / ${cap} budget`);
  console.log(`${amount(calls, "call")} x ${amount(selected.length, "market")} x 1 region. No retries or extra pages.`);
  console.log(`Compare plans: ${schedule(interval)}`);
  if (fits) {
    console.log(`${amount(cap - credits, "credit")} left in this job's budget.`);
    return 0;
  }

  const fullDays = Math.floor(cap / (credits / days));
  console.log(`${amount(credits - cap, "credit")} over. Budget covers ${fullDays} of ${amount(days, "full day")} at this pace.`);
  const slower = intervals.find(m => m > interval && credits * interval / m <= cap);
  if (slower) {
    console.log(`Every ${slower} min: ${amount(credits * interval / slower, "credit")}. Short moves can be missed.`);
    console.log(`Review slower schedule: ${schedule(slower)}`);
  } else {
    console.log("No slower preset fits. Reduce leagues, markets, hours or days.");
  }
  return 1;
}

const status = check(process.argv.slice(2));
if (status === 2) {
  console.error('Usage: node odds-budget.mjs <whole-credit-limit> "<copied schedule link>"');
  console.error("Use Copy schedule link in the odds cost calculator. Never supply an API key.");
}
process.exitCode = status;
