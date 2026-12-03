# Cumulative Rankings and User Statistics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Derive deterministic all-time place leaderboards, the current `아지트 주인`, and privacy-safe user visit statistics exclusively from accepted visits.

**Architecture:** PostgreSQL accepted visits remain the source of truth. The first release calculates indexed SQL read models on demand rather than maintaining counters in Redis or mutable aggregate tables; query services project private/deleted identities before data reaches controllers. Stable cursor pagination and deterministic tie-breaking make leaderboard results repeatable, while an explicit invalidation interface leaves room for future materialized aggregates when measurements justify them.

**Tech Stack:** NestJS 11, Next.js 16, TypeScript 5, Prisma with parameterized SQL read queries, PostgreSQL 17 window functions, Vitest, Supertest, React Testing Library, TanStack Query

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- This plan starts only after authentication, unified place identity, and GPS visit verification plans are complete.
- Count only accepted, non-invalidated visits; rejected attempts never affect statistics.
- Use service-lifetime cumulative visit counts; do not add monthly, rolling, seasonal, or manually boosted rankings.
- Determine a place's current owner by visit count descending, latest accepted visit time descending, current-count reached time ascending where still distinguishable, then internal user ID ascending as the final stable tie-breaker.
- Private active users remain eligible for ranking and ownership but project as `비공개 사용자` with no image or user/profile link.
- Deleted, disabled, or administratively disqualified users are not eligible for visible ranking or ownership. Their anonymized accepted visits remain included in place total-visit counts.
- Never expose internal user IDs, deleted-subject identifiers, email addresses, provider identities, precise coordinates, rejected attempts, or visit audit data in ranking responses.
- Return the current authenticated user's own rank privately even when their public profile is private.
- Keep accepted visits as the rebuildable source of truth; do not introduce Redis or write-time counters until query evidence requires them.
- Do not implement owner/visitor posts, comments, rewards, images, administrator UI, or AWS infrastructure in this plan.

## Review Focus

- Equal visit counts with identical timestamps: ordering remains deterministic across repeated pages and deployments; Task 2 pins the final tie-breaker.
- Private user in first place: owner exists but identity is redacted consistently in owner and leaderboard responses; Task 3 tests projection.
- Deleted first-place user: total visits remain unchanged while ownership moves to the next eligible active user; Task 3 tests both numbers.
- New visit between cursor pages: no duplicate row and a documented snapshot-consistency limitation; Task 4 tests cursor stability and response metadata.
- Place merge or visit invalidation in a later plan: statistics are rebuildable and cache hooks can invalidate both source and target; Task 7 tests the extension boundary.

---

### Task 1: Define Ranking and Statistics Contracts

**Files:**
- Create: `packages/contracts/src/rankings.ts`
- Create: `packages/contracts/src/rankings.test.ts`
- Create: `packages/contracts/src/statistics.ts`
- Create: `packages/contracts/src/statistics.test.ts`
- Modify: `packages/contracts/src/index.ts`
- Create: `apps/api/src/rankings/domain/ranking.types.ts`

**Interfaces:**
- Consumes: public/private profile contracts, internal place ID
- Produces: `PlaceOwnerSummary`, `PlaceLeaderboardEntry`, `PlaceLeaderboardPage`, `MyPlaceRank`, `UserVisitSummary`, `UserPlaceStatistic`, `UserStatisticsPage`

- [ ] **Step 1: Write failing ranking-contract tests**

Test rank as a positive integer, non-negative visit counts, optional current owner, stable opaque cursor, maximum page size, owner/entry public identity projection, and rejection of fields named `userId`, `email`, `provider`, `latitude`, `longitude`, or `rankKey` in public DTOs.

- [ ] **Step 2: Write failing statistics-contract tests**

Test user summary fields `totalVisits`, `uniquePlaces`, and `ownedPlaceCount`; place statistic fields `place`, `visitCount`, `lastVisitedAt`, and `isOwner`; private cross-user response redaction; own-profile response retaining private statistics.

