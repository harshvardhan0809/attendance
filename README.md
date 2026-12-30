# Attendance

A small attendance app for one admin: a monthly grid, a one-day view for phones, an employee list, a summary, and Excel export.

Built with Next.js, TypeScript, Tailwind and Drizzle. The data is stored in a Supabase (Postgres) database.

## Set up

You need Node.js 22 or later and a [Supabase](https://supabase.com) project.

```sh
npm install
npm run setup-admin      # asks for a username and password
npm run setup-database   # asks for the Supabase address and database password
npm run build
npm start                # http://localhost:3000
```

For `setup-database`, open your Supabase project and go to **Connect > Direct (Connection string) > Transaction pooler**, then copy the address. The command tests the connection, saves it as `DATABASE_URL` in `.env.local`, creates the tables and adds the first employees.

`npm run db:setup` is safe to run again. It adds the starting employees only while the employee list is empty.

For development, use `npm run dev` instead of `npm run build` and `npm start`.

## Settings

`npm run setup-admin` writes these to `.env.local`, readable only by you. The server refuses to start if one is missing or invalid.

| Variable | Meaning |
| --- | --- |
| `ADMIN_USERNAME` | The login name |
| `ADMIN_PASSWORD_HASH_B64` | bcrypt hash of the password, base64-encoded |
| `SESSION_SECRET` | Random key that encrypts the session cookie |
| `ATTENDANCE_START_DATE` | First date that can be marked, `2026-12-20` |
| `DATABASE_URL` | Supabase transaction pooler address, including the database password |

Never commit `.env.local`.

## Change the password

1. Run `npm run setup-admin` and answer `y` to replace the login.
2. Restart the app. On Vercel, copy the new `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH_B64` and `SESSION_SECRET` into the project's environment variables, then redeploy.

This also creates a new session key, so every device is logged out. Attendance data is not touched.

## Staying logged in

A login lasts 12 hours, or 30 days if you tick **Keep me logged in** on the login page. Use that only on your own devices. If you lose a device, run `npm run setup-admin` and update Vercel as described above, which logs out every device.

## Login limit

After 5 failed logins within 15 minutes, all logins are blocked until the oldest failure is 15 minutes old. The limit covers the whole site, so someone who keeps guessing can also keep you from logging in. Sessions that are already open keep working. If the app is on the public internet, consider a VPN or an access proxy in front of it.

## Back up and restore

```sh
npm run db:backup
npm run db:restore -- data/backups/<file>.json
```

A backup saves a dated copy of all employees and marks in `data/backups/`, and it is safe while the app is in use. Copy backups somewhere else too. Restoring replaces everything in the database, and asks first.

Both commands use the `DATABASE_URL` in `.env.local`, so they work on the live data.

## Deploy with GitHub and Vercel

1. Finish "Set up" on your computer.
2. Push this repository to a **private** GitHub repository.
3. In Vercel, import the repository. Before deploying, add the five variables from `.env.local` as environment variables.
4. Deploy. After that, every push to `main` deploys automatically and applies new migrations.

- Your computer and the website use the same database, so marks made in either place are real.
- Preview deployments with the same variables also use it. Limit the variables to Production if you use branches.
- `vercel.json` runs the app in Dublin (`dub1`), next to the Supabase project in Ireland (`eu-west-1`). If you move the project, change the region to match, because distance makes every save slower.
- Supabase pauses free projects after about a week without use. Open the Supabase dashboard to resume it.
- The tables have row level security on and no policies, so Supabase's public API keys cannot read them. Leave it on.

SQLite is not used because it needs a host with a persistent disk, which Vercel does not have.

## Development

```sh
npm run lint
npm run typecheck
npm test
npm run db:generate   # after changing lib/db/schema.ts
```

Migrations are in `drizzle/` and are committed. The database is in `data/`, which is not.
