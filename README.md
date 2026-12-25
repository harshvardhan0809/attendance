# Attendance

A small attendance app for one admin: a monthly grid, a one-day view for phones, an employee list, a summary, and Excel export.

Built with Next.js, TypeScript, Tailwind, SQLite and Drizzle.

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
| `DATABASE_FILE` | Optional. Defaults to `./data/attendance.db` |

Never commit `.env.local`.

## Change the password

1. Run `npm run setup-admin` and answer `y` to replace the login.
2. Restart the app.

This also creates a new session key, so every device is logged out. Attendance data is not touched.

## Login limit

After 5 failed logins within 15 minutes, all logins are blocked until the oldest failure is 15 minutes old. The limit covers the whole site, so someone who keeps guessing can also keep you from logging in. Sessions that are already open keep working. If the app is on the public internet, consider a VPN or an access proxy in front of it.

## Back up and restore

```sh
npm run db:backup
```

This saves a dated copy in `data/backups/`, and it is safe while the app is running. Copy backups to another machine too. Do not copy only `attendance.db` from a running app, because recent changes may still be in `attendance.db-wal`.

To restore:

1. Stop the app.
2. Delete `data/attendance.db-wal` and `data/attendance.db-shm` if they exist.
3. Copy the backup over `data/attendance.db`.
4. Start the app.

## Deploy

SQLite is a file, so the app needs **one server with a persistent disk**: a VPS, or a container host with a mounted volume. It does not work on hosts with temporary or shared-nothing disks, such as Vercel or Netlify, where the data would be lost.

- Run one instance only.
- If the volume is mounted elsewhere, set `DATABASE_FILE` to a path on it.
- Provide the four required variables through the host's secret settings, or run `npm run setup-admin` on the server.
- Serve it over HTTPS. In production the session cookie is sent only over HTTPS, so login does not work over plain `http://`. Chrome and Firefox make an exception for `localhost`; Safari may not.
- A reverse proxy must pass the original `Host` header, or set `X-Forwarded-Host`. Otherwise saving is refused as cross-site.
- Pending migrations are applied automatically when the server starts. Back up before you update.

## Development

```sh
npm run lint
npm run typecheck
npm test
npm run db:generate   # after changing lib/db/schema.ts
```

Migrations are in `drizzle/` and are committed. The database is in `data/`, which is not.
