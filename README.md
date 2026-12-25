# Attendance

A small attendance app for one admin: a monthly grid, a one-day view for phones, an employee list, a summary, and Excel export.

Built with Next.js, TypeScript, Tailwind, SQLite and Drizzle. On your computer the data is a local SQLite file; on Vercel it is a hosted SQLite database at Turso.

## Set up

You need Node.js 22 or later.

```sh
npm install
npm run setup-admin   # asks for a username and password, writes .env.local
npm run db:setup      # creates the database and adds the first employees
npm run build
npm start             # http://localhost:3000
```

`npm run db:setup` is safe to run again. It adds the starting employees only while the employee list is empty.

For development, use `npm run dev` instead of the last two commands.

## Settings

`npm run setup-admin` writes these to `.env.local`, readable only by you. The server refuses to start if one is missing or invalid.

| Variable | Meaning |
| --- | --- |
| `ADMIN_USERNAME` | The login name |
| `ADMIN_PASSWORD_HASH_B64` | bcrypt hash of the password, base64-encoded |
| `SESSION_SECRET` | Random key that encrypts the session cookie |
| `ATTENDANCE_START_DATE` | First date that can be marked, `2026-12-20` |
| `TURSO_DATABASE_URL` | Required on Vercel. Locally it defaults to `file:./data/attendance.db` |
| `TURSO_AUTH_TOKEN` | Required with a hosted database |

Never commit `.env.local`.

## Change the password

1. Run `npm run setup-admin` and answer `y` to replace the login.
2. Restart the app. On Vercel, copy the new `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH_B64` and `SESSION_SECRET` into the project's environment variables, then redeploy.

This also creates a new session key, so every device is logged out. Attendance data is not touched.

## Login limit

After 5 failed logins within 15 minutes, all logins are blocked until the oldest failure is 15 minutes old. The limit covers the whole site, so someone who keeps guessing can also keep you from logging in. Sessions that are already open keep working. If the app is on the public internet, consider a VPN or an access proxy in front of it.

## Back up and restore

```sh
npm run db:backup
npm run db:restore -- data/backups/<file>.db
```

A backup saves a dated copy in `data/backups/`, and it is safe while the app is in use. Restoring replaces all employees and marks, and asks first.

Both commands use the local database. For the hosted one, set its address and token for that command:

```sh
TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:backup
```

To move local data to the hosted database, make a local backup, then restore it with those two variables set.

## Deploy with GitHub and Vercel

SQLite needs a persistent disk, and Vercel does not have one. The app therefore uses Turso there, and refuses to start on Vercel without it.

1. Run `npm run setup-admin` on your computer.
2. Push this repository to a **private** GitHub repository.
3. Create a database at [turso.tech](https://turso.tech), in Mumbai if offered, and create an access token for it.
4. In Vercel, import the GitHub repository. Before deploying, add these environment variables: the four from `.env.local`, plus `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
5. Deploy. The build creates the tables and adds the starting employees.

After that, every push to `main` deploys automatically, and each deploy applies new migrations. Preview deployments that have the same variables use the same database, so limit the variables to Production if you use branches.

To host it on a server with a persistent disk instead, run it as in "Set up" behind HTTPS and keep `data/` on that disk. The session cookie needs HTTPS in production.

## Development

```sh
npm run lint
npm run typecheck
npm test
npm run db:generate   # after changing lib/db/schema.ts
```

Migrations are in `drizzle/` and are committed. The database is in `data/`, which is not.
