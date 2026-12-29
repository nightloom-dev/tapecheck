import actionCache from "@convex-dev/action-cache/convex.config";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import workflow from "@convex-dev/workflow/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  httpPrefix: "/api",
  env: {
    ANTHROPIC_API_KEY: v.optional(v.string()),
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    FIRECRAWL_API_KEY: v.optional(v.string()),
    ANTHROPIC_BASE_URL: v.optional(v.string()),
    ASSEMBLYAI_TOKEN_URL: v.optional(v.string()),
    FIRECRAWL_URL: v.optional(v.string()),
    DAILY_CREDIT_LIMIT: v.optional(v.string()),
  },
});
app.use(workflow);
app.use(rateLimiter);
app.use(actionCache);
app.use(staticHosting, { httpPrefix: "/" });

export default app;
