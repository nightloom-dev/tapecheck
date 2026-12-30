# Map

Read this first. A file that is not on the map does not belong in the repository yet.

```
core/            Rules without network or storage. Imports nothing from the other folders.
  quotes.ts        Copies a quote out of archive lines, checks who spoke it, cuts a line at its marked sentences.
  shows.ts         Picks the show to search when the person search returns too little.
  credits.ts       What a check can cost and how many checks some credits pay for.
  dates.ts         "14 Mar 2021", "5 years 9 months earlier", timecodes, how long things are kept.
  timeline.ts      Where a date stands between the first mention and today, and the years above it.
  turns.ts         Reads AssemblyAI's messages and keeps one clock over several connections.
  network.ts       A name for a visitor's network that changes every day, for limits per network.
  links.ts         Which links may be shown, and how to open an episode at a moment.
  sample.ts        The invented interview and the invented archive.

convex/          The server. Every folder is one responsibility.
  schema.ts        Tables.
  crons.ts         Erases what is older than a day, and asks once an hour what is left on the archive account.
  visitors/        Who is asking, how often they may ask, and the day's credit budget.
  listening/       Recordings and their lines, and the short-lived AssemblyAI token.
  reading/         Claude: finds checkable sentences, chooses the earlier words.
  archive/         Podcast search through Firecrawl.
  checks/          A check from start to result, as a durable workflow.

web/             The React app.
  router.ts        Moves between the four addresses: /, /sample, /listen/:id, /check/:id.
  visitor.ts       The key kept in this browser.
  audio/           Tab, microphone or file into pieces of sound, and the AssemblyAI socket.
  screens/         Home, listening, result. Sample is the listening screen with the answers of core/sample.ts.
  parts/           Pieces of the screens. Recorder is the one object on all of them: Years on top, two Sides (then and
                   now) and a bar of keys. Comparison fills it with an answer and puts Dates under it, Progress is a check
                   without an answer yet. Transcript and Panel are the two halves of the interview, voices is who
                   speaks. HowItWorks, OneQuestion, Start and Limits are blocks of the first page.
  styles/          tokens.css holds every colour, size and duration. base.css is type and controls, recorder.css the
                   recorder, screens.css the interview and a typed check, home.css the first page. art/ is the pictures.

tests/           Vitest: core rules and server functions.
evals/           Invented cases for the real Claude: what it finds, and which traps it avoids. Run by hand, never in CI.
e2e/             Playwright against a local Convex server and local stand-ins for the three services.
```

## Who calls whom

```
web ──> convex/listening ──> reading ──> Claude
 │            └─ token ──> AssemblyAI <── browser audio (direct, never through our server)
 └────> convex/checks ──> archive ──> Firecrawl
              └────────> reading ──> Claude
```

`core` is used by everyone and uses no one. `archive` and `reading` know only their service and nothing about our tables.
`listening` and `checks` use them and do not import each other. `scripts/verify` fails when an import breaks these rules.

## A check

`checks/checks` reserves credits and starts the workflow in one transaction.

1. `finding`: the name becomes one person in the archive. Several matches: the workflow waits for the visitor's choice.
2. `searching`: earlier podcasts, first by person, then in the show where they speak most.
3. `reading`: Claude receives numbered lines and answers with numbers. `core/quotes` copies the words.
4. `done`, `nothing` or `failed`: unused credits go back to the day and to the visitor's network.

The original episode is looked up after that, once, when the visitor wants to hear it. Without it the quote still links to its
page in the archive.

## Decisions

- **The archive's text never enters the workflow journal.** Steps write excerpts to our own table, which is erased after a
  day, and hand each other counts. The journal is cleaned with the check.
- **Paid calls carry a request id made from the check and the step.** Firecrawl replays a finished request with the same
  id, so a retry costs nothing.
- **A visitor is a random 256-bit key kept in the browser.** There are no accounts. Every public function takes the key and
  reads only that visitor's rows.
- **Claude reads the sample once for everybody.** Its words never change, so its marks and answers are kept in the action
  cache. Nothing real is ever kept there: an answer from the archive belongs to the visitor who asked. A new prompt does not
  reach the sample until the cache is emptied: `npx convex run --component actionCache lib:removeAll '{}'`.
- **Sound does not pass through us.** The server mints a token that opens one transcription session for a limited time.
- **The model points, code quotes.** A quote that the named person did not speak is dropped, whatever the model says.
