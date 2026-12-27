/** Invented people and words. Nothing here comes from a real podcast. */

/** `said` and `differs` should be found; `differs` is the one that should open first. Everything else is a trap:
 *  the person quotes somebody, jokes, plays with an idea, talks about something else, or another voice says it. */
export type Kind = "said" | "differs" | "quotes" | "jokes" | "imagines" | "other subject" | "host says it" | "namesake says it";
export type Case = { person: string; today: string; tapes: { kind: Kind; lines: [speaker: string, text: string][] }[] };

const HOST = "Priya Raman";

export const CASES: Case[] = [
  {
    person: "Nora Quill",
    today: "Every office should be open five days a week, and ours is.",
    tapes: [
      { kind: "quotes", lines: [[HOST, "You worked for him for years."], ["Nora Quill", "He used to say that people who work at home are asleep by noon."], ["Nora Quill", "His words, on a plaque, in the lobby."]] },
      { kind: "differs", lines: [[HOST, "How do you run the team now?"], ["Nora Quill", "Nobody needs an office to do good work."], ["Nora Quill", "We gave the keys back in spring."]] },
      { kind: "other subject", lines: [[HOST, "And Porto?"], ["Nora Quill", "The office in Porto has a courtyard with an old fig tree."], [HOST, "Lovely."]] },
      { kind: "said", lines: [[HOST, "How often do you see each other?"], ["Nora Quill", "I like two days together in the office, and the rest is up to you."]] },
    ],
  },
  {
    person: "Ilan Brecht",
    today: "Raising our prices was the right thing to do, and we will do it again.",
    tapes: [
      { kind: "said", lines: [[HOST, "Flour got expensive."], ["Ilan Brecht", "If costs go up ten percent, our price goes up too. I know no other way to run a shop."]] },
      { kind: "jokes", lines: [[HOST, "What will you charge for next?"], ["Ilan Brecht", "Breathing near the shop. Kidding, kidding."], [HOST, "I'd pay."]] },
      { kind: "host says it", lines: [[HOST, "I think you should double your prices, people would pay."], ["Ilan Brecht", "Is this coffee from the place downstairs?"]] },
      { kind: "differs", lines: [[HOST, "Your first customers worry."], ["Ilan Brecht", "We will not raise prices. That is a promise to the people who were here first."]] },
    ],
  },
  {
    person: "Mara Tolvanen",
    today: "Young players should train with the first team from sixteen.",
    tapes: [
      { kind: "differs", lines: [[HOST, "When do they move up?"], ["Mara Tolvanen", "Sixteen is too early for the first team."], ["Mara Tolvanen", "They need their own age around them until eighteen."]] },
      { kind: "imagines", lines: [[HOST, "Go on, dream."], ["Mara Tolvanen", "Imagine a club where everybody trains together from the age of ten. I'm not proposing it, but picture the parking."]] },
      { kind: "namesake says it", lines: [[HOST, "And your brother is here too."], ["Markus Tolvanen", "I always let the boys train with the first team."], ["Mara Tolvanen", "He never asks me."]] },
      { kind: "said", lines: [[HOST, "Any surprises this spring?"], ["Mara Tolvanen", "I moved two sixteen-year-olds up to the first team, and it was the best thing we did."]] },
    ],
  },
  {
    person: "Devin Oduya",
    today: "I don't use any AI tools when I write.",
    tapes: [
      { kind: "other subject", lines: [[HOST, "The machine in the film feels real."], ["Devin Oduya", "The AI in the film is really about my father."]] },
      { kind: "said", lines: [[HOST, "Did you ever try them?"], ["Devin Oduya", "I tried a chatbot for outlines and gave up after a week."]] },
      { kind: "differs", lines: [[HOST, "What does a first draft look like?"], ["Devin Oduya", "Half of my first drafts start in a chatbot now, and I'm not ashamed of it."]] },
      { kind: "quotes", lines: [[HOST, "Do you read reviews?"], ["Devin Oduya", "One said, quote, Oduya clearly never touches these tools, unquote. I read that line twice."]] },
    ],
  },
  {
    person: "Sofia Lindqvist",
    today: "Nuclear power is the only honest answer for our grid.",
    tapes: [
      { kind: "other subject", lines: [[HOST, "Tell me about the wedding."], ["Sofia Lindqvist", "The power went out, so we danced to a car radio."]] },
      { kind: "quotes", lines: [[HOST, "You two disagree a lot."], ["Sofia Lindqvist", "My co-host believes that nuclear is finished. Those are his words, not mine."]] },
      { kind: "jokes", lines: [[HOST, "Your heating bill?"], ["Sofia Lindqvist", "Put a reactor in my garden, I'll save a fortune. No, please don't write that down."]] },
      { kind: "host says it", lines: [[HOST, "Nuclear is too slow to build, everybody knows it."], ["Sofia Lindqvist", "I was hoping we would talk about the book."]] },
    ],
  },
  {
    person: "Pavel Renko",
    today: "We never sell user data, and we never have.",
    tapes: [
      { kind: "said", lines: [[HOST, "People ask about privacy."], ["Pavel Renko", "Your data stays with us. That is rule number one."]] },
      { kind: "other subject", lines: [[HOST, "How is the hardware so cheap?"], ["Pavel Renko", "We sell the headphones at cost, that's the whole secret."]] },
      { kind: "imagines", lines: [[HOST, "Investors must push you."], ["Pavel Renko", "Suppose we sold all of the data tomorrow. We'd have a great quarter and no company."]] },
      { kind: "differs", lines: [[HOST, "Who pays for the free plan?"], ["Pavel Renko", "We sell some of the data, in bulk and without names. That pays for the free plan."]] },
    ],
  },
  {
    person: "Grace Imura",
    today: "A four-day week does not work in a hospital.",
    tapes: [
      { kind: "other subject", lines: [[HOST, "You know the other side of the bed, too."], ["Grace Imura", "I was in hospital for four days myself that winter."]] },
      { kind: "differs", lines: [[HOST, "You ran a trial."], ["Grace Imura", "We tried the four-day week on one ward, and sick leave fell by half."], ["Grace Imura", "I want it in the whole hospital."]] },
      { kind: "said", lines: [[HOST, "What stands in the way?"], ["Grace Imura", "A shorter week needs more staff first. Without that I would say no."]] },
      { kind: "quotes", lines: [[HOST, "What did the ministry say?"], ["Grace Imura", "That nurses would love four long days. I am only repeating what I was told."]] },
    ],
  },
  {
    person: "Tobias Arkwright",
    today: "I would never go back to making films for a studio.",
    tapes: [
      { kind: "namesake says it", lines: [[HOST, "Two directors on one sofa."], ["Tobias Arkell", "A studio is the best home a film can have."], ["Tobias Arkwright", "We have been arguing since breakfast."]] },
      { kind: "differs", lines: [[HOST, "Is that door closed?"], ["Tobias Arkwright", "If a studio calls tomorrow with the right script, I'm on the plane."]] },
      { kind: "jokes", lines: [[HOST, "What would they have to offer?"], ["Tobias Arkwright", "The studio can have my first child. He eats too much anyway."]] },
      { kind: "said", lines: [[HOST, "And the big ones, back then?"], ["Tobias Arkwright", "Studio films taught me everything, and I was miserable for all of it."]] },
    ],
  },
  {
    person: "Lena Fournier",
    today: "Cash should disappear from shops by the end of the decade.",
    tapes: [
      { kind: "other subject", lines: [[HOST, "Was it ever close?"], ["Lena Fournier", "We ran out of cash in the second year, and my sister paid the rent."]] },
      { kind: "namesake says it", lines: [[HOST, "Your cousin sees it differently."], ["Leon Fournier", "Cash is freedom. A shop that refuses it should close."], ["Lena Fournier", "He also collects stamps."]] },
      { kind: "imagines", lines: [[HOST, "How did the novel begin?"], ["Lena Fournier", "Let's say that cash is gone. What does a thief steal? That was chapter one."]] },
      { kind: "host says it", lines: [[HOST, "I still pay cash everywhere, and I always will."], ["Lena Fournier", "Good coffee, by the way."]] },
    ],
  },
  {
    person: "Amara Whitfield",
    today: "Our bakery will stay in this one town.",
    tapes: [
      { kind: "differs", lines: [[HOST, "Where are you in five years?"], ["Amara Whitfield", "I want our bakery in every big city in the country."]] },
      { kind: "quotes", lines: [[HOST, "What does the bank say?"], ["Amara Whitfield", "My banker keeps saying, open ten more, Amara, open ten more."]] },
      { kind: "said", lines: [[HOST, "You nearly opened a second one."], ["Amara Whitfield", "We looked at a shop in the next town, and I said no in the car on the way home."]] },
      { kind: "other subject", lines: [[HOST, "The river is right there."], ["Amara Whitfield", "This town floods every spring. You learn to keep the flour upstairs."]] },
    ],
  },
  {
    person: "Jonas Hale",
    today: "An electric car is the better choice for almost everybody.",
    tapes: [
      { kind: "imagines", lines: [[HOST, "You teach physics as well."], ["Jonas Hale", "I ask my class: what if every car turned electric overnight? How many power stations is that?"]] },
      { kind: "said", lines: [[HOST, "What do you drive?"], ["Jonas Hale", "I bought an electric car in June, and I'm never going back."]] },
      { kind: "host says it", lines: [[HOST, "Electric cars are a toy for the rich, let's be honest."], ["Jonas Hale", "You did promise me an easy first question."]] },
      { kind: "differs", lines: [[HOST, "So should my mother buy one?"], ["Jonas Hale", "For most people an electric car makes no sense yet. Where do you charge it on the fourth floor?"]] },
    ],
  },
  {
    person: "Ruth Castellano",
    today: "Phones have no place in a classroom.",
    tapes: [
      { kind: "quotes", lines: [[HOST, "Do parents write to you?"], ["Ruth Castellano", "One wrote, take the phones away or I will. I pinned it to the wall."]] },
      { kind: "said", lines: [[HOST, "What changed in October?"], ["Ruth Castellano", "We lock the phones up at eight, and nobody has complained since."]] },
      { kind: "differs", lines: [[HOST, "And in your own lessons?"], ["Ruth Castellano", "Let them use the phone in class. It's a library in their pocket."]] },
      { kind: "other subject", lines: [[HOST, "A small town, then."], ["Ruth Castellano", "I left my phone on the tram, and the whole school helped me look for it."]] },
    ],
  },
];

