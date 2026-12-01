# Build a private NBA scorecard in Next.js

Start with one fictional final and one game awaiting a score. The example pairs scores by team name and keeps missing scores empty. All data access runs in a React Server Component. The browser receives the rendered scoreboard.

## Try the score-matching exercise in a browser

[Open the fictional score workshop in StackBlitz](https://stackblitz.com/github/JacobiusMakes/parlay-api-js/tree/a669a3b588b782fd6c41b937e131d791bef79052/examples/next-scorecard?file=lib%2Fscores.mjs). Compare the home and away scores, then switch to **Empty board**. In the editor, reverse the two named score entries in the first fixture. Restart the workshop and refresh the preview. The points stay with the same teams.

The browser workshop runs the same fixture parser as the Next.js app using Node.js alone. Open the source and preview together to see what other people can access in a shared project. Keep real API keys on your private machine.

## Run the Next.js app locally

Use Node.js 22 or later. From this directory, run the following commands and open the loopback URL printed by Next.js.

```sh
npm ci
npm run dev
```

The project includes the [released JavaScript SDK archive](https://github.com/JacobiusMakes/parlay-api-js/releases/download/v0.4.3/parlay-api-0.4.3.tgz) so the local app can install the SDK directly from the checkout. Its SHA-256 digest is `96ad7de320838d433f2c660addddcb54534998afa7c4bb2694653a2190ec4172`.

Switch between **Sample games** and **Empty board**. The sample includes a final score of 101–94. The second game has no score yet. Refreshing either page in fictional mode makes zero API calls.

## Read an API snapshot

Stop the development server and run `npm run build`. The default build uses local assets and needs no account. To exercise the released SDK with the provider's synthetic response, start the built app in sandbox mode.

```sh
PARLAY_SCORECARD_MODE=sandbox npm start
```

For a private evaluation on your own machine, first confirm that your account covers the score route and that your use is permitted. Set `PARLAYAPI_KEY` using your local secret manager or shell environment. Start the built app with the following command. [Account setup](https://parlay-api.com/signup?utm_source=github&utm_medium=nextjs_example&utm_campaign=next_scorecard) · [Plans and limits](https://parlay-api.com/pricing)

```sh
PARLAY_SCORECARD_MODE=account npm start
```

The first visit issues one account request for `GET /v4/sports/basketball_nba/scores?dateFormat=iso`. It requests the default date scope. The server sends the key in the `X-API-Key` header. Repeated visits to the same running server instance share its snapshot, including an empty response or an error. A restart, new instance or development reload can make another request. The displayed request time records when the response arrived.

The example binds to loopback. Keep account mode on your private machine. Use fictional mode in shared previews. A browser-hosted IDE runs its server inside your browser and is unsuitable for a private account key. The app includes no login or access control for a public deployment. The SDK's MIT license covers the code. API data use is governed by your agreement. [API terms](https://parlay-api.com/legal/terms)
