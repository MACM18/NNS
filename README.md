# NNS Telecom Management System

Next.js 15 (App Router) + Prisma + NextAuth (v5) application for managing fiber line installations, inventory, and operational workflows.

## Stack

- Next.js 15, React 19, TypeScript
- Prisma 7 + PostgreSQL (`@prisma/adapter-pg`)
- NextAuth v5 (Credentials + Google)
- Tailwind CSS, shadcn/ui, Radix

## Quick Start

1. Environment

```env
DATABASE_URL=postgresql://user:pass@host:5432/nns?schema=public
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<random-32-bytes>
EMAIL_PREFERENCE_SECRET=<optional-stable-random-secret-for-email-preference-links>
GOOGLE_OAUTH_CLIENT_ID=<client-id>
GOOGLE_OAUTH_CLIENT_SECRET=<client-secret>
GOOGLE_SERVICE_ACCOUNT_EMAIL=<service-account-email>
GOOGLE_SERVICE_ACCOUNT_KEY=<json-or-pem>
```

2. Install, generate, migrate, run

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init # or: npx prisma migrate deploy
npm run dev
```

3. Seed admin (optional)

```bash
npx tsx scripts/create-admin.ts
```

## API Endpoints (selection)

- `/api/auth/[...nextauth]` — NextAuth handlers
- `/api/auth/register` — Register user
- `/api/users` — Admin user management
- `/api/lines` and `/api/lines/[id]`
- `/api/lines/create-with-usage`, `/api/lines/[id]/usage`, `/api/lines/[id]/update-with-usage`
- `/api/tasks` and `/api/tasks/[id]`; `/api/tasks/available`
- `/api/inventory` and nested invoice routes
- `/api/drums` and `/api/drums/[id]`
- `/api/invoices`, `/api/invoices/stats`
- `/api/integrations/google-sheets/*`

Google Sheets automatic import on Dokploy: see [setup instructions](docs/google-sheet-auto-sync.md). Set `CRON_SECRET` in the Dokploy application environment before enabling the daily schedule.

User-facing routes enforce server-side auth with NextAuth; admin-only routes check `session.user.role`. The scheduled import endpoint uses `CRON_SECRET`.

## Deployment (Coolify)

Build command:

```bash
npm ci && npx prisma generate && npm run build
```

Start command:

```bash
npm start
```

Production database changes must be applied with the reviewed migration history:

```bash
npx prisma migrate deploy
```

Do not run `prisma db push` or `prisma db push --accept-data-loss` in production.

Required envs:

- `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
- Keep `EMAIL_PREFERENCE_SECRET` stable across deployments to preserve email unsubscribe links and hashed recipient preferences. If omitted, the app derives this key from `NEXTAUTH_SECRET`.
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_KEY`

Notes:

- Coolify sets `PORT`; Next.js reads it for `next start`.
- Point a health check to `/` or `/auth`.

## Notes

- Supabase has been removed. See `MIGRATION_GUIDE.md` for details.
