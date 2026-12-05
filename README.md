# Pulse

Pulse helps teams spot burnout early. Employees do a 20-second daily check-in (mood, energy, stress). Managers and leadership only ever see **anonymized team trends**, never individual answers.

Pulse was originally built at SpurHacks 2025 by Harmandeep Arneja and Harjot Thandi. See the [original pitch deck](docs/pulse-pitch-deck.pdf) (PDF, 23 slides).

## What works today

| Area | Status |
| --- | --- |
| Sign-in with Clerk, roles (Employee, Manager, Admin) | ✅ Done |
| Employee dashboard: daily check-in, 14-day stats, 30-day mood and stress chart | ✅ Done |
| Manager dashboard: team mood, stress, participation, burnout risk and suggested next steps | ✅ Done |
| Company overview for admins: every team at a glance, most at risk first | ✅ Done |
| Privacy rule: team numbers stay hidden until at least 3 people have checked in | ✅ Done |
| Slack check-ins: daily prompt, `/pulse` command, check-in form | ✅ Done |
| Daily burnout risk scoring per team, with suggested next steps | ✅ Done |
| Free deployment (Vercel + Neon) | 🚧 Next |
| Weekly email digests | 🗓️ Planned |

## Tech stack

- **Frontend:** React 18, Vite 8, Tailwind CSS, React Query, Recharts, Clerk (`@clerk/react`)
- **Backend:** Node.js 22, Express 5, Prisma, PostgreSQL, Zod validation, Clerk (`@clerk/express`)
- **Slack:** built into the API in HTTP mode (`@slack/web-api`), every request signature-checked
- **Testing:** Jest and Supertest (backend), Vitest and Testing Library (frontend), Playwright and axe (end to end)
- **CI:** GitHub Actions runs lint, unit, integration and end-to-end tests on every pull request

## Project structure

```
pulse/
├── frontend/          React app
│   └── src/
│       ├── pages/         One file per screen
│       ├── features/      Check-ins and analytics: API hooks, logic, components
│       ├── components/    Shared UI (ui/), charts, layout, route guards
│       └── testing/       Clerk stand-in used only by end-to-end tests
├── backend/           Express API
│   ├── src/
│   │   ├── routes/        HTTP endpoints (including Slack and the daily cron)
│   │   ├── services/      Business logic (aggregation, privacy, risk scoring, daily job)
│   │   ├── slack/         Slack message layouts and signature check
│   │   ├── middleware/    Auth, validation, error handling
│   │   └── config/        Environment validation
│   └── tests/             Unit tests, plus integration/ (real database)
├── api/               Vercel entry point: runs the backend as a function
├── prisma/            Database schema, demo seed, test fixtures
├── e2e/               Playwright end-to-end tests
└── docker/            Local database setup
```

## Getting started

### Prerequisites

