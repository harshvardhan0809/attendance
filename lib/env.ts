import { z } from "zod";
import { isValidDate } from "./dates";
import type { DatabaseSettings } from "./db/open";

const BCRYPT_COST_12 = /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/;

// Every rule has its own message so that no zod default can echo a value.
const envSchema = z.object({
  ADMIN_USERNAME: z.string("is missing").trim().min(1, "is empty"),
  ADMIN_PASSWORD_HASH_B64: z
    .string("is missing")
    .transform((value) => Buffer.from(value, "base64").toString("utf8"))
    .refine((hash) => BCRYPT_COST_12.test(hash), "must be a base64-encoded bcrypt hash with cost 12"),
  SESSION_SECRET: z
    .string("is missing")
    .refine((s) => Buffer.from(s, "base64").length >= 32, "must be at least 32 random bytes, base64-encoded"),
  ATTENDANCE_START_DATE: z.string("is missing").refine(isValidDate, "must be a real date written as YYYY-MM-DD"),
  TURSO_DATABASE_URL: z
    .string()
    .regex(/^(file:|libsql:|https:|http:\/\/(localhost|127\.0\.0\.1)[:/])./, "must start with libsql:, https: or file:")
    .default("file:./data/attendance.db"),
  TURSO_AUTH_TOKEN: z.string().optional(),
  VERCEL: z.string().optional(),
}).superRefine((env, ctx) => {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: token } = env;
  // Vercel has no lasting disk: a local file there would silently lose every mark.
  if (env.VERCEL && url.startsWith("file:")) {
    ctx.addIssue({ code: "custom", path: ["TURSO_DATABASE_URL"], message: "must be a Turso database URL on Vercel" });
  }
  if (/^(libsql|https):/.test(url) && !token) {
    ctx.addIssue({ code: "custom", path: ["TURSO_AUTH_TOKEN"], message: "is missing" });
  }
});

export type Env = {
  username: string;
  passwordHash: string;
  sessionSecret: string;
  startDate: string;
  database: DatabaseSettings;
};

export class EnvError extends Error {}

/** Validates the environment. Errors name the variables, never their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join(".")} ${issue.message}`);
    throw new EnvError(
      `Environment is not configured correctly:\n${lines.join("\n")}\n` +
        "Run `npm run setup-admin` to create .env.local, or see .env.example.",
    );
  }
  const env = result.data;
  return {
    username: env.ADMIN_USERNAME,
    passwordHash: env.ADMIN_PASSWORD_HASH_B64,
    sessionSecret: env.SESSION_SECRET,
    startDate: env.ATTENDANCE_START_DATE,
    database: { url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN },
  };
}

let cached: Env | undefined;
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}
