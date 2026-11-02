# pnpm Monorepo Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the existing Next.js map experience while converting the repository to a pnpm workspace with `apps/web`, a testable NestJS API in `apps/api`, shared contracts, and local PostgreSQL/Prisma infrastructure.

**Architecture:** The repository becomes a TypeScript monorepo managed by one pnpm lockfile. The existing web application moves without behavioral changes; the new API starts as a modular NestJS application exposing health and database readiness boundaries; shared wire types live in a dependency-light package consumed by both apps. PostgreSQL runs in Docker Compose for local development while web and API run as host processes.

**Tech Stack:** Node.js 20, pnpm 10, Next.js 16, React 19, NestJS 11, TypeScript 5, Vitest 4, Prisma, PostgreSQL 17, Docker Compose

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- Keep existing Naver Maps and TMAP behavior unchanged during the repository move.
- Use one root `pnpm-lock.yaml`; remove `yarn.lock` and `.yarnrc` only after a successful pnpm install.
- Pin the package manager through the root `packageManager` field as `pnpm@10` using the exact version generated during implementation.
- Keep `apps/web`, `apps/api`, and `packages/contracts` independently lintable, testable, and buildable through `pnpm --filter`.
- Run Next.js on `localhost:3000`, NestJS on `localhost:4000`, and PostgreSQL on `localhost:5432` in local development.
- Run only PostgreSQL in Docker during normal local development.
- Do not add authentication, visit, ranking, post, Redis, S3, or AWS implementation in this plan.
- Preserve all existing user changes and do not rewrite unrelated files while moving the application.

## Review Focus

- Environment lookup after moving the web app: `apps/web` must still load the existing local variables without committing `.env`; Task 2 verifies documented placement and a development build.
- PWA output paths after nesting: generated service-worker files must remain under `apps/web/public` rather than the repository root; Task 2 verifies build output.
- TypeScript aliases after nesting: every existing `@/` import must resolve against `apps/web/src`; Task 2 runs type-aware build and tests.
- Workspace dependency isolation: web and API must not rely on undeclared root-hoisted dependencies; Tasks 2–4 run filtered builds from a clean pnpm install.
- Database unavailable at API startup: `/health/live` must remain healthy while `/health/ready` reports unavailable without crashing the process; Task 5 tests both states.

---

### Task 1: Capture the Existing Web Baseline

**Files:**
- Create: `docs/development/monorepo-migration-baseline.md`
- Modify: none
- Test: existing tests under `src/**/*.test.ts`

**Interfaces:**
- Consumes: current root Next.js application and Yarn 1 installation
- Produces: a written baseline containing exact commands, pass/fail results, and any pre-existing warnings that Tasks 2–6 must preserve or improve

- [ ] **Step 1: Record repository and runtime state**

Run: `git status --short && node --version && yarn --version`

Expected: current user changes are listed without modification; Node reports `v20.19.4` or the active Node 20 patch; Yarn reports `1.22.22`.

- [ ] **Step 2: Run the existing unit tests**

Run: `yarn vitest run`

Expected: record the exact passed/failed test count and any pre-existing failures in `docs/development/monorepo-migration-baseline.md`.

- [ ] **Step 3: Run the existing lint**

Run: `yarn lint`

Expected: record exit code and every pre-existing warning or error in the baseline document.

- [ ] **Step 4: Run the existing production build**

Run: `yarn build`

Expected: record exit code, generated route list, and every pre-existing warning or error in the baseline document.

- [ ] **Step 5: Write the baseline document**

Document the date, commit SHA, dirty files, runtime versions, all three commands, their outcomes, and the rule that migration-created regressions must be fixed while pre-existing failures are not silently erased.

- [ ] **Step 6: Commit**

```bash
git add docs/development/monorepo-migration-baseline.md docs/superpowers/specs/2026-11-02-visit-records-platform-design.md docs/superpowers/plans/2026-11-02-pnpm-monorepo-foundation.md
git commit -m "docs: define visit platform and monorepo migration"
```

