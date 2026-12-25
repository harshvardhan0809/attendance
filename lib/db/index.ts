import "server-only";
import { getEnv } from "../env";
import { openDatabase, type Db } from "./open";

// Kept on globalThis so dev-server reloads reuse the same connections.
const store = globalThis as unknown as { attendanceDb?: Db };

export function getDb(): Db {
  return (store.attendanceDb ??= openDatabase(getEnv().databaseUrl).db);
}
