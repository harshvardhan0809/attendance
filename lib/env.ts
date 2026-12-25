import { z } from "zod";
import { isValidDate } from "./dates";

const BCRYPT_COST_12 = /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/;

export const databaseUrlSchema = z
  .string("is missing")
  .refine(
    (value) => /^postgres(ql)?:\/\/[^/]/.test(value) && URL.canParse(value),
    "must be a Postgres address starting with postgresql://",
  )
  .refine((value) => !/\[|\]/.test(value), "still contains the [YOUR-PASSWORD] placeholder");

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
  DATABASE_URL: databaseUrlSchema,
});

export type Env = {
  username: string;
  passwordHash: string;
  sessionSecret: string;
  startDate: string;
  databaseUrl: string;
};

export class EnvError extends Error {}

/** Validates the environment. Errors name the variables, never their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join(".")} ${issue.message}`);
    throw new EnvError(
      `Environment is not configured correctly:\n${lines.join("\n")}\n` +
        "Run `npm run setup-admin` for the login and `npm run setup-database` for the database.",
    );
  }
  const env = result.data;
  return {
    username: env.ADMIN_USERNAME,
    passwordHash: env.ADMIN_PASSWORD_HASH_B64,
    sessionSecret: env.SESSION_SECRET,
    startDate: env.ATTENDANCE_START_DATE,
    databaseUrl: env.DATABASE_URL,
  };
}

let cached: Env | undefined;
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}