### Task 2: Convert the Existing Next.js App to a pnpm Workspace

**Files:**
- Create: `pnpm-workspace.yaml`
- Create: root `package.json`
- Create: `apps/web/package.json`
- Move: `src/` → `apps/web/src/`
- Move: `public/` → `apps/web/public/`
- Move: `next.config.ts` → `apps/web/next.config.ts`
- Move: `next-env.d.ts` → `apps/web/next-env.d.ts`
- Move: `tsconfig.json` → `apps/web/tsconfig.json`
- Move: `vitest.config.ts` → `apps/web/vitest.config.ts`
- Move: `eslint.config.mjs` → `apps/web/eslint.config.mjs`
- Move: `tailwind.config.js` → `apps/web/tailwind.config.js`
- Move: `postcss.config.js` → `apps/web/postcss.config.js`
- Move: `global.d.ts` → `apps/web/global.d.ts`
- Delete: `.yarnrc`
- Delete: `yarn.lock`
- Create: `pnpm-lock.yaml`
- Modify: `.gitignore`
- Modify: `README.md`
- Test: `apps/web/src/**/*.test.ts`

**Interfaces:**
- Consumes: Task 1 baseline and current root web package metadata
- Produces: workspace package `@my-plan/web` with scripts `dev`, `build`, `lint`, `test`, and `typecheck`; root scripts with the same names delegated through `pnpm --filter @my-plan/web`

- [ ] **Step 1: Enable and pin pnpm 10**

Run: `corepack enable && corepack prepare pnpm@10 --activate && pnpm --version`

Expected: an exact pnpm 10 version is printed; use that full value in root `packageManager`.

- [ ] **Step 2: Add the workspace manifest and root package metadata**

Create `pnpm-workspace.yaml` with packages `apps/*` and `packages/*`. Replace the root package manifest with a private orchestration package that declares Node `>=20 <21`, pins the exact pnpm version, and delegates `dev:web`, `build`, `lint`, `test`, and `typecheck` to `@my-plan/web`.

- [ ] **Step 3: Move the web application with Git-aware moves**

Move the listed source, public, and configuration paths into `apps/web` without editing application behavior. Keep `.env` at the repository root during the move, copy its variable names—not values—to a later `.env.example`, and document that local web variables belong in `apps/web/.env.local` after migration.

- [ ] **Step 4: Create `apps/web/package.json`**

Name the package `@my-plan/web`, preserve all current runtime and development dependencies, add `test: "vitest run"` and `typecheck: "tsc --noEmit"`, and retain `build: "next build --webpack"`.

- [ ] **Step 5: Adjust nested configuration paths**

Keep `@/*` mapped to `./src/*`, make Tailwind scan `./src/**/*.{js,ts,jsx,tsx,mdx}`, and set the PWA destination to the web package's `public` directory. Ensure Next output tracing points at the repository root using a path derived from `apps/web/next.config.ts`, not `process.cwd()`.

- [ ] **Step 6: Install with pnpm and remove Yarn metadata**

Run: `pnpm install`

Expected: `pnpm-lock.yaml` is created and workspace packages resolve. Only after success, remove `yarn.lock` and `.yarnrc`.

- [ ] **Step 7: Verify existing tests and aliases**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck`

Expected: outcomes are no worse than the Task 1 baseline; `@/` imports resolve from `apps/web/src`.

- [ ] **Step 8: Verify lint and production build**

Run: `pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: outcomes are no worse than the baseline; `.next` is created under `apps/web`; PWA artifacts are emitted under `apps/web/public`; no output appears in the old root paths.

- [ ] **Step 9: Verify the development server smoke path**

Run: `pnpm --filter @my-plan/web dev`

Expected: server listens on port 3000 and `/`, `/route`, and `/test` return without module-resolution errors; stop the server after the check.

- [ ] **Step 10: Document pnpm rationale and web commands**

