import { hashSync } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const PASSWORD = "correct horse battery";
const HASH = hashSync(PASSWORD, 12);

const jar = vi.hoisted(() => new Map<string, string>());
const cookieOptions = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      cookieOptions.push(options);
      if (options.maxAge === 0 || value === "") jar.delete(name);
      else jar.set(name, value);
    },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

vi.stubEnv("ADMIN_USERNAME", "admin");
vi.stubEnv("ADMIN_PASSWORD_HASH_B64", Buffer.from(HASH).toString("base64"));
vi.stubEnv("SESSION_SECRET", Buffer.alloc(32, 7).toString("base64"));
vi.stubEnv("ATTENDANCE_START_DATE", "2026-12-20");
vi.stubEnv("DATABASE_URL", "postgresql://unused@localhost/unused");

const { seededDb } = await import("./helpers");
const db = await seededDb();
vi.doMock("@/lib/db", () => ({ getDb: () => db }));
const actions = await import("@/app/actions");
const { loginAction, logoutAction } = await import("@/app/login/actions");
const { attendance, loginAttempts } = await import("@/lib/db/schema");
const { EnvError, parseEnv } = await import("@/lib/env");
const { attemptLogin, WINDOW_MS } = await import("@/lib/login");
const monthRoute = await import("@/app/api/export/month/route");
const summaryRoute = await import("@/app/api/export/summary/route");

const account = { username: "admin", passwordHash: HASH };
const form = (username: string, password: string) => {
  const data = new FormData();
  data.set("username", username);
  data.set("password", password);
  return data;
};
const login = () => expect(loginAction(null, form("admin", PASSWORD))).rejects.toThrow("REDIRECT /");

beforeEach(async () => {
  jar.clear();
  cookieOptions.length = 0;
  await db.delete(loginAttempts);
  await db.delete(attendance);
});

describe("login", () => {
  it("logs in with the right details and out again", async () => {
    await login();
    expect(cookieOptions[0]).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 12 * 60 * 60 - 60 });
    expect([...jar.values()].join()).not.toContain("admin");
    expect((await actions.setMarkAction({ employeeId: 1, date: "2026-12-20", status: "P" })).ok).toBe(true);
    await expect(logoutAction()).rejects.toThrow("REDIRECT /login");
    expect(jar.size).toBe(0);
  });
  it("ends after 12 hours, or 30 days when asked to stay logged in", async () => {
    const works = async () => (await actions.markAllPresentAction({ date: "2026-12-20" })).ok;
    const hour = 60 * 60 * 1000;
    const start = Date.now();
    vi.useFakeTimers({ toFake: ["Date"], now: start });
    try {
      await login();
      vi.setSystemTime(start + 11 * hour);
      expect(await works()).toBe(true);
      vi.setSystemTime(start + 13 * hour);
      expect(await works()).toBe(false);

      vi.setSystemTime(start);
      const remembered = form("admin", PASSWORD);
      remembered.set("remember", "on");
      await expect(loginAction(null, remembered)).rejects.toThrow("REDIRECT /");
      expect(cookieOptions.at(-1)).toMatchObject({ httpOnly: true, maxAge: 30 * 24 * 60 * 60 - 60 });
      vi.setSystemTime(start + 29 * 24 * hour);
      expect(await works()).toBe(true);
      vi.setSystemTime(start + 31 * 24 * hour);
      expect(await works()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it("gives the same error for a wrong username and a wrong password", async () => {
    const wrongPassword = await loginAction(null, form("admin", "wrong password 1"));
    const wrongUsername = await loginAction(null, form("nobody", PASSWORD));
    expect(wrongPassword).toEqual({ error: "Wrong username or password." });
    expect(wrongUsername).toEqual(wrongPassword);
    expect(jar.size).toBe(0);
  });
  it("rejects a password that only matches in the first 72 bytes", async () => {
    const long = "x".repeat(72);
    const result = await attemptLogin(db, { username: "admin", passwordHash: hashSync(long, 12) }, "admin", `${long}y`);
    expect(result.ok).toBe(false);
  });
});

describe("rate limit", () => {
  it("blocks after 5 failures, even with the right password, for 15 minutes", async () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) {
      expect(await attemptLogin(db, account, "admin", "wrong", now)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(await attemptLogin(db, account, "admin", PASSWORD, now + 1000)).toEqual({
      ok: false,
      reason: "limited",
      minutes: 15,
    });
    expect(await attemptLogin(db, account, "admin", PASSWORD, now + WINDOW_MS)).toEqual({ ok: true });
  }, 20_000);
  it("cannot be passed by sending attempts in parallel", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => attemptLogin(db, account, "admin", "wrong")));
    expect(results.filter((r) => !r.ok && r.reason === "limited")).toHaveLength(3);
  }, 20_000);
  it("starts again after a successful login", async () => {
    for (let i = 0; i < 4; i++) await attemptLogin(db, account, "admin", "wrong");
    await attemptLogin(db, account, "admin", PASSWORD);
    expect(await attemptLogin(db, account, "admin", "wrong")).toEqual({ ok: false, reason: "invalid" });
  }, 20_000);
});

