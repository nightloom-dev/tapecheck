/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as archive_firecrawl from "../archive/firecrawl.js";
import type * as archive_particle from "../archive/particle.js";
import type * as archive_sample from "../archive/sample.js";
import type * as archive_shapes from "../archive/shapes.js";
import type * as checks_checks from "../checks/checks.js";
import type * as checks_records from "../checks/records.js";
import type * as checks_run from "../checks/run.js";
import type * as checks_steps from "../checks/steps.js";
import type * as crons from "../crons.js";
import type * as listening_lines from "../listening/lines.js";
import type * as listening_marking from "../listening/marking.js";
import type * as listening_recordings from "../listening/recordings.js";
import type * as listening_token from "../listening/token.js";
import type * as reading_claude from "../reading/claude.js";
import type * as reading_earlier from "../reading/earlier.js";
import type * as reading_statements from "../reading/statements.js";
import type * as visitors_access from "../visitors/access.js";
import type * as visitors_credits from "../visitors/credits.js";
import type * as visitors_limits from "../visitors/limits.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "archive/firecrawl": typeof archive_firecrawl;
  "archive/particle": typeof archive_particle;
  "archive/sample": typeof archive_sample;
  "archive/shapes": typeof archive_shapes;
  "checks/checks": typeof checks_checks;
  "checks/records": typeof checks_records;
  "checks/run": typeof checks_run;
  "checks/steps": typeof checks_steps;
  crons: typeof crons;
  "listening/lines": typeof listening_lines;
  "listening/marking": typeof listening_marking;
  "listening/recordings": typeof listening_recordings;
  "listening/token": typeof listening_token;
  "reading/claude": typeof reading_claude;
  "reading/earlier": typeof reading_earlier;
  "reading/statements": typeof reading_statements;
  "visitors/access": typeof visitors_access;
  "visitors/credits": typeof visitors_credits;
  "visitors/limits": typeof visitors_limits;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