Update `README.md` with the new tree, Corepack setup, install and filtered commands, `.env.local` location, and the recorded reasons for pnpm: workspace filtering, one lockfile, content-addressed storage, stricter dependency declarations, reproducible CI, and lower duplicate installation.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "chore: migrate web app to pnpm workspace"
```

### Task 3: Add the Shared Contracts Package

**Files:**
- Create: `packages/contracts/package.json`
- Create: `packages/contracts/tsconfig.json`
- Create: `packages/contracts/src/index.ts`
- Create: `packages/contracts/src/health.ts`
- Create: `packages/contracts/src/health.test.ts`
- Modify: root `package.json`

**Interfaces:**
- Consumes: pnpm workspace from Task 2
- Produces: package `@my-plan/contracts`; type `HealthStatus = 'ok' | 'unavailable'`; interfaces `LiveHealthResponse` and `ReadyHealthResponse`; function `isHealthStatus(value: unknown): value is HealthStatus`

- [ ] **Step 1: Write the failing contracts test**

Create tests named `accepts_supported_health_statuses` and `rejects_unknown_health_statuses`. Assert that `isHealthStatus('ok')` and `isHealthStatus('unavailable')` are true, while `isHealthStatus('degraded')`, `null`, and `1` are false.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @my-plan/contracts test`

Expected: FAIL because the package or `isHealthStatus` does not exist.

- [ ] **Step 3: Create the contracts package and public health interfaces**

Define `LiveHealthResponse` as `{ status: 'ok'; service: 'api' }`. Define `ReadyHealthResponse` as `{ status: HealthStatus; checks: { database: HealthStatus } }`. Export those types and `isHealthStatus` from `src/index.ts`. Keep the package free of NestJS, Next.js, React, Prisma, and Node-only dependencies.

- [ ] **Step 4: Run package tests and typecheck**

Run: `pnpm --filter @my-plan/contracts test && pnpm --filter @my-plan/contracts typecheck`

Expected: PASS.

- [ ] **Step 5: Run workspace verification**

Run: `pnpm test && pnpm typecheck`

Expected: web and contracts checks run from the root without cross-package dependency errors.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts package.json pnpm-lock.yaml
git commit -m "feat: add shared API contracts package"
```

### Task 4: Add the NestJS API and Liveness Endpoint

**Files:**
- Create: `apps/api/package.json`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/tsconfig.build.json`
- Create: `apps/api/nest-cli.json`
- Create: `apps/api/eslint.config.mjs`
- Create: `apps/api/src/main.ts`
- Create: `apps/api/src/app.module.ts`
- Create: `apps/api/src/health/health.module.ts`
- Create: `apps/api/src/health/health.controller.ts`
- Create: `apps/api/src/health/health.controller.spec.ts`
- Modify: root `package.json`

**Interfaces:**
- Consumes: `LiveHealthResponse` from `@my-plan/contracts`
- Produces: package `@my-plan/api`; `GET /health/live` returning `{ status: 'ok', service: 'api' }`; API process listening on `PORT` or 4000 with global prefix `api` disabled for health paths and enabled as `/api` for future feature modules

- [ ] **Step 1: Write the failing liveness test**

Create `returns_api_liveness` using Nest's testing module and Supertest. Assert `GET /health/live` returns HTTP 200 and exactly `{ status: 'ok', service: 'api' }`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @my-plan/api test -- health.controller.spec.ts`

Expected: FAIL because the API package or health controller does not exist.

- [ ] **Step 3: Create the minimal NestJS application**

Create `AppModule`, `HealthModule`, and `HealthController`. Implement `HealthController.live(): LiveHealthResponse`. Configure `main.ts` to listen on `Number(process.env.PORT ?? 4000)`, enable shutdown hooks, validation pipe defaults for future DTOs, and CORS from `FRONTEND_URL` with credentials.

- [ ] **Step 4: Run API test, typecheck, lint, and build**