- [ ] **Step 3: Run contract tests to verify failure**

Run: `pnpm --filter @my-plan/contracts test -- rankings.test.ts statistics.test.ts`

Expected: FAIL because contracts do not exist.

- [ ] **Step 4: Define stable response contracts and guards**

Use a non-identifying `entryKey` generated for response reconciliation rather than exposing user IDs. Represent `비공개 사용자` using the established public-profile projection. Define default page size 20 and maximum 50.

- [ ] **Step 5: Run contract tests**

Run: `pnpm --filter @my-plan/contracts test -- rankings.test.ts statistics.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts apps/api/src/rankings/domain
git commit -m "feat: define ranking and statistics contracts"
```

### Task 2: Implement Deterministic PostgreSQL Ranking Read Queries

**Files:**
- Create: `apps/api/src/rankings/repositories/ranking-read.repository.ts`
- Create: `apps/api/src/rankings/repositories/prisma-ranking-read.repository.ts`
- Create: `apps/api/src/rankings/repositories/prisma-ranking-read.repository.int-spec.ts`
- Create: `apps/api/src/rankings/repositories/ranking-query.sql.ts`
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0006_ranking_indexes/migration.sql`

**Interfaces:**
- Consumes: accepted visits, user status/privacy, active places
- Produces: `getPlaceLeaderboard(placeId, cursor, limit)`; `getEligibleOwner(placeId)`; `getUserRank(placeId, userId)`; `getPlaceTotals(placeId)` returning internal rows before privacy projection

- [ ] **Step 1: Write failing seeded ranking integration tests**

Seed users with unequal counts, equal counts/different latest visits, fully identical count/timestamps, private status, deleted status, disabled status, invalidated visits, and rejected attempts. Assert exact order, owner, dense sequential display ranks, exclusion rules, and total accepted visits including anonymized deleted-user visits.

- [ ] **Step 2: Write failing pagination tests**

Seed more than 50 eligible users. Assert page size/default/max, opaque cursor, no duplicates or omissions in a stable dataset, invalid/tampered cursor rejection, place-bound cursor rejection, and deterministic results when sort values tie.

- [ ] **Step 3: Add ranking query indexes**

Add indexes supporting accepted visits by `(placeId, status, userId, visitedAt)` and user statistics by `(userId, status, placeId, visitedAt)`. Verify with `EXPLAIN ANALYZE` fixtures that the query avoids a full-table scan at the representative dataset size.

- [ ] **Step 4: Implement parameterized ranking SQL**

Aggregate eligible visits per user, calculate count/latest/reached timestamp, apply the exact tie-break order, and use a window function for rank. Use Prisma parameterization or typed SQL; never interpolate place IDs, cursor values, or limits into raw SQL strings.

- [ ] **Step 5: Implement totals separately from visible eligibility**

Return total accepted visits and unique anonymous subjects without making deleted/disabled users owner candidates. Keep the distinction explicit so future privacy changes cannot silently change totals.

- [ ] **Step 6: Apply indexes and run integration tests**

Run: `pnpm db:up && pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test:int -- prisma-ranking-read.repository.int-spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/rankings/repositories apps/api/prisma
git commit -m "feat: query deterministic cumulative place rankings"
```

### Task 3: Add Privacy-Safe Place Owner and Leaderboard Services

**Files:**
- Create: `apps/api/src/rankings/services/place-ranking.service.ts`
- Create: `apps/api/src/rankings/services/place-ranking.service.spec.ts`
- Create: `apps/api/src/rankings/services/ranking-entry-key.service.ts`
- Create: `apps/api/src/rankings/services/ranking-entry-key.service.spec.ts`

**Interfaces:**
- Consumes: ranking read repository and profile projection
- Produces: `PlaceRankingService.getOwner(placeId)`; `getLeaderboard(placeId, cursor?, limit?)`; `getMyRank(placeId, userId)` returning shared contracts

- [ ] **Step 1: Write failing owner projection tests**

Test public owner, private owner displayed exactly as `비공개 사용자`, no eligible owner, deleted prior owner replaced without changing total visits, disabled owner replacement, and a private owner's post/profile link fields absent.

- [ ] **Step 2: Write failing leaderboard projection tests**

Test public/private entries, distinct response `entryKey` values for multiple private users, no reversible user ID in keys, stable keys within a bounded rotation period, current user's private rank available only through `getMyRank`, and no cross-user private statistics.

- [ ] **Step 3: Implement non-identifying entry keys**

Generate keyed opaque values scoped to place and ranking-key rotation version. Do not hash raw user IDs without a server secret. Document that keys are UI reconciliation identifiers, not permanent public identity.

- [ ] **Step 4: Implement service projections**

Project repository rows through one privacy function before returning. Keep totals independent from visible eligible entries. Use one owner-selection path for place detail and leaderboard so the two endpoints cannot disagree.

- [ ] **Step 5: Run ranking service tests**

Run: `pnpm --filter @my-plan/api test -- place-ranking.service.spec.ts ranking-entry-key.service.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/rankings/services
git commit -m "feat: project privacy-safe place rankings"
```

### Task 4: Expose Place Ranking and Owner APIs

**Files:**
- Create: `apps/api/src/rankings/rankings.module.ts`
- Create: `apps/api/src/rankings/http/rankings.controller.ts`
- Create: `apps/api/src/rankings/http/rankings.controller.e2e-spec.ts`
- Create: `apps/api/src/rankings/http/leaderboard-query.dto.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: `PlaceRankingService`, optional/current authenticated user
- Produces: `GET /api/places/:placeId/owner`; `GET /api/places/:placeId/leaderboard`; `GET /api/places/:placeId/leaderboard/me`

