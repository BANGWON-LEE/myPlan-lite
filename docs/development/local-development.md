# Local development

## Prerequisites

- Node.js 20
- Corepack and pnpm 10.20.0
- Docker with Docker Compose

Enable Corepack and install the workspace dependencies:

```bash
corepack enable
pnpm install --frozen-lockfile
```

## Environment

Copy the committed development templates. Their values are placeholders for
local use only and must not be reused in production.

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

Keep real credentials in ignored environment files. Never commit `.env` or
`apps/api/.env`.

## Database

Start PostgreSQL, generate Prisma Client, and apply committed migrations:

```bash
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm db:status
```

`pnpm db:down` stops PostgreSQL without deleting the named data volume.
Use `pnpm db:logs` to follow PostgreSQL logs.

## Applications

Start the web app and API together:

```bash
pnpm dev
```

The web app listens on `http://localhost:3000` and the API on
`http://localhost:4000`. They can also be started independently with
`pnpm dev:web` and `pnpm dev:api`.

Health endpoints:

- `GET http://localhost:4000/health/live` checks only the API process.
- `GET http://localhost:4000/health/ready` checks PostgreSQL connectivity.

## Quality checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Stop application processes with `Ctrl-C`, then stop PostgreSQL with
`pnpm db:down`.

## Google web session

Set `AUTH_ACCESS_TOKEN_SECRET` in `apps/api/.env` to a random base64url key of
at least 32 bytes and restart the API. To generate a key locally, run
`node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
Use the same configured frontend origin for the OAuth return destination and
credentialed session requests. Production deployments use HTTPS and same-site
web and API hosts for the refresh cookie.

Google redirects back to the home page. The browser exchanges a short-lived
HttpOnly cookie for an access token kept in memory. Reload the home page to
confirm that the refresh cookie restores the session. Select **로그아웃** to
revoke the session and remove its cookie.
