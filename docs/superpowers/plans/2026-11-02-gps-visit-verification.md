# GPS Visit Verification and Daily Uniqueness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record at most one verified visit per user and place per Seoul calendar day, only when a fresh browser location is accurate enough and within 50 meters of the canonical place.

**Architecture:** The web obtains a fresh `GeolocationPosition` only after an explicit button press and sends the raw measurement to NestJS. The API independently validates measurement shape/freshness, calculates WGS84 distance against the canonical place, derives the visit date from server time in `Asia/Seoul`, and relies on a database unique constraint for concurrent daily deduplication. Accepted visits and rejected-attempt audit data are stored separately; exact audit coordinates expire after 30 days.

**Tech Stack:** NestJS 11, Next.js 16, TypeScript 5, Prisma, PostgreSQL 17, Vitest, Supertest, React Testing Library, TanStack Query

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- This plan starts only after social authentication and unified place identity plans are complete.
- Require an authenticated, active user and an active canonical internal place ID.
- Accept a visit only when calculated center-to-center distance is `<= 50` meters and reported horizontal accuracy is finite, positive, and `<= 50` meters.
- Require a fresh location measurement captured no more than 120 seconds before server receipt and no more than 10 seconds in the future, with future-skew failures reported separately.
- Derive `visitDate` from trusted server receipt time in `Asia/Seoul`, never from a client-supplied date.
- Enforce one accepted visit per `(userId, placeId, visitDate)` with a database unique constraint.
- Treat a repeated valid request for an already accepted day as a stable `ALREADY_VISITED_TODAY` result, not an extra visit or an unhandled conflict.
- Keep accepted visits immutable; corrections use an explicit invalidation state in a later administrator plan rather than row deletion.
- Retain exact submitted location measurements and rejected-attempt audit rows for 30 days, then delete or null exact coordinates while retaining only non-identifying aggregate reason counts.
- Never claim browser GPS proves physical presence against a determined location-spoofing attacker; this phase provides server validation, deduplication, rate limits, and audit signals only.
- Do not implement rankings, posts, rewards, photos, advanced device attestation, background tracking, or AWS infrastructure in this plan.

## Review Focus

- Multiple simultaneous valid requests: exactly one visit row and stable duplicate responses; Task 5 runs a real-PostgreSQL concurrency test.
- Seoul midnight and daylight-independent date boundaries: server instants immediately before/after midnight map to the correct day; Task 2 pins boundary tests.
- Inaccurate but nearby measurements: accuracy above 50 meters is rejected even when reported coordinates equal the place; Task 3 tests precedence.
- Place disabled between page load and button press: server rejects it without recording a visit; Task 5 tests current place state inside the transaction.
- Browser permission/timeout/unavailable errors: web shows distinct actionable messages and never submits invented coordinates; Task 7 tests all geolocation error codes.

---

### Task 1: Define Visit Contracts, Decisions, and Configuration

**Files:**
- Create: `packages/contracts/src/visits.ts`
- Create: `packages/contracts/src/visits.test.ts`
- Modify: `packages/contracts/src/index.ts`
- Create: `apps/api/src/visits/domain/visit.types.ts`
- Create: `apps/api/src/visits/config/visit-policy.config.ts`
- Create: `apps/api/src/visits/config/visit-policy.config.spec.ts`
- Modify: `apps/api/.env.example`

**Interfaces:**
- Consumes: authenticated user ID and canonical place ID
- Produces: `VisitRequest`, `VisitSuccess`, `VisitRejection`, `VisitDecision`, `VisitRejectionCode`, `VisitPolicy`, `loadVisitPolicy(env)`

- [ ] **Step 1: Write failing visit-contract tests**

Test runtime validation for finite WGS84 latitude/longitude, positive finite accuracy, integer epoch-millisecond `capturedAt`, required internal `placeId`, and rejection of client fields named `distanceMeters`, `visitDate`, `accepted`, or `userId`.

- [ ] **Step 2: Run contract tests to verify failure**

Run: `pnpm --filter @my-plan/contracts test -- visits.test.ts`