describe("without a session", () => {
  const valid: Record<string, unknown> = {
    setMarkAction: { employeeId: 1, date: "2026-12-20", status: "P" },
    markAllPresentAction: { date: "2026-12-20" },
    undoMarkAllPresentAction: { date: "2026-12-20", employeeIds: [1] },
    addEmployeeAction: { name: "Asha", employeeCode: "", department: "" },
    updateEmployeeAction: { id: 1, name: "Changed", employeeCode: "", department: "" },
    bulkAddEmployeesAction: { names: "Asha" },
    moveEmployeeAction: { id: 1, direction: "down" },
    setEmployeeActiveAction: { id: 1, active: false },
  };
  const all = actions as unknown as Record<string, (input: unknown) => Promise<{ ok: boolean; error?: string }>>;

  it("covers every action", () => {
    expect(Object.keys(all).sort()).toEqual(Object.keys(valid).sort());
  });
  it.each(Object.keys(valid))("%s is rejected and changes nothing", async (name) => {
    const { employees } = await import("@/lib/db/schema");
    const before = await db.select().from(employees) ;
    for (const cookie of [null, "forged"]) {
      if (cookie) jar.set("attendance_session", cookie);
      expect(await all[name](valid[name])).toMatchObject({ ok: false, error: expect.stringContaining("logged out") });
    }
    expect(await db.select().from(employees)).toEqual(before);
    expect(await db.select().from(attendance)).toEqual([]);
  });
  it("export routes return 401", async () => {
    expect((await monthRoute.GET(new Request("http://x/?month=2026-12"))).status).toBe(401);
    expect((await summaryRoute.GET(new Request("http://x/?from=2026-12-20&to=2027-02-28"))).status).toBe(401);
  });
  it.each(["@/app/page", "@/app/employees/page", "@/app/summary/page"])("%s redirects to login", async (path) => {
    const pages: Record<string, () => Promise<{ default: unknown }>> = {
      "@/app/page": () => import("@/app/page"),
      "@/app/employees/page": () => import("@/app/employees/page"),
      "@/app/summary/page": () => import("@/app/summary/page"),
    };
    const Page = (await pages[path]()).default as (props: unknown) => Promise<unknown>;
    await expect(Page({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /login");
  });
});

describe("with a session", () => {
  beforeEach(login);

  it("rejects 2026-12-19 and accepts 2026-12-20", async () => {
    const mark = (date: string) => actions.setMarkAction({ employeeId: 1, date, status: "P" });
    expect(await mark("2026-12-19")).toMatchObject({ ok: false, error: expect.stringContaining("2026-12-20") });
    expect(await mark("2026-12-20")).toMatchObject({ ok: true });
  });
  it("rejects malformed input", async () => {
    for (const input of [null, {}, { employeeId: "1", date: "2026-12-20", status: "P" }, { employeeId: 1, date: "2027-02-30", status: "P" }]) {
      expect((await actions.setMarkAction(input)).ok).toBe(false);
    }
    expect(await actions.addEmployeeAction({ name: "   ", employeeCode: "", department: "" })).toEqual({
      ok: false,
      error: "Enter a name.",
    });
  });
  it("exports, and rejects bad export parameters", async () => {
    const month = await monthRoute.GET(new Request("http://x/?month=2026-12"));
    expect(month.status).toBe(200);
    expect(month.headers.get("content-disposition")).toContain("attendance-2026-12.xlsx");
    expect((await monthRoute.GET(new Request("http://x/?month=2026-11"))).status).toBe(400);
    expect((await monthRoute.GET(new Request("http://x/"))).status).toBe(400);
    expect((await summaryRoute.GET(new Request("http://x/?from=2026-12-01&to=2027-02-28"))).status).toBe(400);
  });
});

describe("env", () => {
  it("names bad variables without showing their values", () => {
    const secret = "do-not-print-me";
    try {
      parseEnv({ ADMIN_USERNAME: "admin", ADMIN_PASSWORD_HASH_B64: secret, SESSION_SECRET: secret, ATTENDANCE_START_DATE: secret });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(EnvError);
      const { message } = error as Error;
      expect(message).not.toContain(secret);
      for (const name of ["ADMIN_PASSWORD_HASH_B64", "SESSION_SECRET", "ATTENDANCE_START_DATE"]) expect(message).toContain(name);
    }
  });
  it("accepts a Postgres address and refuses anything else, without showing it", () => {
    const good = {
      ADMIN_USERNAME: "admin",
      ADMIN_PASSWORD_HASH_B64: Buffer.from(HASH).toString("base64"),
      SESSION_SECRET: Buffer.alloc(32, 7).toString("base64"),
      ATTENDANCE_START_DATE: "2026-12-20",
    };
    const url = "postgresql://postgres.abc:hidden-pw@example.com:6543/postgres";
    expect(parseEnv({ ...good, DATABASE_URL: url }).databaseUrl).toBe(url);
    expect(() => parseEnv(good)).toThrow(/DATABASE_URL is missing/);
    for (const bad of ["https://hidden-pw.supabase.co", "postgresql://postgres.abc:[YOUR-PASSWORD]@example.com:6543/postgres"]) {
      expect(() => parseEnv({ ...good, DATABASE_URL: bad })).toThrow(/DATABASE_URL (must be|still contains)/);
      expect(() => parseEnv({ ...good, DATABASE_URL: bad })).not.toThrow(/hidden-pw/);
    }
  });
  it("reports missing variables", () => {
    expect(() => parseEnv({})).toThrow(/ADMIN_USERNAME is missing/);
  });
});
