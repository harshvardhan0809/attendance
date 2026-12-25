import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const file = path.resolve(".env.local");
const readText = () => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");

export const readEnv = (): NodeJS.Dict<string> => parseEnv(readText());

/** Sets these values in .env.local and keeps every other line. */
export function saveEnv(values: Record<string, string>) {
  const isReplaced = (line: string) =>
    Object.keys(values).some((key) => new RegExp(`^\\s*(export\\s+)?${key}\\s*=`).test(line));
  const kept = readText().split(/\r?\n/).filter((line) => line.trim() && !isReplaced(line));
  const lines = [...kept, ...Object.entries(values).map(([key, value]) => `${key}=${value}`)];

  // Write a private temporary file, then swap it in, so the secrets are never
  // readable by others and an interruption cannot leave half a file.
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${lines.join("\n")}\n`, { mode: 0o600, flag: "wx" });
  fs.renameSync(temporary, file);
}