Expected: FAIL because visit contracts do not exist.

- [ ] **Step 3: Define decision contracts and stable error codes**

Define accepted response fields `visitId`, `placeId`, `visitDate`, `distanceMeters`, `visitedAt`, and `alreadyRecorded`. Define rejection codes: `LOCATION_INVALID`, `LOCATION_TOO_OLD`, `LOCATION_FROM_FUTURE`, `LOCATION_INACCURATE`, `OUTSIDE_VISIT_RADIUS`, `PLACE_NOT_ACTIVE`, `ALREADY_VISITED_TODAY`, `RATE_LIMITED`, and `VISIT_UNAVAILABLE`. Do not return stored submitted coordinates.

- [ ] **Step 4: Write failing policy-configuration tests**

Assert defaults `radiusMeters=50`, `maxAccuracyMeters=50`, `maxMeasurementAgeSeconds=120`, `maxFutureSkewSeconds=10`, `timezone='Asia/Seoul'`, and `preciseLocationRetentionDays=30`. Reject zero, negative, non-finite, excessively permissive, or invalid-timezone overrides.

- [ ] **Step 5: Implement visit policy loading**

Support named environment overrides for controlled testing and operational tuning, while keeping production bounds that prevent radius or accuracy from exceeding the documented maximum without a code review.

- [ ] **Step 6: Run contract and configuration tests**

Run: `pnpm --filter @my-plan/contracts test && pnpm --filter @my-plan/api test -- visit-policy.config.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/contracts apps/api/src/visits/config apps/api/src/visits/domain apps/api/.env.example
git commit -m "feat: define GPS visit policy and contracts"
```

### Task 2: Implement Geodesic Distance and Seoul Visit-Date Derivation

**Files:**
- Create: `apps/api/src/visits/domain/geo-distance.ts`
- Create: `apps/api/src/visits/domain/geo-distance.spec.ts`
- Create: `apps/api/src/visits/domain/visit-date.ts`
- Create: `apps/api/src/visits/domain/visit-date.spec.ts`

**Interfaces:**
- Consumes: validated `Coordinate`, trusted server `Date`, IANA timezone
- Produces: `distanceMeters(from, to): number`; `deriveVisitDate(receivedAt, timezone): string` returning `YYYY-MM-DD`

- [ ] **Step 1: Write failing distance tests**

Test identical points as zero, known short Seoul coordinates within a documented tolerance, antimeridian crossing, near-pole finite output, symmetry, and rejection of invalid/non-finite coordinates. Pin `50.0` meters as accepted by the later decision rule and any value above `50.0` as outside.

- [ ] **Step 2: Implement Haversine distance**

Use a documented Earth mean radius and return an unrounded numeric meter value for policy comparison. Round only response display values, never the acceptance comparison.

- [ ] **Step 3: Write failing date-boundary tests**

Test UTC instants mapping to `2026-11-02 23:59:59.999` and `2026-11-03 00:00:00.000` in `Asia/Seoul`, year/month transitions, invalid dates, and invalid timezone names. Assert the function is independent of the host process timezone.

- [ ] **Step 4: Implement timezone-safe visit-date derivation**

Use an IANA-timezone-aware API/library and return a date-only string. Do not mutate the input date or rely on `process.env.TZ`.

- [ ] **Step 5: Run domain tests**

Run: `pnpm --filter @my-plan/api test -- geo-distance.spec.ts visit-date.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/visits/domain
git commit -m "feat: add visit distance and date calculations"
```

### Task 3: Implement Pure Visit Eligibility Evaluation

**Files:**
- Create: `apps/api/src/visits/domain/evaluate-visit.ts`
- Create: `apps/api/src/visits/domain/evaluate-visit.spec.ts`

**Interfaces:**
- Consumes: `evaluateVisit(measurement, placeCoordinate, receivedAt, policy): VisitEligibility`
- Produces: accepted eligibility with exact calculated distance or one deterministic rejection code; no database or network access

- [ ] **Step 1: Write failing measurement-shape and freshness tests**

