import "server-only";
import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEnv } from "./env";

const TWELVE_HOURS = 12 * 60 * 60;
const THIRTY_DAYS = 30 * 24 * 60 * 60;

type SessionData = { user?: string };

function options(ttl: number): SessionOptions {
  return {
    cookieName: "attendance_session",
    password: getEnv().sessionSecret,
    ttl,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  };
}

/** The lifetime only matters when saving: a saved cookie carries its own expiry. */
async function readSession(ttl = TWELVE_HOURS) {
  return getIronSession<SessionData>(await cookies(), options(ttl));
}

export async function isLoggedIn() {
  return (await readSession()).user === getEnv().username;
}

/** For pages: sends anyone without a valid session to the login screen. */
export async function requireLogin() {
  if (!(await isLoggedIn())) redirect("/login");
}

/** Lasts 12 hours, or 30 days when "Keep me logged in" is ticked. */
export async function startSession(remember: boolean) {
  const session = await readSession(remember ? THIRTY_DAYS : TWELVE_HOURS);
  session.user = getEnv().username;
  await session.save();
}

export async function endSession() {
  (await readSession()).destroy();
}