- **Node.js 22.12 or newer** ([download](https://nodejs.org/))
- **Docker Desktop**, for the local database ([download](https://www.docker.com/products/docker-desktop/))
- A free **Clerk** account (see [Getting keys](#getting-keys))

### Setup

These commands work in Git Bash on Windows, or any terminal on macOS and Linux.

```bash
# 1. Install everything (one install covers frontend and backend)
npm install

# 2. Start Postgres in Docker
npm run docker:up

# 3. Create your local env files, then fill in the keys (see below)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Create the tables and load demo data
DATABASE_URL="postgresql://pulse_user:pulse_password@localhost:5432/pulse" npm run db:setup

# 5. Run the API and the frontend
npm run dev:backend    # http://localhost:3001
npm run dev:frontend   # http://localhost:3000 (in a second terminal)
```

To make yourself an admin, sign in once, then change your `role` to `ADMIN` in the `users` table (for example with `npx prisma studio`).

## Environment variables

Each service has its own `.env` file. **Never commit them.** Only the `.env.example` files belong in git.

### `backend/.env`

| Variable | Required | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string |
| `CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key (`pk_...`) |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key (`sk_...`). Keep it secret. |
| `FRONTEND_URL` | No | Origins allowed to call the API, comma-separated. Default `http://localhost:3000` |
| `PORT` | No | Default `3001` |
| `MIN_GROUP_SIZE` | No | Smallest group whose numbers are shown. Default and minimum `3` |
| `AUTH_MODE` | No | Leave unset. `test` is only for automated tests and is refused in production. |
| `SLACK_BOT_TOKEN` | No | Slack bot token (`xoxb-...`). Set it together with the signing secret to turn on Slack. |
| `SLACK_SIGNING_SECRET` | No | Slack signing secret, used to prove requests really come from Slack |
| `CRON_SECRET` | In production | At least 16 random characters. The scheduler must send it to run the daily job. |
| `CHECKIN_TIMEZONE` | No | Decides what "today" means for check-in prompts, e.g. `America/Toronto`. Default `UTC` |

The API checks these at startup and lists everything missing in one message.

### `frontend/.env`

| Variable | Required | What it is |
| --- | --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Yes | The same Clerk publishable key as the backend |
| `VITE_API_URL` | No | Leave unset. The app calls `/api` on its own domain; in development Vite forwards that to `localhost:3001`. |

Anything starting with `VITE_` is bundled into the public website, so never put a secret here.

## Getting keys

**Clerk (needed now)**
1. Sign up at [clerk.com](https://clerk.com) and create an application. Email and Google sign-in are fine.
2. Open **API Keys** and copy the **Publishable key** and **Secret key**.
3. Put both in `backend/.env`, and the publishable key in `frontend/.env`.

**Slack (optional)**

Slack calls Pulse over HTTPS, so it needs a public URL: your Vercel domain once deployed, or a free tunnel such as `cloudflared tunnel --url http://localhost:3001` while developing.

1. Open [`slack-manifest.yml`](slack-manifest.yml) and replace `YOUR-APP.vercel.app` with your domain.
2. Go to [api.slack.com/apps](https://api.slack.com/apps), then **Create New App** › **From an app manifest**, pick your workspace and paste the file. This sets up the `/pulse` command, the check-in form and the permissions in one go.
3. **Install to Workspace**, then copy **OAuth & Permissions** › **Bot User OAuth Token** into `SLACK_BOT_TOKEN`.
4. Copy **Basic Information** › **Signing Secret** into `SLACK_SIGNING_SECRET`.

People are matched to their Pulse account by work email, so their Slack email must be the one they sign in to Pulse with.

**Later, for deployment:** a free hosted Postgres database from [Neon](https://neon.tech).

## How burnout risk is scored

Once a day the scheduler calls `GET /api/cron/daily`. That job:

1. **Scores every team** from the last 14 days of check-ins. A team needs at least 3 respondents, or it isn't scored (the same privacy rule as the dashboards). Points add up to 0–100:

   | Signal | Max points | Zero points when | Full points when |
   | --- | --- | --- | --- |
   | Low mood | 40 | average mood is 7 or more | 3 or less |
   | High stress | 30 | average stress is 4 or less | 9 or more |
   | Falling mood (last week vs the week before) | 15 | no drop | a drop of 2 points |
   | Low participation | 15 | 70% or more answered | 20% or less |

   Levels: under 40 **Low**, 40–69 **Medium**, 70–84 **High**, 85+ **Critical**. Each clear warning sign comes with a suggested next step for the manager. Scores expire after 7 days.
2. **Links Slack accounts** to Pulse accounts by email.
3. **Sends a check-in prompt** in Slack to everyone who hasn't checked in today, on the organisation's check-in days (weekdays by default).

The rules are plain code in `backend/src/services/riskScoring.js`, so they're free to run, easy to explain and fully tested.

## Deploying (free)

`vercel.json` runs the whole app as one free Vercel project: the website as static files, the API as a single function under `/api`, and the daily job as a Vercel Cron. The database is a free Neon Postgres. A step-by-step guide comes with the deployment step.

## Testing

| Command | What it runs | Needs |
| --- | --- | --- |
| `npm test` | Backend and frontend unit tests | Nothing |
| `npm run lint` | ESLint on backend and frontend | Nothing |
| `npm run test:integration` | API tests against a real database | Postgres (`DATABASE_URL` pointing at `pulse_test`) |
| `npm run test:e2e` | Playwright: the real app in a real browser, desktop and phone sizes, including accessibility scans | Postgres (`pulse_e2e`) and `npx playwright install chromium` once |

The Docker database creates `pulse_test` and `pulse_e2e` the first time it starts. If you created the container before this was added, run `npm run docker:down`, then `docker volume rm pulse_postgres_data` (this deletes local data), then `npm run docker:up`. Both are wiped before every test, and the test runners refuse to use any database whose name doesn't end in `_test` or `_e2e`.

```bash
# Integration tests
DATABASE_URL="postgresql://pulse_user:pulse_password@localhost:5432/pulse_test" npx prisma db push
DATABASE_URL="postgresql://pulse_user:pulse_password@localhost:5432/pulse_test" npm run test:integration

# End-to-end tests (uses pulse_e2e by default)
DATABASE_URL="postgresql://pulse_user:pulse_password@localhost:5432/pulse_e2e" npx prisma db push
npx playwright install chromium
npm run test:e2e
```

End-to-end tests don't need Clerk keys: they run the frontend in `e2e` mode, which swaps Clerk for a small stand-in, and the API with `AUTH_MODE=test`. Everything else (API, database, privacy rules, charts) is the real thing.

## Contributing

- Branch from `develop` as `feature/<short-name>`.
- Open a pull request into `develop` and use **Squash and merge**.
- Releases go from `develop` into `main` with **Create a merge commit**.
- Both branches are protected: changes arrive only through pull requests, and CI must pass.

## License

[MIT](LICENSE) © 2025 Harmandeep Arneja
