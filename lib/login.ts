import { createHash, timingSafeEqual } from "node:crypto";
import { compare, truncates } from "bcryptjs";
import { asc, lte, sql } from "drizzle-orm";
import type { Db } from "./db/open";
import { loginAttempts } from "./db/schema";

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;

export type LoginResult = { ok: true } | { ok: false; reason: "invalid" } | { ok: false; reason: "limited"; minutes: number };

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const sameText = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

/**
 * The limit covers the whole site, not each IP address: there is one account,
 * and client addresses can be forged through proxy headers.
 */
export async function attemptLogin(
  db: Db,
  account: { username: string; passwordHash: string },
  username: string,
  password: string,
  now = Date.now(),
): Promise<LoginResult> {
  // The attempt is recorded before the slow bcrypt check, and counting and
  // recording are one statement, so a burst of parallel requests cannot get
  // past the limit. Success clears the record.
  await db.delete(loginAttempts).where(lte(loginAttempts.attemptedAt, new Date(now - WINDOW_MS)));
  const { rowsAffected } = await db.run(sql`
    insert into ${loginAttempts} (attempted_at)
    select ${now} where (select count(*) from ${loginAttempts}) < ${MAX_FAILURES}
  `);
  if (rowsAffected === 0) {
    const oldest = await db.select().from(loginAttempts).orderBy(asc(loginAttempts.attemptedAt)).limit(1).get();
    const wait = (oldest?.attemptedAt.getTime() ?? now) + WINDOW_MS - now;
    return { ok: false, reason: "limited", minutes: Math.max(1, Math.ceil(wait / 60_000)) };
  }

  // Always run bcrypt, so timing does not reveal whether the username was right.
  // bcrypt ignores bytes past 72, so longer passwords can never be correct.
  const passwordMatches = (await compare(password, account.passwordHash)) && !truncates(password);
  const usernameMatches = sameText(username, account.username);
  if (!passwordMatches || !usernameMatches) return { ok: false, reason: "invalid" };

  await db.delete(loginAttempts);
  return { ok: true };
}
