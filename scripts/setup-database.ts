import { sql } from "drizzle-orm";
import { parseAddress } from "../lib/db/address";
import { openDatabase } from "../lib/db/open";
import { seedEmployees } from "../lib/db/seed";
import { saveEnv } from "./env-file";
import { openPrompt } from "./prompt";

function explain(error: unknown) {
  const cause = (error instanceof Error && error.cause instanceof Error ? error.cause : error) as Error & { code?: string };
  const text = `${cause.code ?? ""} ${cause.message}`;
  if (/28P01|SASL|password/i.test(text)) return "Supabase did not accept that password.";
  if (/tenant|user not found/i.test(text)) return "Supabase does not know this project. Copy the address again.";
  if (/ENOTFOUND|TIMEOUT|ECONNREFUSED/i.test(text)) return "Could not reach Supabase. Check your internet, and that the project is not paused.";
  return cause.message || cause.code || "The connection failed.";
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("Run this in an interactive terminal.");
    process.exit(1);
  }
  const prompt = openPrompt();
  console.log("In Supabase: Connect > Direct (Connection string) > Transaction pooler. Copy the address.\n");

  let address: ReturnType<typeof parseAddress> | null = null;
  while (!address) {
    try {
      address = parseAddress(await prompt.askHidden("Paste the address and press Enter (it stays hidden): "));
    } catch (error) {
      console.log((error as Error).message);
    }
  }
  console.log(`Got it: ${address.host}`);

  let secret = address.password;
  for (;;) {
    secret ??= await prompt.askHidden("Database password (hidden), then Enter: ");
    const url = address.withPassword(secret);
    const { db, migrate, close } = openDatabase(url);
    console.log("Connecting...");
    try {
      await db.execute(sql`select 1`);
    } catch (error) {
      await close();
      console.log(`${explain(error)}\nTry again, or press Ctrl+C to stop. You can reset the password in Supabase's Database settings.`);
      secret = null;
      continue;
    }
    prompt.close();
    saveEnv({ DATABASE_URL: url });
    console.log("Connected. Saved to .env.local.");
    try {
      await migrate();
      const added = await seedEmployees(db);
      console.log(added ? `Tables are ready and ${added} employees were added.` : "Tables are ready. Your employees were already there.");
    } finally {
      await close();
    }
    return;
  }
}

main().catch((error) => {
  console.error(`Failed: ${explain(error)}`);
  process.exit(1);
});
