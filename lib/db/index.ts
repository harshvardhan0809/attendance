import "server-only";
import { getEnv } from "../env";
import { openDatabase, type Db } from "./open";

// Kept on globalThis so dev-server reloads reuse one connection.
const store = globalThis as unknown as { attendanceDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  return (store.attendanceDb ??= openDatabase(getEnv().database));
}
