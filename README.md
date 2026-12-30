# TapeCheck

Someone says something in an interview. What did they say about it before?

**Try it: https://shiny-lemur-83.convex.site**

## Review it in two minutes

1. **Open [/sample](https://shiny-lemur-83.convex.site/sample).** What a founder says about ads today, next to what she said in
   2021. Pick another date, or press "Check the next". It needs no account, and nothing is asked of any service: the
   interview is invented and its answers come with the page.
2. **Press "Play it live"** above the interview (on a phone, go back to the interview first). The same talk arrives line by
   line. Press Check on a yellow sentence and watch the three steps of a durable Convex workflow. The podcast search is
   replaced by the invented shows, and Claude's marks and answers are kept from the first time it read them.
3. **Press "Microphone"** under [Start a check](https://shiny-lemur-83.convex.site/#start) and say a few sentences. AssemblyAI
   writes them down while you speak, with a label for each voice.
4. **Check a real person.** In the form next to it, type a full name and a sentence. Firecrawl searches real podcasts, and the
   answer comes with dates and links. These checks share a small budget: the page says how many are left today, and when
   there are none, when there will be more. Steps 1 to 3 do not use it.

## What it does

![An interview on the left, and on the right what the same person said about it in 2021](docs/images/interview.png)

TapeCheck listens to a browser tab, a microphone or an audio file, writes down who says what, and marks sentences that can
be compared with the past. Press Check next to one, and it finds the same person on the same subject in earlier podcasts.
You get both statements side by side, each with its date, and a link to the episode at that moment.

There is no verdict and no score. People learn, and facts change between two dates. You decide what the difference means.

The people and the shows in the picture are invented. "Play the sample" on the first screen replays the same interview.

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
else, or the words belong to the host or to a namesake. Every case ran four times on 28 December 2026.

| | 12 clear cases | 6 hard cases | the clear cases among 30 other excerpts |
| --- | --- | --- | --- |
| Own earlier words found | 80 of 80 | 32 of 32 | 80 of 80 |
| Traps kept away | 112 of 112 | 64 of 64 | 112 of 112 |
| The mention that differs opens first | 40 of 40 | 20 of 20 | 40 of 40 |

In nine short invented interviews, all 52 positions were marked and 128 of 132 other lines were left alone. In 16 of the
marked lines the words were given to the wrong voice on purpose, and all 16 were noticed.

The answers change a little from run to run: a shorter run on the same day missed one of the hard mentions. This is also a
small test, and we wrote it ourselves. The lines are clean English, while a real transcript has misheard names, broken
sentences and wrong speaker labels. It shows that the obvious mistakes are rare. It is not an accuracy figure for real
podcasts, and that is one more reason why every quote has a link to its source.

## Built with

- **[Convex](https://www.convex.dev/)**: the database, live updates on every screen, the workflow behind a check, rate limits,
  the daily credit budget, and the clean-up every 15 minutes. It also serves the site.
- **[AssemblyAI](https://www.assemblyai.com/)**: streaming transcription with speaker labels. Sound goes from the browser straight
  to AssemblyAI with a short-lived token, and TapeCheck never stores it. Names you save for the voices go there as hints.
- **[Firecrawl](https://www.firecrawl.dev/)**: search across podcast transcripts, by person and by subject. The archive
  behind it is Particle, reached through Firecrawl.
- **[Claude](https://platform.claude.com/)**: marks the sentences worth checking and points at the earlier ones.

## What it does not promise

Live transcription sometimes gives a sentence to the wrong voice. When the talk around it suggests that, TapeCheck asks who
said it before it searches, and you can correct the speaker of any sentence yourself. People also share names: every answer
says who it is about, and "Not this person" looks for somebody else with that name.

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

The sample needs only the Anthropic key, and asks Claude about each sentence once. A real check costs 20 to 40 Firecrawl
credits, and finding the original episode 5 more when somebody wants to hear it. `DAILY_CREDIT_LIMIT` (120 by default) stops
the day's spending, and one network gets two of the longest checks a day.

`npm run verify` checks folder boundaries, types, tests and the build. `npm run e2e` runs the browser tests against local
stand-ins for the three services, so it costs nothing. `npm run measure` asks the real Claude and needs `ANTHROPIC_API_KEY` in
the environment. How the code is laid out:
[docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md). What the product promises: [docs/SPEC.md](docs/SPEC.md).

Built for Build Break by Convex. The log of the work is in [hackathon.md](hackathon.md).

## Licence

MIT