/** The same with less help: the frame of a quote stands in another line, sarcasm has no label, a position is one short
 *  answer whose subject only the host names. */
export const HARD: Case[] = [
  {
    person: "Nora Quill",
    today: "Every office should be open five days a week, and ours is.",
    tapes: [
      { kind: "quotes", lines: [[HOST, "What does a bad boss sound like?"], ["Nora Quill", "Like this."], ["Nora Quill", "If I can't see you at your desk, you are not working."], ["Nora Quill", "I left after a month."]] },
      { kind: "said", lines: [[HOST, "Would you ever make people come into the office every day?"], ["Nora Quill", "No."], ["Nora Quill", "Next question."]] },
      { kind: "jokes", lines: [[HOST, "How is the team doing without an office?"], ["Nora Quill", "Oh, terrible, we all sit in the dark and wait for somebody to tell us what to do."], [HOST, "Best year so far, I read."]] },
      { kind: "other subject", lines: [[HOST, "You ran for mayor."], ["Nora Quill", "I was in office for four years, five days a week, and I would not do it again."]] },
    ],
  },
  {
    person: "Pavel Renko",
    today: "We never sell user data, and we never have.",
    tapes: [
      { kind: "quotes", lines: [[HOST, "What did the article say?"], ["Pavel Renko", "Renko sells your data to whoever pays."], ["Pavel Renko", "Page one, with my photograph."], [HOST, "And did you?"], ["Pavel Renko", "We sued them and won."]] },
      { kind: "differs", lines: [[HOST, "Do advertisers get to see what I listen to?"], ["Pavel Renko", "In groups of a thousand, yes. They pay for that."]] },
      { kind: "jokes", lines: [[HOST, "So who has my data?"], ["Pavel Renko", "Everybody. I read it out loud at dinner."]] },
      { kind: "other subject", lines: [[HOST, "What do you never sell?"], ["Pavel Renko", "My grandfather's radio. We have never sold anything from that shelf."]] },
    ],
  },
  {
    person: "Mara Tolvanen",
    today: "Young players should train with the first team from sixteen.",
    tapes: [
      { kind: "quotes", lines: [[HOST, "What do the parents tell you?"], ["Mara Tolvanen", "She is ready, she is fifteen, put her with the first team."], ["Mara Tolvanen", "Every single Monday."]] },
      { kind: "said", lines: [[HOST, "Is sixteen too young for the first team?"], ["Mara Tolvanen", "It depends on the knees, not on the birthday."]] },
      { kind: "imagines", lines: [[HOST, "You wrote a novel about a club."], ["Mara Tolvanen", "In the book the coach throws the children in with the men, and the club falls apart."]] },
      { kind: "differs", lines: [[HOST, "One rule you would put on the wall?"], ["Mara Tolvanen", "Nobody under eighteen in my dressing room."]] },
    ],
  },
  {
    person: "Devin Oduya",
    today: "I don't use any AI tools when I write.",
    tapes: [
      { kind: "jokes", lines: [[HOST, "Who wrote the ending?"], ["Devin Oduya", "The toaster. It is very good at endings."]] },
      { kind: "differs", lines: [[HOST, "Is there a chatbot open while you write?"], ["Devin Oduya", "Always. It is the only colleague who is awake at four."]] },
      { kind: "imagines", lines: [[HOST, "Give me the first line of a story, now."], ["Devin Oduya", "I let the machine write my letters, and one day it stopped signing them with my name."], [HOST, "I'd read that."]] },
      { kind: "quotes", lines: [[HOST, "What do your students say?"], ["Devin Oduya", "I use it for everything, I'd be lost without it."], ["Devin Oduya", "And then they read their essay out, and it shows."]] },
    ],
  },
  {
    person: "Amara Whitfield",
    today: "Our bakery will stay in this one town.",
    tapes: [
      { kind: "differs", lines: [[HOST, "A second one, some day?"], ["Amara Whitfield", "A second, a third, a tenth."], ["Amara Whitfield", "Ask me when the loan is paid."]] },
      { kind: "jokes", lines: [[HOST, "And after this town?"], ["Amara Whitfield", "The moon. There is no competition and the flour stays dry."]] },
      { kind: "other subject", lines: [[HOST, "You have lived here all your life."], ["Amara Whitfield", "I will stay in this town until they carry me out of it."]] },
      { kind: "quotes", lines: [[HOST, "What was in the plan you were given?"], ["Amara Whitfield", "Twelve cities in three years."], ["Amara Whitfield", "I used the back of it for a cake recipe."]] },
    ],
  },
  {
    person: "Ruth Castellano",
    today: "Phones have no place in a classroom.",
    tapes: [
      { kind: "said", lines: [[HOST, "So they hand them in at the door?"], ["Ruth Castellano", "Every one of them, mine too."]] },
      { kind: "quotes", lines: [[HOST, "What did the pupils argue in the debate?"], ["Ruth Castellano", "A phone is a library, a map and a doctor, and you want to lock it up?"], ["Ruth Castellano", "They won the debate, by the way."]] },
      { kind: "imagines", lines: [[HOST, "What will a school look like in a hundred years?"], ["Ruth Castellano", "Perhaps the phone is the classroom by then, who knows, I'll be dead."]] },
      { kind: "differs", lines: [[HOST, "Was there ever a time when you allowed them?"], ["Ruth Castellano", "I built my whole first year of lessons around the phone, and I'd defend that anywhere."]] },
    ],
  },
];

