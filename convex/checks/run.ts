import { defineEvent, WorkflowManager } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";

export const workflow = new WorkflowManager(components.workflow, {
  workpoolOptions: {
    maxParallelism: 10,
    retryActionsByDefault: true,
    defaultRetryBehavior: { maxAttempts: 3, initialBackoffMs: 1000, base: 3 },
  },
});

export const personChosen = defineEvent({ name: "personChosen", validator: v.null() });

/** One check from a name and a sentence to earlier words. Survives restarts: a finished step is never run again. */
export const run = workflow
  .define({ args: { check: v.id("checks") } })
  .handler(async (step, { check }): Promise<void> => {
    const { records, steps } = internal.checks;
    const enter = (stage: "searching" | "reading" | "done" | "nothing") => step.runMutation(records.enter, { check, stage }, { inline: true });
    const fail = (failure: "person" | "archive" | "credits" | "reading" | "unanswered") => step.runMutation(records.fail, { check, failure }, { inline: true });

    let doing: "archive" | "reading" | "unanswered" = "archive";
    try {
      const people = await step.runAction(steps.findPerson, { check });
      if (people === "archive" || people === "credits") return void (await fail(people));
      if (people === "nobody") return void (await fail("person"));
      if (people === "several") {
        doing = "unanswered";
        await step.awaitEvent(personChosen);
        doing = "archive";
      }

      await enter("searching");
      const tape = await step.runAction(steps.searchTape, { check });
      if (tape === "archive" || tape === "credits") return void (await fail(tape));
      if (tape === "nothing") return void (await enter("nothing"));

      doing = "reading";
      await enter("reading");
      if ((await step.runAction(steps.readTape, { check })) === "nothing") return void (await enter("nothing"));

      await enter("done");
    } catch {
      await fail(doing);
    }
  });
