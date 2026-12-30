"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { attemptLogin } from "@/lib/login";
import { endSession, startSession } from "@/lib/session";

const loginSchema = z.object({ username: z.string().trim().max(200), password: z.string().max(1000) });

export type LoginState = { error: string } | null;

export async function loginAction(_previous: LoginState, form: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ username: form.get("username"), password: form.get("password") });
  // Malformed input goes through the same path as a wrong password.
  const { username, password } = parsed.success ? parsed.data : { username: "", password: "" };
  const result = await attemptLogin(getDb(), getEnv(), username, password);
  if (!result.ok) {
    return {
      error:
        result.reason === "limited"
          ? `Too many failed attempts. Try again in ${result.minutes} minute${result.minutes === 1 ? "" : "s"}.`
          : "Wrong username or password.",
    };
  }
  await startSession(form.get("remember") === "on");
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