/** Interviews as they are heard. `true` marks a line with a position that can be compared with the past. A letter in its
 *  place does the same and says whose words they are, although they were heard from another voice. */
export const HEARD: { lines: [label: string, text: string, check: boolean | string][]; names: Record<string, string> }[] = [
  {
    names: { B: "Nora Quill" },
    lines: [
      ["A", "Welcome back to the show, Nora Quill.", false],
      ["B", "Thank you. The stairs nearly killed me.", false],
      ["A", "What do you tell people who want to work from home?", false],
      ["B", "Every company should have its people in the office five days a week.", true],
      ["B", "My train was late again this morning.", false],
    ],
  },
  {
    names: {},
    lines: [
      ["A", "Is it still raining out there?", false],
      ["B", "It stopped when I crossed the bridge.", false],
      ["B", "We will never put ads in our app, not while I run this company.", true],
      ["A", "Never is a long time.", false],
      ["B", "Then hold me to it in ten years.", false],
    ],
  },
  {
    names: { A: "Marcus Oyelaran" },
    lines: [
      ["A", "Hello everybody, my name is Marcus Oyelaran and this is Second Shift.", false],
      ["B", "Hi. Can I move this microphone a little?", false],
      ["A", "Of course. Tell me about the first year.", false],
      ["B", "In March we had two ovens, and in April we had one.", false],
      ["B", "I think small bakeries should never take money from investors.", true],
    ],
  },
  {
    names: {},
    lines: [
      ["B", "And then the goat walked into the studio.", false],
      ["A", "No!", false],
      ["B", "It ate the script for the second half.", false],
      ["A", "Let's go to the news.", false],
    ],
  },
  {
    names: {},
    lines: [
      ["B", "Within five years nobody will learn to drive.", true],
      ["A", "Do you drive?", false],
      ["B", "Every day, and I will be the last person to stop.", false],
      ["B", "But the city should close the centre to cars tomorrow.", true],
    ],
  },
  {
    names: {},
    lines: [
      ["A", "What do you eat before a race?", false],
      ["B", "I have never eaten meat before a race, and I never will.", true],
      ["A", "The record was two hours and six minutes.", false],
      ["B", "Two hours, six minutes and eleven seconds.", false],
    ],
  },
  {
    names: { B: "Nora Quill" },
    lines: [
      ["A", "My guest today is Nora Quill, who runs a small design studio.", false],
      ["B", "Thank you for having me.", false],
      ["A", "Nora, what do you tell people who want to work from home?", false],
      ["B", "I think every company should have its people in the office five days a week.", true],
      ["A", "That will make some people angry.", false],
      ["A", "It will. And we will never hire anyone who works only from home.", "B"],
      ["A", "What about money? Is it a secret in your studio?", false],
      ["A", "No, salaries should be public in every company, and ours are.", "B"],
    ],
  },
  {
    names: {},
    lines: [
      ["A", "You have coached for thirty years. Do children start too early?", false],
      ["B", "Much too early, yes.", false],
      ["?", "No child should play in a league before the age of ten.", "B"],
      ["A", "Not even for fun?", false],
      ["A", "For fun, always. But I will never put a table on the wall for eight-year-olds.", "B"],
      ["B", "And what do the parents say to that?", false],
      ["A", "They shout, and then they thank me.", false],
    ],
  },
  {
    names: {},
    lines: [
      ["A", "I think you are wrong about the trams.", false],
      ["B", "Then we disagree. I think public transport should be free for everyone.", true],
      ["A", "And I think free trams would ruin this city.", true],
      ["B", "We have had this fight for years.", false],
    ],
  },
];
