# TapeCheck

Hear someone say something in an interview, and see what the same person said about it earlier.

TapeCheck listens to a browser tab, a microphone or an audio file, writes down who says what, and marks sentences that can
be compared with the past. Choose one, and it finds the same person on the same subject in earlier podcasts and puts both
statements side by side, with dates and links to the original episodes. It does not say who is right. You decide.

Work in progress for [Build Break](https://www.convex.dev/) by Convex.

## Run it

You need Node 24 and keys for [AssemblyAI](https://www.assemblyai.com/), [Firecrawl](https://www.firecrawl.dev/) and
[Anthropic](https://platform.claude.com/).

```sh
npm install
npx convex dev        # starts a local server, no account needed
npx convex env set ASSEMBLYAI_API_KEY <key>
npx convex env set FIRECRAWL_API_KEY <key>
npx convex env set ANTHROPIC_API_KEY <key>
npm run dev           # http://localhost:5199
```

`npm run verify` checks folder boundaries, types, tests and the build. How the code is laid out:
[docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md).

## Licence

MIT