Test invalid coordinates, zero/negative/NaN/infinite accuracy, captured-at exactly 120 seconds old, older than 120 seconds, exactly 10 seconds future, more than 10 seconds future, and trusted `receivedAt` validation.

- [ ] **Step 2: Write failing accuracy and radius tests**

Test accuracy `50` accepted, `50.0001` rejected, distance exactly `50` accepted, distance above `50` rejected, inaccurate measurement at distance zero rejected as `LOCATION_INACCURATE`, and accurate measurement outside radius rejected as `OUTSIDE_VISIT_RADIUS`.

- [ ] **Step 3: Pin deterministic validation precedence**

Assert precedence: invalid shape → future/old timestamp → inaccurate measurement → outside radius → eligible. This ensures one stable user message for multi-failure requests.

- [ ] **Step 4: Implement pure eligibility evaluation**

Delegate distance calculation to Task 2 and include exact distance only for eligible or outside-radius internal decisions. Do not trust client distance, date, or acceptance fields.

- [ ] **Step 5: Run eligibility tests**

Run: `pnpm --filter @my-plan/api test -- evaluate-visit.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/visits/domain/evaluate-visit.ts apps/api/src/visits/domain/evaluate-visit.spec.ts
git commit -m "feat: evaluate GPS visit eligibility"
```

### Task 4: Add Accepted Visit and Rejected Attempt Persistence

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0005_visits/migration.sql`
- Create: `apps/api/src/visits/repositories/visit.repository.ts`
- Create: `apps/api/src/visits/repositories/prisma-visit.repository.ts`
- Create: `apps/api/src/visits/repositories/prisma-visit.repository.int-spec.ts`

**Interfaces:**
- Consumes: active `User`, active `Place`, eligibility result, server visit date
- Produces: `Visit`, `VisitAttempt`; `VisitRepository.createAccepted`; `findAcceptedForDay`; `recordRejectedAttempt`; `purgeExpiredPreciseLocations`

- [ ] **Step 1: Write failing repository integration tests**

Test accepted visit creation, uniqueness of `(userId, placeId, visitDate)`, different places on one day, same place on next day, immutable accepted timestamp/date, rejection audit independent of accepted uniqueness, and lookup by user/place/date.

- [ ] **Step 2: Run integration tests to verify failure**

Run: `pnpm --filter @my-plan/api test:int -- prisma-visit.repository.int-spec.ts`

Expected: FAIL because visit models do not exist.

- [ ] **Step 3: Add visit schema and constraints**

Add accepted visit fields: ID, user/place foreign keys, date-only visit date, server visited time, captured time, exact submitted latitude/longitude, reported accuracy, calculated distance, status, and precise-location expiry. Add attempt fields: user/place, rejection code, server/captured time, nullable exact coordinates/accuracy/distance, correlation ID, and expiry. Index accepted visits for later place/user aggregation.

- [ ] **Step 4: Implement repository and retention mutation**

Create accepted visits transactionally, classify unique conflicts as already visited, store rejected attempts best-effort without changing the decision, and implement purge that nulls/deletes precise coordinate fields older than expiry while preserving aggregate-safe reason/date data.

- [ ] **Step 5: Apply migration and run integration tests**

Run: `pnpm db:up && pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test:int -- prisma-visit.repository.int-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/visits/repositories
git commit -m "feat: persist verified visits and rejection audits"
```

### Task 5: Implement Transactional Visit Recording and Concurrency Safety

**Files:**
- Create: `apps/api/src/visits/services/visit.service.ts`
- Create: `apps/api/src/visits/services/visit.service.spec.ts`
- Create: `apps/api/src/visits/services/visit.service.int-spec.ts`

**Interfaces:**
- Consumes: authenticated user ID, internal place ID, measurement, trusted clock, `PlaceRepository`, `VisitRepository`
- Produces: `VisitService.recordVisit(input): Promise<VisitDecision>`; `VisitService.getTodayStatus(userId, placeId, now): Promise<TodayVisitStatus>`

- [ ] **Step 1: Write failing service unit tests**

Test active place success, inactive/missing place rejection, pure evaluator rejection auditing, duplicate-day stable decision, next-day success, repository outage mapping, no audit failure overriding a rejection response, and server clock/date use rather than client date.

- [ ] **Step 2: Implement visit orchestration**

Load current place coordinates/status, evaluate measurement, derive Seoul date, and insert accepted visit. Convert a database unique conflict into `ALREADY_VISITED_TODAY` with the existing visit ID/date but no submitted coordinates. Record rejected attempts using a sanitized correlation ID.

- [ ] **Step 3: Write failing real-database concurrency tests**

Issue at least 20 simultaneous valid requests for one user/place/day. Assert one accepted row, one response with `alreadyRecorded=false`, 19 stable duplicate responses, no 500 errors, and no duplicate counter side effects. Repeat for two users and confirm each receives one visit.

- [ ] **Step 4: Test place-state race**

Deactivate the place between initial request setup and transactional lookup. Assert no accepted visit is created and the decision is `PLACE_NOT_ACTIVE`.

- [ ] **Step 5: Implement conflict-safe transaction boundaries**

Treat the unique constraint as the final authority. Do not rely on a check-then-insert lock alone. Ensure downstream event/counter hooks, when later added, run only for the transaction that inserted the accepted visit.

- [ ] **Step 6: Run unit and integration tests**

Run: `pnpm --filter @my-plan/api test -- visit.service.spec.ts && pnpm --filter @my-plan/api test:int -- visit.service.int-spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/visits/services
git commit -m "feat: record one verified visit per day"
```

### Task 6: Expose Protected Visit and Today-Status APIs

**Files:**
- Create: `apps/api/src/visits/visits.module.ts`
- Create: `apps/api/src/visits/http/create-visit.dto.ts`
- Create: `apps/api/src/visits/http/visits.controller.ts`
- Create: `apps/api/src/visits/http/visits.controller.e2e-spec.ts`
- Create: `apps/api/src/visits/http/visit-rate-limit.guard.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: access-token guard, allowed-origin guard, `VisitService`
- Produces: `POST /api/places/:placeId/visits`; `GET /api/places/:placeId/visits/today`