Run: `pnpm --filter @my-plan/api test && pnpm --filter @my-plan/api typecheck && pnpm --filter @my-plan/api lint && pnpm --filter @my-plan/api build`

Expected: PASS; compiled output is under `apps/api/dist`.

- [ ] **Step 5: Smoke-test the running API**

Run: `pnpm --filter @my-plan/api dev`

Expected: API listens on port 4000; `curl -i http://localhost:4000/health/live` returns HTTP 200 and the exact liveness body; stop the server after the check.

- [ ] **Step 6: Add root orchestration scripts**

Add `dev:api`, `build:api`, and aggregate recursive `build`, `lint`, `test`, and `typecheck` scripts. Add a `dev` script that runs web and API in parallel using pnpm recursive execution without adding an application runtime dependency.

- [ ] **Step 7: Commit**

```bash
git add apps/api package.json pnpm-lock.yaml
git commit -m "feat: add NestJS API with liveness check"
```

### Task 5: Add Local PostgreSQL, Prisma, and Readiness

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `apps/api/.env.example`
- Create: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0001_initial/migration.sql`
- Create: `apps/api/src/database/database.module.ts`
- Create: `apps/api/src/database/prisma.service.ts`
- Create: `apps/api/src/health/health.service.ts`
- Create: `apps/api/src/health/health.service.spec.ts`
- Modify: `apps/api/src/health/health.controller.ts`
- Modify: `apps/api/src/health/health.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Modify: `apps/api/package.json`
- Modify: root `package.json`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `ReadyHealthResponse` from `@my-plan/contracts`
- Produces: `PrismaService extends PrismaClient`; `HealthService.ready(): Promise<ReadyHealthResponse>`; `GET /health/ready` returning HTTP 200 with `ok` when `SELECT 1` succeeds and HTTP 503 with `unavailable` when it fails; local PostgreSQL service named `postgres`

- [ ] **Step 1: Write failing readiness service tests**

Create `returns_ready_when_database_query_succeeds` and `returns_unavailable_when_database_query_fails`. Mock only `PrismaService.$queryRawUnsafe`; assert exact `ReadyHealthResponse` bodies for success and rejection.

- [ ] **Step 2: Run the readiness tests to verify they fail**

Run: `pnpm --filter @my-plan/api test -- health.service.spec.ts`

Expected: FAIL because `HealthService` and `PrismaService` do not exist.

- [ ] **Step 3: Add Docker Compose PostgreSQL**

Define PostgreSQL 17 with database `my_plan`, user `my_plan`, a development-only password supplied by `.env`, host port 5432, named volume `postgres_data`, and `pg_isready` health check. Do not place production credentials or AWS configuration in Compose.

- [ ] **Step 4: Add the initial Prisma schema and generated client workflow**

Configure PostgreSQL through `DATABASE_URL`, add only a migration sentinel model named `SystemMetadata` with `key String @id`, `value String`, and `updatedAt DateTime @updatedAt`, and add scripts `db:generate`, `db:migrate`, `db:status`, and `db:studio` to `@my-plan/api`. Domain tables belong to later feature plans.

- [ ] **Step 5: Implement database and readiness services**

Implement lifecycle connection cleanup in `PrismaService`. Implement `HealthService.ready()` using `SELECT 1`; map success to `{ status: 'ok', checks: { database: 'ok' } }` and failure to `{ status: 'unavailable', checks: { database: 'unavailable' } }` without terminating the process.

- [ ] **Step 6: Expose readiness with the correct status code**

Add `GET /health/ready`. Return HTTP 200 for `ok` and throw an HTTP 503 response carrying the exact unavailable body for `unavailable`. Keep `/health/live` independent of Prisma.

- [ ] **Step 7: Run unit tests without a database**

Run: `pnpm --filter @my-plan/api test && pnpm --filter @my-plan/api typecheck`

Expected: PASS even when PostgreSQL is stopped.