- [ ] **Step 1: Write failing public endpoint E2E tests**

Test active place owner/leaderboard, no visits, unknown/inactive place, invalid limit/cursor, private owner/entries, deleted-user totals, deterministic first page, cache headers, and response-schema rejection of internal fields.

- [ ] **Step 2: Write failing authenticated own-rank tests**

Test missing authentication, own public/private rank, user with no visits, disabled/deleted user, and guarantee that another user's ID cannot be supplied through query/path/body.

- [ ] **Step 3: Implement controllers and pagination metadata**

Keep owner and leaderboard public. Protect `/me`. Return `generatedAt` and a documented `consistency='read-committed'` marker so clients know a new visit between pages may shift ranks; ensure cursor ordering still prevents duplicate rows for an unchanged dataset.

- [ ] **Step 4: Add bounded cache behavior**

Allow a short public response cache only if it is keyed by place/cursor/privacy-safe projection and invalidated on accepted visits or user privacy/status changes. Keep `/me` private and non-shared. If no cache infrastructure exists, use `no-store` and defer caching rather than adding in-memory cross-instance state.

- [ ] **Step 5: Run ranking E2E tests**

Run: `pnpm --filter @my-plan/api test:e2e -- rankings.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/rankings apps/api/src/app.module.ts
git commit -m "feat: expose place owner and leaderboard APIs"
```

### Task 5: Implement User Visit Statistics Queries and Privacy

**Files:**
- Create: `apps/api/src/statistics/repositories/user-statistics.repository.ts`
- Create: `apps/api/src/statistics/repositories/prisma-user-statistics.repository.ts`
- Create: `apps/api/src/statistics/repositories/prisma-user-statistics.repository.int-spec.ts`
- Create: `apps/api/src/statistics/services/user-statistics.service.ts`
- Create: `apps/api/src/statistics/services/user-statistics.service.spec.ts`

**Interfaces:**
- Consumes: accepted visits, place data, ranking owner result, profile privacy
- Produces: `getSummary(subjectUserId, viewerUserId?)`; `getPlaces(subjectUserId, viewerUserId?, cursor?, limit?)`