- [ ] **Step 1: Write failing authentication and validation E2E tests**

Test unauthenticated request, disabled/deleted user, invalid place ID, malformed coordinates/accuracy/timestamp, forbidden client-owned fields, wrong Origin, valid visit, duplicate visit, inactive place, and response bodies containing no submitted coordinates.

- [ ] **Step 2: Write failing rate-limit tests**

Test per-user and per-IP short-window thresholds, separate read/write limits, stable 429 with retry metadata, no accepted-visit creation for throttled requests, and no coordinate values in rate-limit keys or logs.

- [ ] **Step 3: Implement controllers and guards**

Require access authentication and allowed Origin for POST. Bind user ID exclusively from the authenticated principal. Pass a server-captured receipt time to the service. Map every decision to a documented HTTP status while keeping duplicate visits idempotent and non-500.

- [ ] **Step 4: Implement today-status response**

Return whether the authenticated user has an accepted visit for the current Seoul day, its visit ID/time when present, and policy display values needed by the web. Do not expose any other user's status.

- [ ] **Step 5: Run visit E2E tests**

Run: `pnpm --filter @my-plan/api test:e2e -- visits.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/visits apps/api/src/app.module.ts
git commit -m "feat: expose protected visit verification API"
```

### Task 7: Add the Web Visit Button and Geolocation Experience

**Files:**
- Create: `apps/web/src/features/visits/api/visitApi.ts`
- Create: `apps/web/src/features/visits/api/visitApi.test.ts`
- Create: `apps/web/src/features/visits/services/getFreshPosition.ts`
- Create: `apps/web/src/features/visits/services/getFreshPosition.test.ts`
- Create: `apps/web/src/features/visits/hooks/useVisitPlace.ts`
- Create: `apps/web/src/features/visits/components/VisitButton.tsx`
- Create: `apps/web/src/features/visits/components/VisitButton.test.tsx`
- Create: `apps/web/src/features/visits/components/VisitResult.tsx`
- Modify: place-detail component created by the unified-place plan
- Modify: `apps/web/src/lib/queryKeys.ts`

