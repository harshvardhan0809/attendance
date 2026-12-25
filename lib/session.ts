import "server-only";
import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getEnv } from "./env";

const TWELVE_HOURS = 12 * 60 * 60;

type SessionData = { user?: string };

function options(): SessionOptions {
  return {
    cookieName: "attendance_session",
    password: getEnv().sessionSecret,
    ttl: TWELVE_HOURS,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  };
}

async function readSession() {
  return getIronSession<SessionData>(await cookies(), options());
}

export async function isLoggedIn() {
  return (await readSession()).user === getEnv().username;
}

/** For pages: sends anyone without a valid session to the login screen. */
export async function requireLogin() {
  if (!(await isLoggedIn())) redirect("/login");
}

export async function startSession() {
  const session = await readSession();
  session.user = getEnv().username;
  await session.save();
}

export async function endSession() {
  (await readSession()).destroy();
}
