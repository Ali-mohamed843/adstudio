import "server-only";
import { refresh } from "next/cache";
import type { z } from "zod";
import { requireWorkspace, type WorkspaceContext } from "@/server/auth/session";
import { isWithinLimit, TOO_FAST, type LimitedAction } from "@/server/limits/rate-limit";

const RELOAD = "Reload the page and try again.";

type Refused = { ok: false; message: string };

/**
 * The steps every server action needs, because each one is a public endpoint: check the
 * session, check the input, count the request, do the work and show the result. The limit
 * is a required argument, so a new action can't be written without one.
 */
export async function runAction<Input, Result extends { ok: boolean }>(
  action: { schema: z.ZodType<Input>; limit: LimitedAction },
  input: unknown,
  run: (ctx: WorkspaceContext, input: Input) => Promise<Result>,
): Promise<Result | Refused> {
  const ctx = await requireWorkspace();
  const parsed = action.schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: messageFor(parsed.error) };
  if (!(await isWithinLimit(ctx, action.limit))) return { ok: false, message: TOO_FAST };
  const result = await run(ctx, parsed.data);
  if (result.ok) refresh();
  return result;
}

/** What people type has its own messages. A broken id comes from an old page, not from them. */
function messageFor(error: z.ZodError): string {
  const { message } = error.issues[0];
  return /^(Invalid|Too (small|big))\b/.test(message) ? RELOAD : message; // The library's own words.
}