**Interfaces:**
- Consumes: internal place ID, browser Geolocation API, visit/today APIs
- Produces: `getFreshPosition(): Promise<LocationMeasurement>`; accessible visit button, progress, accepted/duplicate/rejection feedback, and same-day disabled state

- [ ] **Step 1: Write failing geolocation-service tests**

Mock `navigator.geolocation.getCurrentPosition`. Assert options `{ enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }`, mapping of coordinates/accuracy/timestamp, and separate errors for permission denied, position unavailable, timeout, unsupported browser, malformed success, and component unmount cancellation behavior.

- [ ] **Step 2: Implement fresh-position acquisition**

Request location only after explicit user action. Never fall back to stored position, route origin, map center, or the existing calibrated marker. Return the original measurement values for server verification.

- [ ] **Step 3: Write failing API-client and button tests**

Test credentialed POST, no user/distance/date fields, double-click suppression, loading announcement, login-required state, success, already-visited state, inaccurate/old/future/outside messages, inactive place, rate limit, network retry guidance, and absence of raw coordinates in rendered errors or analytics.

- [ ] **Step 4: Implement visit mutation and feedback UI**

Fetch today's status on place detail, disable the button after a confirmed visit, keep it retryable after permission/network/policy rejection, invalidate today/place/user-stat query keys after a newly accepted visit, and distinguish duplicate success from a new count increase.

- [ ] **Step 5: Add accessibility and privacy behavior**

Use an `aria-live` result region, maintain focus after completion, explain why location is requested before the browser prompt, and avoid persisting submitted coordinates in Zustand, local storage, query cache beyond the request, or analytics.

- [ ] **Step 6: Run web tests and build**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/features/visits apps/web/src/lib/queryKeys.ts
git commit -m "feat: add verified place visit experience"
```

### Task 8: Add Precise-Location Retention, Audit Metrics, and Field Validation

**Files:**
- Create: `apps/api/src/visits/services/visit-retention.service.ts`
- Create: `apps/api/src/visits/services/visit-retention.service.spec.ts`
- Create: `apps/api/src/visits/jobs/purge-visit-locations.job.ts`
- Create: `apps/api/src/visits/jobs/purge-visit-locations.job.int-spec.ts`
- Create: `docs/development/visit-verification.md`
- Create: `docs/operations/visit-location-retention.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: visit repository and 30-day retention policy
- Produces: idempotent daily purge job; sanitized visit-decision metrics; field-test checklist; retention and incident runbook

- [ ] **Step 1: Write failing retention tests**

Test exact 30-day cutoff, rows just before/after cutoff, repeated purge idempotence, accepted and rejected rows, partial batch continuation, DB failure retryability, and preservation of aggregate-safe visit/reason/date fields.

- [ ] **Step 2: Implement bounded purge batches**

Run a daily job that processes deterministic batches, nulls/deletes precise measurements after expiry, records counts only, and can resume safely. Add a manual CLI entry point for local and operational verification.

- [ ] **Step 3: Add privacy-safe metrics and logs**

Count accepted, duplicate, rejection reason, rate limit, API latency, location accuracy buckets, and distance buckets. Never label or log user ID, place ID, exact coordinate, address, nickname, provider token, or raw request body.

- [ ] **Step 4: Document visit verification behavior**

Record the exact policy, server-authoritative date, validation precedence, browser GPS limitations, error copy, rate limits, duplicate semantics, coordinate retention, and how future rankings consume only accepted visits.

- [ ] **Step 5: Perform a physical-device field matrix**

Test at known places on Android Chrome and iOS Safari: inside/outside 50m, open sky, dense buildings, indoor location, permission denial, slow fix, repeated click, Seoul midnight boundary with controlled server clock, and network loss. Record sanitized results and propose policy changes through configuration review rather than ad hoc code edits.

- [ ] **Step 6: Run the full quality gate**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace passes.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/visits docs README.md
git commit -m "docs: add GPS visit verification operations"
```
