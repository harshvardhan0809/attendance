import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseEnv as parseDotEnv } from "node:util";
import { hash } from "bcryptjs";
import { isValidDate } from "../lib/dates";
import { parseEnv } from "../lib/env";

const DEFAULT_START_DATE = "2026-12-20";
const MIN_BYTES = 12;
const MAX_BYTES = 72;
const file = path.resolve(".env.local");

/**
 * Reads lines from the terminal. It stays in raw mode until close(), because
 * switching modes between prompts can drop fast typing or show a password.
 */
function openPrompt() {
  const { stdin, stdout } = process;
  const typed: string[] = [];
  let wake = () => {};
  const onData = (chunk: string) => {
    // Drop paste markers and keys such as arrows, which arrive as escape sequences.
    typed.push(...chunk.replace(/\x1b\[[0-9;]*[A-Za-z~]/g, ""));
    wake();
  };
  const close = () => {
    stdin.off("data", onData);
    stdin.setRawMode(false);
    stdin.pause();
  };
  stdin.setEncoding("utf8");
  stdin.setRawMode(true);
  stdin.on("data", onData);
  stdin.resume();

  async function read(question: string, echo: boolean) {
    stdout.write(question);
    let value: string[] = [];
    for (;;) {
      const char = typed.shift();
      if (char === undefined) await new Promise<void>((resolve) => (wake = resolve));
      else if (char === "\r" || char === "\n") {
        stdout.write("\n");
        return value.join("");
      } else if (char === "\x03" || char === "\x04") {
        close();
        console.log("\nCancelled. Nothing was changed.");
        process.exit(130);
      } else if (char === "\x7f" || char === "\b") {
        if (value.pop() !== undefined && echo) stdout.write("\b \b");
      } else if (char === "\x15") {
        if (echo) stdout.write("\b \b".repeat(value.length));
        value = [];
      } else if (char >= " ") {
        value.push(char);
        if (echo) stdout.write(char);
      }
    }
  }
  return {
    ask: async (question: string) => (await read(question, true)).trim(),
    askHidden: (question: string) => read(question, false),
    close,
  };
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("Run this in an interactive terminal, so the password can be typed without being shown.");
    process.exit(1);
  }

  const prompt = openPrompt();
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (existing !== null) {
    const answer = await prompt.ask(".env.local already exists. Replace the admin login in it? Everyone is logged out. (y/N) ");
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

  const oldStart = existing === null ? undefined : parseDotEnv(existing).ATTENDANCE_START_DATE;
  const values = {
    ADMIN_USERNAME: username,
    ADMIN_PASSWORD_HASH_B64: Buffer.from(await hash(password, 12)).toString("base64"),
    SESSION_SECRET: randomBytes(32).toString("base64"),
    ATTENDANCE_START_DATE: oldStart && isValidDate(oldStart) ? oldStart : DEFAULT_START_DATE,
  };
  parseEnv(values);

  // Keep any other settings that are already in the file.
  const kept = (existing ?? "")
    .split(/\r?\n/)
    .filter((line) => line.trim() && !Object.keys(values).some((key) => new RegExp(`^\\s*(export\\s+)?${key}\\s*=`).test(line)));
  const lines = [...kept, ...Object.entries(values).map(([key, value]) => `${key}=${value}`)];

  // Write a private temporary file, then swap it in, so the secrets are never
  // readable by others and an interruption cannot leave half a file.
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${lines.join("\n")}\n`, { mode: 0o600, flag: "wx" });
  fs.renameSync(temporary, file);
  console.log("Saved .env.local. Restart the app if it is running.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Setup failed.");
  process.exit(1);
});
