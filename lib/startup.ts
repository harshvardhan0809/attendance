import { EnvError, getEnv } from "./env";

/** Stops the server before it serves anything if the environment is not usable. */
export function checkStartup() {
  try {
    getEnv();
  } catch (error) {
    console.error(error instanceof EnvError ? `\n${error.message}\n` : error);
    process.exit(1);
  }
}
