// Run in the temporary consumer that installed the release tarball.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ParlayAPI } from "parlay-api";

const require = createRequire(import.meta.url);
const sport = "basketball_nba";
const event = {
  id: "fictional-final", sport_key: sport, home_team: "Owls", away_team: "Comets",
  commence_time: "2026-01-12T21:00:00Z",
  bookmakers: [{key:"north", title:"North", markets:[{key:"h2h",
    outcomes:[{name:"Other", price:140}, {name:"Owls", price:-115}]}]}],
};
const full = {demo:true, sport_key:sport, events_returned:1, events:[event]};
const empty = {...full, events_returned:0, events:[]};
for (const Client of [ParlayAPI, require("parlay-api").ParlayAPI]) {
  const calls = [];
  let body = full;
  const client = new Client({
    apiKey:"dummy-account-key", sandbox:true, toaCompat:true, baseUrl:"https://example.invalid",
    fetch: async (url, init) => {
      calls.push({url,init});
      return new Response(JSON.stringify(body), {headers:{"x-requests-remaining":"7"}});
    }
  });
  assert.deepEqual(await client.previewOdds(" NBA "),full);
  assert.equal(calls[0].url,"https://example.invalid/v1/try/basketball_nba/odds");
  assert.equal(calls[0].init.credentials,"omit");
  assert.equal(calls[0].init.method,"GET");
  assert(!JSON.stringify(calls[0]).includes("dummy-account-key"));
  assert.equal(client.lastQuota.requestsRemaining,7);
  body=empty;
  assert.deepEqual(await client.previewOdds(sport),empty);
  for (const invalid of [null, [], {...full, demo:false}, {...full, events_returned:0},
    {...empty, sport_key:"icehockey_nhl"}, {...full, events:[null]},
    {...full, events:[{...event,sport_key:"icehockey_nhl"}]}, {...full, events:[{...event,bookmakers:null}]}]) {
    body=invalid;
    await assert.rejects(()=>client.previewOdds("nba"), /Unexpected public odds preview/);
  }
  const before=calls.length;
  for (const invalid of ["", "two sports", null]) {
    await assert.rejects(()=>client.previewOdds(invalid),/sport key/);
  }
  assert.equal(calls.length,before);
  body=[];
  await client.odds("nba");
  const normal = new URL(calls.at(-1).url);
  assert.equal(normal.searchParams.has("apiKey"),false);
  assert(!normal.href.includes("dummy-account-key"));
  assert.equal(new Headers(calls.at(-1).init.headers).get("x-api-key"),"dummy-account-key");
  assert.equal(calls.at(-1).init.credentials,undefined);
  const sent=calls.length;
  client.apiKey="dummy-account-key\nsecond-line";
  await assert.rejects(()=>client.odds("nba"),
    error=>error.name==="InvalidAPIKeyError" && !error.message.includes("dummy-account-key"));
  assert.equal(calls.length,sent);
  client.apiKey=" dummy-account-key\n";
  await client.odds("nba");
  assert.equal(new Headers(calls.at(-1).init.headers).get("x-api-key"),"dummy-account-key");
  assert(client.websocketUrl("nba").endsWith("?apiKey=dummy-account-key"));
  assert(new Headers(calls.at(-1).init.headers).has("user-agent"));
  globalThis.document={};
  try { await client.odds("nba"); } finally { delete globalThis.document; }
  assert(!new Headers(calls.at(-1).init.headers).has("user-agent"));
  client.apiKey=undefined;
  await client.odds("nba");
  assert(!new Headers(calls.at(-1).init.headers).has("x-api-key"));
  assert(!client.websocketUrl("nba").includes("?"));
}
const mock = join(process.cwd(),"preview-fixture.cjs");
writeFileSync(mock, `
const assert=require("node:assert/strict");
let count=0;
globalThis.fetch=async (url,init)=>{
  count++;
  assert.equal(url,"https://parlay-api.com/v1/try/basketball_nba/odds");
  assert.equal(init.credentials,"omit");
  assert(!JSON.stringify(init).includes("dummy-account-key"));
  return new Response(process.env.TEST_BODY,{status:Number(process.env.TEST_STATUS)});
};
process.once("exit",()=>assert.equal(count,Number(process.env.TEST_CALLS)));
`);
function cli(args, body, status=200, calls=1) {
  const command = join(process.cwd(),"node_modules/parlay-api/bin/parlay-preview.mjs");
  const r = spawnSync(process.execPath,["-r",mock,command,...args], {encoding:"utf8",
    env:{...process.env,PARLAYAPI_KEY:"dummy-account-key",TEST_BODY:JSON.stringify(body),TEST_STATUS:String(status),TEST_CALLS:String(calls)}});
  assert.doesNotMatch(r.stderr,/AssertionError/);
  return r;
}
const sample=cli([],full);
assert.equal(sample.status,0,sample.stderr);
assert.match(sample.stdout,/Comets @ Owls \(fictional-final\)/);
assert.match(sample.stdout,/north · h2h · Owls -115/);
assert.match(sample.stdout,/Market timestamp: unreported/);
assert.deepEqual(JSON.parse(cli(["nba","--json"],full).stdout),full);
assert.match(cli(["nba"],empty).stdout,/0 events returned\nNo games in this sample/);
assert.match(cli(["nba"],{...empty,empty_note:"Fictional season note."}).stdout,/Fictional season note\./);
const incomplete=cli([], {...full,events:[{...event,bookmakers:[]}]});
assert.equal(incomplete.status,0);assert.match(incomplete.stdout,/No identified team moneyline price/);
for(const status of [400,429,503]){
  const r=cli([], {error:"fixture_refusal"},status);
  assert.equal(r.status,1);assert.equal(r.stdout,"");assert.match(r.stderr,new RegExp("HTTP "+status));
}
assert.equal(cli(["--help"],{},200,0).status,0);
assert.equal(cli(["--bad"],{},200,0).status,2);
assert.equal(cli(["nba","nfl"],{},200,0).status,2);
console.log("Installed ESM, CommonJS and CLI preview cases passed.");