- [ ] **Step 1: Write failing user-statistics integration tests**

Test total accepted visits, unique places, favorite place ordered by count then latest visit then place ID, owned-place count, place list order, invalidated/rejected exclusion, inactive-place display policy, and no data for deleted users.

- [ ] **Step 2: Write failing privacy service tests**

Test owner viewing own private statistics, another user viewing public statistics, another user blocked from a private user's visit-place list and counts, unauthenticated public access, private summary redaction, and no leak through pagination metadata.

- [ ] **Step 3: Implement parameterized statistics queries**

Use accepted visits only, stable cursor ordering by visit count/latest/place ID, and the same owner-selection logic from `PlaceRankingService` for `isOwner` and `ownedPlaceCount`.

- [ ] **Step 4: Implement privacy authorization in the service**

Return full statistics to the subject user. Return permitted public fields only when profile is public. Return a redacted/not-visible result for private cross-user requests without revealing whether a hidden place/count exists.

- [ ] **Step 5: Run user-statistics tests**

Run: `pnpm --filter @my-plan/api test:int -- prisma-user-statistics.repository.int-spec.ts && pnpm --filter @my-plan/api test -- user-statistics.service.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/statistics
git commit -m "feat: calculate privacy-safe user visit statistics"
```

### Task 6: Expose User Statistics APIs

**Files:**
- Create: `apps/api/src/statistics/statistics.module.ts`
- Create: `apps/api/src/statistics/http/user-statistics.controller.ts`
- Create: `apps/api/src/statistics/http/user-statistics.controller.e2e-spec.ts`
- Create: `apps/api/src/statistics/http/user-statistics-query.dto.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: `UserStatisticsService`, current/optional authenticated viewer
- Produces: `GET /api/users/me/statistics`; `GET /api/users/me/statistics/places`; `GET /api/users/:publicProfileId/statistics`; `GET /api/users/:publicProfileId/statistics/places`

- [ ] **Step 1: Write failing own-statistics E2E tests**

Test authenticated summary/list, missing authentication, no visits, cursor/limit validation, inactive place handling, and exact invalidation after a new accepted visit.

- [ ] **Step 2: Write failing cross-user privacy E2E tests**

Test public user visible, private user redacted, deleted/unknown user non-enumerating response policy, private-to-self access through `/me`, and response bodies containing no internal user or visit IDs.

- [ ] **Step 3: Implement controllers**

Use a non-sensitive public profile identifier for cross-user paths rather than internal user ID. Keep `/me` authenticated and non-cacheable; public responses follow the user's privacy setting and short-cache/no-store decision from Task 4.

- [ ] **Step 4: Run statistics E2E tests**

Run: `pnpm --filter @my-plan/api test:e2e -- user-statistics.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/statistics apps/api/src/app.module.ts
git commit -m "feat: expose user visit statistics APIs"
```

### Task 7: Add Place Leaderboard and User Statistics UI

**Files:**
- Create: `apps/web/src/features/rankings/api/rankingApi.ts`
- Create: `apps/web/src/features/rankings/api/rankingApi.test.ts`
- Create: `apps/web/src/features/rankings/components/PlaceOwnerCard.tsx`
- Create: `apps/web/src/features/rankings/components/PlaceOwnerCard.test.tsx`
- Create: `apps/web/src/features/rankings/components/PlaceLeaderboard.tsx`
- Create: `apps/web/src/features/rankings/components/PlaceLeaderboard.test.tsx`
- Create: `apps/web/src/features/statistics/api/statisticsApi.ts`
- Create: `apps/web/src/features/statistics/api/statisticsApi.test.ts`
- Create: `apps/web/src/features/statistics/components/UserVisitSummary.tsx`
- Create: `apps/web/src/features/statistics/components/UserVisitSummary.test.tsx`
- Create: `apps/web/src/features/statistics/components/FavoritePlaces.tsx`
- Create: `apps/web/src/features/statistics/components/FavoritePlaces.test.tsx`
- Modify: place-detail component created by the unified-place plan
- Modify: `apps/web/src/app/profile/page.tsx`
- Create: `apps/web/src/app/users/[publicProfileId]/page.tsx`
- Modify: `apps/web/src/lib/queryKeys.ts`

**Interfaces:**
- Consumes: owner/leaderboard/statistics APIs and shared contracts
- Produces: place owner card, paginated leaderboard, own summary/favorite places, and privacy-aware public user profile statistics

- [ ] **Step 1: Write failing place-owner and leaderboard tests**

Test public owner, private `비공개 사용자`, no owner, top entries, current-user rank outside first page, pagination, empty/loading/error states, no private-profile link, and visit-success query invalidation.

- [ ] **Step 2: Implement place ranking components**

Use `entryKey` for rendering, never infer identity from display name, highlight the authenticated user's private `/me` result, and keep the exact label `아지트 주인`.

- [ ] **Step 3: Write failing user-statistics UI tests**

Test totals, unique places, owned-place count, favorite place order, zero state, public profile, private profile message, inactive place label, pagination, and no visit-coordinate or exact visit-history rendering.

- [ ] **Step 4: Implement statistics profile components**

Use shared components for own/public views while enforcing the server response boundary. Do not hide sensitive data only with CSS; absent fields must remain absent from the response and component props.

- [ ] **Step 5: Run web tests and build**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/rankings apps/web/src/features/statistics apps/web/src/app apps/web/src/lib/queryKeys.ts
git commit -m "feat: show place rankings and user visit statistics"
```

