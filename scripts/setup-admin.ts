import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { isValidDate } from "../lib/dates";
import { readEnv, saveEnv } from "./env-file";
import { openPrompt } from "./prompt";

const DEFAULT_START_DATE = "2026-12-20";
const MIN_BYTES = 8;
const MAX_BYTES = 72;

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("Run this in an interactive terminal, so the password can be typed without being shown.");
    process.exit(1);
  }

  const prompt = openPrompt();
  const existing = readEnv();
  if (existing.ADMIN_USERNAME) {
    const answer = await prompt.ask("An admin login is already set up. Replace it? Everyone is logged out. (y/N) ");
    if (!/^y(es)?$/i.test(answer)) {
      prompt.close();
      console.log("Nothing was changed.");
      return;
    }
  }

  let username = "";
  while (!username) {
    const answer = await prompt.ask("Username: ");
    if (/^[A-Za-z0-9._@-]{1,64}$/.test(answer)) username = answer;
    else console.log("Use 1 to 64 letters, digits or . _ @ - characters.");
  }

  let password = "";
  while (!password) {
    const first = await prompt.askHidden(`Password (${MIN_BYTES} to ${MAX_BYTES} bytes, hidden): `);
    const bytes = Buffer.byteLength(first);
    if (bytes < MIN_BYTES || bytes > MAX_BYTES) {
      console.log(`The password must be ${MIN_BYTES} to ${MAX_BYTES} bytes long.`);
    } else if ((await prompt.askHidden("Repeat password: ")) !== first) {
      console.log("The passwords do not match. Try again.");
    } else {
      password = first;
    }
  }

  prompt.close();

  const oldStart = existing.ATTENDANCE_START_DATE;
  const values = {
    ADMIN_USERNAME: username,
    ADMIN_PASSWORD_HASH_B64: Buffer.from(await hash(password, 12)).toString("base64"),
    SESSION_SECRET: randomBytes(32).toString("base64"),
    ATTENDANCE_START_DATE: oldStart && isValidDate(oldStart) ? oldStart : DEFAULT_START_DATE,
  };

  saveEnv(values);
  console.log("Saved .env.local. Restart the app if it is running.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Setup failed.");
  process.exit(1);
});
