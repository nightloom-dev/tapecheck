# TapeCheck

Someone says something in an interview. What did they say about it before?

![An interview on the left, and on the right what the same person said about it in 2021](docs/images/interview.png)

TapeCheck listens to a browser tab, a microphone or an audio file, writes down who says what, and marks sentences that can
be compared with the past. Press Check next to one, and it finds the same person on the same subject in earlier podcasts.
You get both statements side by side, each with its date, and a link to the episode at that moment.

There is no verdict and no score. People learn, and facts change between two dates. You decide what the difference means.

The people and the shows in the picture are invented. "Try the sample" on the first screen replays the same interview.

## How a check works

1. **Find the person.** The name becomes one person in the podcast archive. If several people share it, TapeCheck asks which one.
2. **Search earlier podcasts.** First everything that person said on the subject, then the show where they speak most.
3. **Read what they said.** Claude gets numbered lines and answers with line numbers. The words on the screen are copied by
   code from those lines, and a line spoken by someone else is dropped. A model cannot invent a quote here. Claude also
   chooses which mention opens first. That is a choice, not a finding, so all the others are one click away.

A check is a durable workflow: it survives a restart, and a repeated step does not pay for the same search twice.

## What we measured

`npm run measure` gives Claude [18 invented cases](evals/cases.ts), each with four excerpts. Some hold what the person really
said about the subject. The others are traps: the person quotes somebody, jokes, plays with an idea or talks about something
else, or the words belong to the host or to a namesake. Every case ran twice on 28 December 2026.

| | 12 clear cases | 6 hard cases | the clear cases among 30 other excerpts |
| --- | --- | --- | --- |
| Own earlier words found | 40 of 40 | 16 of 16 | 40 of 40 |
| Traps kept away | 56 of 56 | 32 of 32 | 56 of 56 |
| The mention that differs opens first | 20 of 20 | 10 of 10 | 20 of 20 |

In six short invented interviews, all 12 positions were marked and 40 of 42 other lines were left alone.

This is a small test, and we wrote it ourselves. The lines are clean English, while a real transcript has misheard names,
broken sentences and wrong speaker labels. It shows that the obvious mistakes do not happen. It is not an accuracy figure for
real podcasts, and that is one more reason why every quote has a link to its source.

## Built with

- **[Convex](https://www.convex.dev/)**: the database, live updates on every screen, the workflow behind a check, rate limits,
  the daily credit budget, and the clean-up every 15 minutes. It also serves the site.
- **[AssemblyAI](https://www.assemblyai.com/)**: streaming transcription with speaker labels. Sound goes from the browser straight
  to AssemblyAI with a short-lived token, and TapeCheck never stores it.
- **[Firecrawl](https://www.firecrawl.dev/)**: search across podcast transcripts, by person and by subject. The archive
  behind it is Particle, reached through Firecrawl.
- **[Claude](https://platform.claude.com/)**: marks the sentences worth checking and points at the earlier ones.

## What it does not promise

Transcripts are made by machines and may contain errors, so every quote links to its source. Not every podcast is in the
archive: finding nothing does not mean that nothing was said.

Results are answers to one person's question, not a new archive. That is why everything is erased after 24 hours, only the
browser that made a check can open it, and there is no button to share it. To have something removed sooner, open an issue.

## Run it

You need Node 24 and keys for AssemblyAI, Firecrawl and Anthropic.

```sh
npm install
npx convex dev        # starts a local server, no account needed
npx convex env set ASSEMBLYAI_API_KEY <key>
npx convex env set FIRECRAWL_API_KEY <key>
npx convex env set ANTHROPIC_API_KEY <key>
npm run dev           # http://localhost:5199
```

The sample needs only the Anthropic key. A real check costs 20 to 45 Firecrawl credits, and `DAILY_CREDIT_LIMIT` (120 by
default) stops the day's spending.

`npm run verify` checks folder boundaries, types, tests and the build. `npm run e2e` runs the browser tests against local
stand-ins for the three services, so it costs nothing. `npm run measure` asks the real Claude and needs `ANTHROPIC_API_KEY` in
the environment. How the code is laid out:
[docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md). What the product promises: [docs/SPEC.md](docs/SPEC.md).

Built for Build Break by Convex. The log of the work is in [hackathon.md](hackathon.md).

## Licence

MIT
