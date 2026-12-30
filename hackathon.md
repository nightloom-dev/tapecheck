# Hackathon log

- **Project:** TapeCheck
- **Event:** Build Break
- **What it does:** While you listen to an interview, TapeCheck finds what the same person said about the same subject in earlier podcasts and shows both next to each other, with the date and a link to the original.
- **Live app:** https://shiny-lemur-83.convex.site
- **Repo:** https://github.com/nightloom-dev/tapecheck
- **Frontend:** Convex static hosting
- **Convex deployment:** https://shiny-lemur-83.convex.cloud
- **Components:** @convex-dev/workflow, @convex-dev/rate-limiter, @convex-dev/action-cache, @convex-dev/static-hosting
- **Partner stack:** convex, firecrawl, assemblyai
- **Convex features:** schema, indexes, queries, mutations, actions, internal functions, scheduled functions, crons, realtime queries, components
- **Auth:** none
- **AI models:** claude-opus-5-6, assemblyai-stt-3-7-realtime
- **Started:** 2026-12-27T21:19:24Z
- **Last updated:** 2026-12-30T14:26:44Z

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

## Partner evidence

- **Convex:** tables, realtime queries, the durable check, daily budget, erasing after 24 hours, hosting of the page (`convex/schema.ts`, `convex/checks/run.ts`, `convex/visitors/limits.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** finds the person, their earlier podcast excerpts and the link to the original episode (`convex/archive/firecrawl.ts`, `convex/archive/particle.ts`)
- **AssemblyAI:** live transcription with speaker labels, straight from the browser with a short-lived token (`convex/listening/token.ts`, `web/audio/transcribe.ts`)

## Log

### 2026-12-27 - ecbd9ee
Added recordings, lines, statements and checks with indexes per visitor and per expiry. A check is a durable workflow: find the person, search their earlier podcasts, let Claude point at line numbers, copy the words in code, look up the original.
Sound from a tab, a microphone or a file goes from the browser to AssemblyAI; finished lines are saved in Convex and marked by a scheduled action. Rate limits per visitor and for everyone, a daily credit budget, and a cron that erases everything after 24 hours.
Convex features: schema, indexes, queries, mutations, actions, scheduled functions, crons, components. Files: `convex/`, `core/`, `tests/server.test.ts`.

### 2026-12-27 - 306332a
Rebuilt the three screens around one answer at a time: the interview keeps a panel next to it, and the earlier words arrive there through a realtime query while the talk goes on.
Browser tests walk the whole path on local stand-ins for the three services, with accessibility checks on a computer and a phone.
Files: `web/screens/`, `web/parts/`, `core/timeline.ts`, `e2e/`.

### 2026-12-27 - e5a15fe
Put limits on what one visitor, one network, one recording and one day can spend, and made the server decide by the person's id whose words an excerpt holds.
A sentence and a recording now have their own date, the sample interview is replayed line by line by scheduled functions, and every dead end says what happened and what to do next.
Files: `convex/visitors/limits.ts`, `convex/archive/shapes.ts`, `convex/listening/lines.ts`, `core/network.ts`, `web/parts/`.

### 2026-12-28 - b93a65e
Live transcription sometimes gives words to the wrong voice, so Claude now says when a sentence does not fit its speaker and the visitor is asked before anything is searched. A namesake can be refused, and the check runs again without them.
Measured Claude on invented cases with traps (`npm run measure`, numbers in the README), and had the whole code reviewed: one network can no longer use up the day's readings, and stopping during a lost connection keeps the last words.
A real check of a real person took 8.6 seconds and showed that many podcast originals download instead of playing. They now play on the page from the moment of the quote.
A browser test that failed on GitHub led to a real fault: a click on a line at the moment Claude marks a sentence in it started a check whose answer was never shown. Repeated 16 times, the test failed 4 times before the fix and never after.
Files: `convex/listening/lines.ts`, `convex/reading/statements.ts`, `convex/checks/checks.ts`, `convex/visitors/limits.ts`, `web/audio/transcribe.ts`, `web/parts/mention.tsx`, `evals/`.

### 2026-12-28 - 6ffb88c
The first screen held the forms, the sample answer and the notes all at once. It now reads from top to bottom: the idea next to a finished answer, how it works in three steps on one sample sentence, good to know, and start a check, which the bar at the top always reaches.
The sample can be opened with one click, without typing anything.
Files: `web/screens/Home.tsx`, `web/parts/HowItWorks.tsx`, `web/parts/Progress.tsx`, `core/sample.ts`, `web/styles/`, `e2e/checking.spec.ts`.

### 2026-12-29 - 806dbdc
The podcast archive is paid per call and the budget is small, so the page now says how many real checks are left today and, when there are none, when there will be more. A cron asks Firecrawl once an hour what is left on the account, and a refused payment is told apart from a broken search.
A check costs less: the original episode is looked up only when somebody wants to hear it, and a voice in an interview is looked up once. One network gets two of the longest checks a day and gets back what they did not use.
Files: `core/credits.ts`, `convex/visitors/`, `convex/archive/firecrawl.ts`, `convex/checks/`, `convex/crons.ts`, `web/parts/ChecksLeft.tsx`, `web/parts/mention.tsx`.

### 2026-12-29 - c34fed8
The sample interview played once and then stood still for a day. It now plays from the start each time, and "Play again" does the same on the spot.
Its words never change, so Claude's marks and answers for it live in the action cache: a sentence is underlined as soon as it is said, and the sample goes on working when Claude does not. Answers from the real archive are never cached.
Files: `convex/listening/marking.ts`, `convex/listening/recordings.ts`, `convex/checks/steps.ts`, `convex/crons.ts`, `web/screens/Listen.tsx`.

### 2026-12-29 - 4dc30e7
New look and fewer steps. Every screen is now one recorder: the years on top, then and now as two printed fields with the same weight, and one bar of keys with a single yellow one, which is always the next thing to do.
One key checks the next marked sentence, dates and years pick an earlier mention, and on a phone the answer takes the place of the interview until you go back to the same line. The first page starts the sample with one click and shows nine years of answers to one question.
Files: `web/parts/Recorder.tsx`, `web/parts/Years.tsx`, `web/parts/Side.tsx`, `web/parts/Dates.tsx`, `web/parts/Panel.tsx`, `web/screens/`, `web/styles/`, `e2e/`.

### 2026-12-30 - 0029f9e
Sharing a tab took the visitor away to that tab, and the words appeared where nobody was looking. Chrome now stays on TapeCheck, and its list of things to share opens with the tabs.
A name saved for a voice goes to AssemblyAI as a hint while people are talking, and again after a lost connection. Names that were only heard are not sent, because a hint would keep a mistake.
Files: `web/audio/sound.ts`, `web/audio/transcribe.ts`, `web/audio/recorder.ts`, `web/screens/Listen.tsx`, `e2e/listening.spec.ts`, `tests/transcribe.test.ts`.

### 2026-12-30
A link to an answer showed "Nothing to show" in any other browser, so nobody could be sent to one. The address /sample now opens the invented interview with three finished answers, on the same screen as a real one, and "Play it live" leads from there to the sample that runs through every step.
The answers come with the page: a browser test fails when it asks any service for anything. It also walks through the page with the keyboard alone, on a computer and at 390 px.
This log and the README start with four steps for a reviewer.
Files: `web/screens/Sample.tsx`, `web/screens/Listen.tsx`, `web/parts/Panel.tsx`, `web/parts/Transcript.tsx`, `core/sample.ts`, `e2e/sample.spec.ts`.