### Task 8: Add Rebuild, Invalidation, Performance, and Ranking Documentation

**Files:**
- Create: `apps/api/src/rankings/services/ranking-invalidation.port.ts`
- Create: `apps/api/src/rankings/services/ranking-invalidation.port.spec.ts`
- Create: `apps/api/src/rankings/services/ranking-consistency.service.ts`
- Create: `apps/api/src/rankings/services/ranking-consistency.service.int-spec.ts`
- Create: `docs/development/rankings-and-statistics.md`
- Create: `docs/operations/ranking-consistency.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: accepted visits, user privacy/status lifecycle, future place merge and visit invalidation hooks
- Produces: `RankingInvalidationPort.onVisitAccepted`; `onVisitInvalidated`; `onUserVisibilityChanged`; `onPlaceMerged`; consistency audit command and documented performance threshold

- [ ] **Step 1: Write failing invalidation-boundary tests**

Test accepted visit, visit invalidation, privacy change, disabled/deleted user, and source-to-target place merge events identify every affected place/user read model. The initial no-cache implementation may record no mutation but must expose the complete contract.

- [ ] **Step 2: Write failing consistency audit tests**

Seed canonical visits and compare repository owner/count/user summary against an independent rebuild query. Assert mismatch reporting contains IDs for operators but not in public responses or metrics.

- [ ] **Step 3: Implement consistency and future-cache boundaries**

Provide a CLI audit that checks sampled/all places, emits sanitized counts, and exits nonzero on mismatch. Keep current SQL queries authoritative; document the exact trigger for adding materialized aggregates, such as measured p95 latency or database load rather than anticipated scale.

- [ ] **Step 4: Run representative performance tests**

Generate a documented local dataset with at least 100,000 accepted visits, 10,000 users, and 1,000 places. Capture `EXPLAIN ANALYZE`, p50/p95 query time, index use, and pagination behavior; do not add Redis merely because the test exists.

- [ ] **Step 5: Document ranking semantics**

Record accepted-visit-only counting, tie order, privacy/deletion behavior, owner eligibility, totals versus visible entries, cursor consistency, query invalidation hooks, and the fact that previous owners are not separately preserved by this plan.

- [ ] **Step 6: Run the full quality gate**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace passes.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/rankings docs README.md
git commit -m "docs: define ranking consistency and operations"
```
