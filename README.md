# Ad Studio

Turn one product photo into finished ads. Describe a scene, generate variations, refine them in chat, add a headline, and export for each format.

## Stack

Next.js (App Router), Clerk, Prisma with PostgreSQL, Cloudinary, OpenAI.

## Requirements

- Node.js 24.11 or newer
- Docker, for the integration tests and the optional local database
- A Clerk application with Organizations enabled and membership required
- A PostgreSQL database: Prisma Postgres, or the local `dev-db` from `docker compose up -d`
- A Cloudinary account, with an API key that may upload and delete
- An OpenAI API key with prepaid balance, or `IMAGE_PROVIDER=fake` for free stand-in images

Paid plans also need Clerk Billing for organizations, with monthly plans whose slugs are `pro` and `team`. Their credits are set in `src/config/plans.ts`.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run db:deploy
npm run dev
```

## Checks

```bash
npm run db:test   # start and migrate the disposable test database
npm run check     # lint, types and tests
npm run build
```

GitHub runs the same checks for every pull request and on `main` (`.github/workflows/checks.yml`). The integration tests use a real PostgreSQL, and the tests of outside services talk to a small local server through the real SDKs, so none of them needs a key.

## Before going live

- Set `DATABASE_URL` to the pooled address and `DIRECT_DATABASE_URL` to the direct one, which migrations need. Vercel's Neon integration sets both by itself
- Keep the server next to the database: `regions` in `vercel.json`
- Use live Clerk keys, which need a domain you own. With test keys the public site keeps paid plans closed, because a made-up card would pay for them
- Set `APP_URL` to the public address. Links in invitation emails lead there
- Send Clerk webhooks for `subscription.*`, `subscriptionItem.*` and `paymentAttempt.*` to `/api/webhooks/clerk`
- On Vercel, `vercel.json` migrates the production database before each production build and runs the cleanup every day. Set `CRON_SECRET` there. On another host, run `npm run db:deploy` before a release and call `/api/cron/cleanup` once a day with `Authorization: Bearer <CRON_SECRET>`
- Give the host at least 300 seconds per request: images are made after the response
- Replace the drafts at `/privacy` and `/terms`

## Where code goes

| Folder | Holds |
|---|---|
| `src/app` | Routes only: pages, layouts, loading and error states |
| `src/features/<name>` | Interface and server actions for one feature |
| `src/components` | Interface shared by several features |
| `src/server/<domain>` | Business rules and data access, never sent to the browser |
| `src/config` | Product limits and settings shared by browser and server |
| `prisma` | Database schema and migrations |
| `tests` | Unit and integration tests |

Each outside service has one owner: `src/server/db` for the database, `src/server/storage` for Cloudinary, `src/server/generation` for OpenAI, `src/server/billing` for plans, `src/server/credits` for balances, `src/server/config/env.ts` for environment variables. Server actions go through `src/server/actions/run-action.ts`, which checks the session, the input and the rate limit. Lint fails when other code goes around them.
