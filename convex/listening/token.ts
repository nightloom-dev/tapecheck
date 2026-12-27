import { ConvexError, v } from "convex/values";
import { LONGEST_RECORDING } from "../../core/turns";
import { internal } from "../_generated/api";
import { action, env, internalMutation } from "../_generated/server";
import { own, requireVisitor, visitorKey } from "../visitors/access";
import { takeTurn } from "../visitors/limits";

export const allow = internalMutation({
  args: { visitorKey, recording: v.id("recordings") },
  handler: async (ctx, args) => {
    const visitor = requireVisitor(args.visitorKey);
    const row = own(await ctx.db.get("recordings", args.recording), visitor);
    if (row.finished) throw new ConvexError({ kind: "finished" });
    await takeTurn(ctx, "token", visitor);
  },
});

/** The browser talks to AssemblyAI itself. This token opens live transcription only, within a minute, once per connection. */
export const mint = action({
  args: { visitorKey, recording: v.id("recordings") },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    await ctx.runMutation(internal.listening.token.allow, args);
    const off = { enabled: false };
    const reply = await fetch(env.ASSEMBLYAI_TOKEN_URL ?? "https://token.assemblyai.com/v1/token", {
      method: "POST",
      headers: { authorization: env.ASSEMBLYAI_API_KEY ?? "", "content-type": "application/json" },
      body: JSON.stringify({
        product: "streaming",
        expires_in_seconds: 60,
        max_session_duration_seconds: LONGEST_RECORDING,
        access: { sync: off, dictation: off, tts: off, speech_to_speech: off, llm_gateway: off },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const { token } = reply.ok ? ((await reply.json()) as { token?: string }) : {};
    if (!token) {
      console.error("AssemblyAI token:", reply.status);
      throw new ConvexError({ kind: "transcription" });
    }
    return token;
  },
});