- [ ] **Step 8: Start PostgreSQL and apply the migration**

Run: `docker compose up -d postgres && pnpm --filter @my-plan/api db:generate && pnpm --filter @my-plan/api db:migrate`

Expected: container becomes healthy and migration `0001_initial` is applied once.

- [ ] **Step 9: Verify live and ready endpoints with PostgreSQL running**

Run the API, then request `/health/live` and `/health/ready`.

Expected: both return HTTP 200; readiness returns `{ "status": "ok", "checks": { "database": "ok" } }`.

- [ ] **Step 10: Verify database-unavailable behavior**

Stop only the PostgreSQL container while leaving the API running, then request both health endpoints.

Expected: liveness remains HTTP 200; readiness returns HTTP 503 with `{ "status": "unavailable", "checks": { "database": "unavailable" } }`; API process remains running.

- [ ] **Step 11: Commit**

```bash
git add docker-compose.yml .env.example apps/api .gitignore package.json pnpm-lock.yaml
git commit -m "feat: add local PostgreSQL and API readiness"
```

### Task 6: Finish Developer Workflow and Migration Documentation

**Files:**
- Create: `docs/development/local-development.md`
- Create: `docs/development/pnpm-migration.md`
- Modify: `README.md`
- Modify: root `package.json`
- Test: all workspace tests

**Interfaces:**
- Consumes: all preceding tasks
- Produces: documented commands `pnpm dev`, `pnpm dev:web`, `pnpm dev:api`, `pnpm db:up`, `pnpm db:down`, `pnpm build`, `pnpm lint`, `pnpm test`, and `pnpm typecheck`; a clean reproducible install path for a new contributor

- [ ] **Step 1: Add database lifecycle scripts**

Add root scripts `db:up` as `docker compose up -d postgres`, `db:down` as `docker compose down`, `db:logs` as `docker compose logs -f postgres`, and filtered Prisma delegations. Do not make `db:down` delete the named volume.

- [ ] **Step 2: Write local development documentation**

Document prerequisites, Corepack activation, `pnpm install`, environment file locations, database startup, migration, combined development startup, health endpoints, test/build commands, and safe shutdown. Explain that `.env.example` values are development placeholders only.

- [ ] **Step 3: Write the pnpm decision record**

Document why pnpm replaced Yarn 1, the workspace/filter model, one-lockfile policy, stricter dependency isolation, content-addressed store benefits, CI implications, known migration risks, and the rollback boundary at the Task 1 baseline commit.

- [ ] **Step 4: Test a clean reproducible install**

Using a temporary checkout or isolated worktree, run `corepack pnpm install --frozen-lockfile` without reusing the repository's existing `node_modules`.

Expected: install succeeds using only committed manifests and `pnpm-lock.yaml`.

- [ ] **Step 5: Run the full quality gate**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace package passes; existing web results are no worse than the Task 1 baseline.

- [ ] **Step 6: Run the complete local smoke test**

Run PostgreSQL, web, and API; load the existing home and route screens; request both health endpoints.

Expected: existing map flow loads as before, web listens on 3000, API listens on 4000, and both health endpoints report healthy.

- [ ] **Step 7: Verify the worktree contains no generated secrets or build output**

Run: `git status --short --ignored`

Expected: `.env`, `.env.local`, `node_modules`, `.next`, `dist`, Prisma generated output, and PostgreSQL volume data are ignored; no secret value is staged.

- [ ] **Step 8: Commit**

```bash
git add README.md docs/development package.json pnpm-lock.yaml
git commit -m "docs: add pnpm monorepo development workflow"
```

## Follow-up Plans

After this foundation is merged and verified, create separate implementation plans in this order:

1. Social authentication and user privacy lifecycle
2. TMAP search proxy and unified place identity
3. GPS visit verification and daily uniqueness
4. Cumulative rankings and user statistics
5. Current-owner posts, verified visit records, and moderation
6. AWS Lightsail/RDS deployment and operations
