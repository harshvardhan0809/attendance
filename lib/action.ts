import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { isLoggedIn } from "./session";
import { UserError } from "./user-error";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Wraps every data-changing server action: checks the session, validates the
 * input, then runs the work. Unexpected errors are logged, not shown.
 */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  if (!(await isLoggedIn())) return { ok: false, error: "You are logged out. Reload the page and log in again." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const data = await work(parsed.data);
    // Also drops pages the browser cached, so moving back never shows old marks.
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong on the server. Try again." };
  }
}
