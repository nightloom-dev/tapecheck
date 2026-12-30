# TapeCheck: what it is

You listen to a podcast. The guest says something you can check. TapeCheck finds what the same person said about the
same thing in earlier podcasts and puts the two statements side by side: then and now, each with its date, show,
episode, host and a link to the original.

There is no verdict. The product never says that someone lied or changed their mind, and never scores a person.
The listener reads both statements and decides.

## Who it is for

People who listen to long interviews, journalists, and hosts preparing for a guest.

## What a person can do

1. **Listen.** Share a browser tab, use the microphone, or open an audio file. The list of things to share opens with the
   tabs, and Chrome and Edge stay on TapeCheck after the choice. Lines appear as people speak, with a label for each
   speaker. Audio goes from the browser straight to AssemblyAI and is never stored by TapeCheck. An older
   recording gets its own date, and "earlier" is counted from that day.
   When a sentence seems to belong to another voice, the visitor is asked who said it before anything is searched. The answer
   moves only that sentence, because one turn can hold the words of two people.
2. **Name the speakers.** TapeCheck suggests a name when it hears one. The person confirms or types it. From then on the
   transcription listens for that name. A suggestion is never passed on: it may be misheard itself.
3. **Pick a sentence.** Sentences that can be checked are marked in yellow. Any other line can be checked too. One big key
   checks the next marked sentence, or the newest one while people are still talking.
4. **Look for earlier words.** The check runs in visible stages: finding the person, searching earlier podcasts, reading.
   When several people share the name, it stops and asks which one. If the answer is about a namesake, "Not this person"
   asks again without them. A voice in an interview is looked up once: its next check starts from the same person.
5. **Read then and now.** Both statements, the lines around the earlier one and the other earlier mentions by date. The one
   that opens first leads to the original episode, which is looked up when the visitor wants to hear it. The others lead to
   their page in the podcast archive. An original that is an audio file plays on the page, from the publisher's address and
   from the moment of the quote.
6. **Type instead of listening.** A name, a sentence and the day it was said.
7. **Try the sample.** An invented interview with invented people is replayed line by line, runs through the same steps and
   says so. It plays from the start every time it is opened from the first screen, and on "Play again". The address
   /sample shows the same interview with three answers ready, for anyone who gets the link.
8. **See what is left.** Real checks run on a small shared budget. The page says how many are left today, and when there are
   none, when there will be more.

## Acceptance

| Id | It works when |
| --- | --- |
| AC-1 | A name and a sentence lead to an earlier statement by that person with date, show, episode and a link, or to a plain "nothing found". |
| AC-2 | Every earlier quote on screen is copied by code from the archive's lines and was spoken by the named person. The model only points at line numbers. |
| AC-3 | Listening to a tab, a microphone or a file shows labelled lines while the person speaks, and marks checkable sentences. |
| AC-4 | A check survives a server restart, and a retried step does not pay the archive twice. |
| AC-5 | One visitor cannot read another visitor's recordings or checks. |
| AC-6 | Archive text and transcripts are erased 24 hours after they were made, and a check goes together with its interview. |
| AC-7 | The day's archive spending cannot pass its limit or what the account has, also when many checks start at once. |
| AC-8 | The sample works from start to finish without archive credits, and also when Claude does not answer, once its sentences have been read. |
| AC-9 | Everything works at 390 px wide, with a keyboard, and passes axe. |
| AC-10 | No screen calls a transcript exact, and no screen judges the speaker. |
| AC-11 | What one visitor, one network, one recording and one day can spend on Claude, on transcription and on the archive has a limit. |
| AC-12 | A lost connection loses no words that were already on the screen, also when the visitor stops at that moment. |
| AC-13 | /sample opens with a finished answer in a browser that was never here, and asks no service for anything. |

## Rules that come from the archive's terms

- Archive results are shown only to the visitor who asked, in answer to that request. Another request searches again.
- Each quote stands next to its show, episode, host and a working link to its source.
- Only a few lines around a quote are shown. TapeCheck does not replace listening to the episode.
- Nothing suggests that a show or a guest supports TapeCheck.
- Transcripts are called machine transcripts that may contain errors.

## Out of scope for now

Accounts, sharing a result by link, videos of the clips, checking numbers against official filings, languages other than
English.
