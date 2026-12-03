# TMAP Search Proxy and Unified Place Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move TMAP POI search behind NestJS and give every selected place a stable internal ID that future visit, ranking, post, and additional map-provider features can safely reference.

**Architecture:** A provider-neutral places module owns canonical place records while a TMAP adapter handles external request/response details. Search results remain ephemeral and carry a signed selection token; the API creates or refreshes a canonical `Place` only when a user selects or opens a result. `PlaceSource` preserves provider identity, so future Naver, Kakao, or Google sources can be attached without changing visit foreign keys.

**Tech Stack:** NestJS 11, Next.js 16, TypeScript 5, Prisma, PostgreSQL 17, JOSE/HMAC-signed selection tokens, Vitest, Supertest, TanStack Query

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- This plan starts only after the monorepo foundation plan is complete; authentication may be completed before or after this plan because read-only search remains public.
- Preserve the current first-release categories: hospital, public restroom, pharmacy, and convenience store.
- Preserve the current user-visible TMAP recommendation and route flow while replacing direct web-to-TMAP search.
- Store TMAP credentials only in the API environment; remove `TMAP_APP_KEY` use from the Next.js server after cutover.
- Use an internal UUID/ULID-style place ID as the only foreign key future visits, rankings, and posts consume.
- Treat `(provider, providerPlaceId)` as source identity; never use name or coordinates as a unique database key.
- Do not automatically merge two provider sources using distance alone.
- Do not persist every search result. Persist on explicit selection/detail/visit preparation only.
- Keep canonical coordinates in WGS84 decimal degrees and reject out-of-range or non-finite values.
- Do not add new categories, free-form global search, visits, rankings, posts, images, or Google route data in this plan.

## Review Focus

- Repeated concurrent selection of the same TMAP POI: create one `PlaceSource` and one canonical place, returning the same internal ID; Task 4 tests the unique-conflict retry path.
- Tampered or expired selection token: reject without creating a place; Task 4 tests signature, expiry, provider, and payload validation.
- TMAP response with missing/invalid primary coordinates: omit the result rather than creating an unvisitable place; Task 3 tests coordinate fallback and rejection.
- Provider data changes after a place is persisted: refresh mutable canonical fields while preserving internal place ID and audit timestamps; Task 4 tests update policy.
- TMAP outage, timeout, or rate limit: return a stable provider-neutral error without leaking credentials or raw upstream payloads; Task 5 tests error mapping.

---

### Task 1: Define Provider-Neutral Place Contracts and Category Mapping

**Files:**
- Create: `packages/contracts/src/places.ts`
- Create: `packages/contracts/src/places.test.ts`
- Modify: `packages/contracts/src/index.ts`
- Create: `apps/api/src/places/domain/place.types.ts`
- Create: `apps/api/src/places/domain/place-category.ts`
- Create: `apps/api/src/places/domain/place-category.spec.ts`

**Interfaces:**
- Consumes: `@my-plan/contracts`
- Produces: `PlaceCategory`, `PlaceProvider`, `Coordinate`, `PlaceSearchRequest`, `PlaceSearchResult`, `PlaceDetail`, `PlaceSelectionRequest`, `PlaceSelectionResponse`, `mapPurposeToCategory(purpose): PlaceCategory`

- [ ] **Step 1: Write failing contract validation tests**

Test provider guard acceptance of `TMAP` and reserved future values `NAVER`, `KAKAO`, `GOOGLE`; category guard acceptance of exactly `HOSPITAL`, `PUBLIC_RESTROOM`, `PHARMACY`, and `CONVENIENCE_STORE`; coordinate validation at latitude `[-90, 90]` and longitude `[-180, 180]`; rejection of `NaN`, infinities, strings, and out-of-range values.

- [ ] **Step 2: Run contract tests to verify failure**

Run: `pnpm --filter @my-plan/contracts test -- places.test.ts`

Expected: FAIL because place contracts do not exist.

- [ ] **Step 3: Define transport contracts**

Define search request fields `category`, `latitude`, `longitude`, `radiusMeters`, and optional `limit`. Define search result fields `provider`, `providerPlaceId`, `name`, `category`, `coordinate`, optional road/lot address and phone, `distanceMeters`, and opaque `selectionToken`. Exclude raw TMAP response fields from public contracts.

- [ ] **Step 4: Write failing purpose-category mapping tests**

Pin the existing Korean UI purposes and any current constant values to the four canonical categories. Assert unknown, empty, and whitespace-only purposes are rejected rather than forwarded to TMAP.

- [ ] **Step 5: Implement category mapping and guards**

Keep provider query terms in the TMAP adapter, not in the shared category enum. Export shared public contracts and keep domain-only normalization types inside the API.

- [ ] **Step 6: Run contracts and domain tests**

Run: `pnpm --filter @my-plan/contracts test && pnpm --filter @my-plan/api test -- place-category.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/contracts apps/api/src/places/domain
git commit -m "feat: define unified place contracts"
```

### Task 2: Add Canonical Place and Provider Source Persistence

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0004_places/migration.sql`
- Create: `apps/api/src/places/repositories/place.repository.ts`
- Create: `apps/api/src/places/repositories/prisma-place.repository.ts`
- Create: `apps/api/src/places/repositories/prisma-place.repository.int-spec.ts`

**Interfaces:**
- Consumes: `PlaceCategory`, `PlaceProvider`, Prisma service
- Produces: `Place` and `PlaceSource` models; `PlaceRepository.findById`; `findBySource`; `upsertFromSource`; `markInactive`; `attachSource`

- [ ] **Step 1: Write failing place repository integration tests**

Test creating one canonical place plus source atomically, finding by source, unique `(provider, providerPlaceId)`, duplicate canonical names at different addresses, mutable field refresh without ID change, source raw snapshot exclusion, inactive-place lookup behavior, and attaching a second source to an existing place only through an explicit method.

- [ ] **Step 2: Run integration tests to verify failure**

Run: `pnpm --filter @my-plan/api test:int -- prisma-place.repository.int-spec.ts`

Expected: FAIL because place models and repository do not exist.

- [ ] **Step 3: Add place schema and indexes**

Add `Place` fields: stable ID, name, category, latitude/longitude decimal columns, nullable road/lot address and phone, status, created/updated timestamp. Add `PlaceSource`: place ID, provider, provider place ID, provider-updated timestamp, last-synced timestamp, and source display name. Make `(provider, providerPlaceId)` unique and index active places by category and coordinates for later proximity queries.

- [ ] **Step 4: Implement repository with transactional source upsert**

`upsertFromSource(input)` first resolves the unique source, updates allowed canonical fields and sync time when found, or creates place plus source transactionally when absent. It must not search by name or distance and must not attach a source to another place implicitly.

- [ ] **Step 5: Apply migration and run repository tests**

Run: `pnpm db:up && pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test:int -- prisma-place.repository.int-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/places/repositories
git commit -m "feat: persist canonical places and provider sources"
```

### Task 3: Add the TMAP Search Adapter and Response Normalization

**Files:**
- Create: `apps/api/src/places/providers/place-search-provider.ts`
- Create: `apps/api/src/places/providers/tmap/tmap.config.ts`
- Create: `apps/api/src/places/providers/tmap/tmap.config.spec.ts`
- Create: `apps/api/src/places/providers/tmap/tmap.types.ts`
- Create: `apps/api/src/places/providers/tmap/tmap-place.adapter.ts`
- Create: `apps/api/src/places/providers/tmap/tmap-place.adapter.spec.ts`
- Create: `apps/api/src/places/providers/tmap/tmap-fixtures.ts`
- Modify: `apps/api/.env.example`

**Interfaces:**
- Consumes: `PlaceSearchRequest`, platform `fetch`, `TMAP_APP_KEY`, `TMAP_BASE_URL`
- Produces: `PlaceSearchProvider.search(request): Promise<NormalizedPlaceCandidate[]>`; `NormalizedPlaceCandidate` containing source identity and canonical fields but no internal place ID

- [ ] **Step 1: Write failing configuration tests**

Test missing key, malformed base URL, production HTTPS requirement, bounded timeout, and ensure thrown configuration messages contain variable names but no secret values.

- [ ] **Step 2: Write failing adapter request tests**

For each canonical category, assert the exact approved TMAP search term and request parameters; assert latitude/longitude/radius/limit bounds; assert app key appears only in the upstream header and never in a returned object or log entry.

- [ ] **Step 3: Write failing normalization tests**

Using sanitized fixtures modeled on the existing `TmapPoiItem`, test stable `id` mapping, `frontLat/frontLon` preference when valid, documented fallback to `noorLat/noorLon` and then `pnsLat/pnsLon`, road-address extraction, optional phone, HTML/entity cleanup in name, duplicate source-ID collapse, invalid-coordinate omission, and result-limit enforcement.

- [ ] **Step 4: Write failing upstream error tests**

Test abort timeout, DNS/network failure, HTTP 401/403 configuration error, HTTP 429 temporary rate limit, HTTP 5xx unavailable, malformed payload, and empty valid result. Assert stable internal error codes and sanitized metadata.

- [ ] **Step 5: Implement the TMAP adapter**

Use an abortable request with configured timeout. Parse response through explicit runtime guards before normalization. Do not expose or persist the raw provider response. Keep the existing search radius/count behavior behind bounded canonical inputs.

- [ ] **Step 6: Run TMAP adapter tests**

Run: `pnpm --filter @my-plan/api test -- tmap.config.spec.ts tmap-place.adapter.spec.ts`

Expected: PASS without real TMAP network calls.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/places/providers apps/api/.env.example
git commit -m "feat: proxy and normalize TMAP place search"
```

### Task 4: Add Signed Selection Tokens and Idempotent Place Materialization

**Files:**
- Create: `apps/api/src/places/services/place-selection-token.service.ts`
- Create: `apps/api/src/places/services/place-selection-token.service.spec.ts`
- Create: `apps/api/src/places/services/place.service.ts`
- Create: `apps/api/src/places/services/place.service.spec.ts`
- Create: `apps/api/src/places/services/place.service.int-spec.ts`
- Modify: `apps/api/src/config/auth.config.ts`
- Modify: `apps/api/.env.example`

**Interfaces:**
- Consumes: normalized candidates, `PlaceRepository`, `PLACE_SELECTION_SECRET`
- Produces: five-minute opaque `selectionToken`; `PlaceService.search(request)`; `PlaceService.select(selectionToken): Promise<PlaceDetail>`; stable internal place ID

- [ ] **Step 1: Write failing selection-token tests**

Test signed round trip, five-minute expiry, tampered payload/signature, wrong issuer/audience, unknown provider/category, invalid coordinates, oversized fields, and token input that attempts to inject an internal place ID.

- [ ] **Step 2: Implement bounded signed selection tokens**

Sign only normalized provider identity and canonical candidate fields needed for later materialization. Do not include secrets, raw provider payload, user data, or a trusted internal place ID. Verify and revalidate every field on consumption.

- [ ] **Step 3: Write failing place service unit tests**

Test search issuing one token per valid candidate without DB writes; selection creating a place; repeat selection returning the same ID; provider field refresh preserving ID; inactive source behavior; and repository/provider errors mapped to domain errors.

- [ ] **Step 4: Write failing concurrent-selection integration test**

Submit the same valid token concurrently from multiple transactions. Assert exactly one `Place`, exactly one `PlaceSource`, identical returned internal IDs, and no uncaught unique-constraint error.

- [ ] **Step 5: Implement place search and selection orchestration**

Search delegates to the provider adapter and signs candidates. Selection verifies the token and calls source upsert. On a creation race, recover by reading the unique source and return its place; never retry by name or coordinate.

- [ ] **Step 6: Run unit and integration tests**

Run: `pnpm --filter @my-plan/api test -- place-selection-token.service.spec.ts place.service.spec.ts && pnpm --filter @my-plan/api test:int -- place.service.int-spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/places/services apps/api/src/config apps/api/.env.example
git commit -m "feat: materialize selected places idempotently"
```

### Task 5: Expose Search, Selection, and Canonical Detail APIs

**Files:**
- Create: `apps/api/src/places/places.module.ts`
- Create: `apps/api/src/places/http/place-search.dto.ts`
- Create: `apps/api/src/places/http/place-selection.dto.ts`
- Create: `apps/api/src/places/http/places.controller.ts`
- Create: `apps/api/src/places/http/places.controller.e2e-spec.ts`
- Create: `apps/api/src/places/http/place-error.filter.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: `PlaceService` and shared contracts
- Produces: `GET /api/places/search`; `POST /api/places/select`; `GET /api/places/:placeId`

- [ ] **Step 1: Write failing request-validation E2E tests**

Test valid search, all four categories, missing/out-of-range coordinates, radius below/above configured bounds, excessive limit, unknown query fields, non-UUID place IDs, and unknown/inactive place detail.

- [ ] **Step 2: Write failing upstream/error E2E tests**

Test timeout as 504 or chosen stable gateway timeout, provider rate limit as 503 with retryable code, provider authorization as non-retryable server configuration error without upstream body, invalid token as 400, expired token as 410, and database failure as 503.

- [ ] **Step 3: Implement DTO validation and controllers**

Parse numeric query values explicitly, apply configured radius/limit bounds, return only shared-contract fields, use selection endpoint for persistence, and keep search public/read-only. Require the allowed-origin guard on POST selection even before authentication is introduced.

- [ ] **Step 4: Implement provider-neutral error responses**

Use `{ code, message, retryable }` without TMAP URLs, headers, keys, stack traces, or raw payloads. Log a request correlation ID and sanitized provider status only.

- [ ] **Step 5: Run controller E2E tests**

Run: `pnpm --filter @my-plan/api test:e2e -- places.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/places apps/api/src/app.module.ts
git commit -m "feat: expose unified place APIs"
```

### Task 6: Migrate the Existing Web Search Flow to Internal Place IDs

**Files:**
- Create: `apps/web/src/features/places/api/placeApi.ts`
- Create: `apps/web/src/features/places/api/placeApi.test.ts`
- Create: `apps/web/src/features/places/mappers/routePlaceMapper.ts`
- Create: `apps/web/src/features/places/mappers/routePlaceMapper.test.ts`
- Modify: `apps/web/src/features/route/api/api.ts`
- Modify: `apps/web/src/features/route/components/RoutePlace.tsx`
- Modify: `apps/web/src/features/route/components/RoutePlaceList.tsx`
- Modify: `apps/web/src/types/placeType.ts`
- Modify: `apps/web/src/types/routeType.ts`
- Modify: `apps/web/src/stores/useRouteStore.ts`
- Modify: `apps/web/src/lib/queryKeys.ts`
- Delete: `apps/web/src/pages/api/searchLoc.ts`
- Modify: `apps/web/.env.example`

**Interfaces:**
- Consumes: unified place HTTP APIs and `PlaceSearchResult`/`PlaceDetail` contracts
- Produces: web route candidates carrying `selectionToken`; selected route points carrying stable `placeId` plus coordinate/name required by the unchanged map and TMAP route flow

- [ ] **Step 1: Write failing web API tests**

Test canonical query serialization, API base URL, credentials policy, cancellation propagation, stable error mapping, absence of TMAP key/header, selection POST, and canonical detail decoding.

- [ ] **Step 2: Implement provider-neutral place API client**

Replace calls to the local `pages/api/searchLoc` endpoint with NestJS unified search. Use shared contracts, retain TanStack Query cancellation, and never expose TMAP response types outside the compatibility mapper.

- [ ] **Step 3: Write failing route compatibility mapper tests**

Given a `PlaceSearchResult`, assert the mapper produces the exact name/coordinate/address fields the current route components require. After selection, assert `placeId` survives in the route point while map drawing still receives numeric WGS84 coordinates.

- [ ] **Step 4: Implement the compatibility mapper and selected-place state**

Keep the existing UI behavior while replacing `TmapPoiItem` as the feature boundary. Materialize a place when the user selects or opens it, then store its internal ID with the selected route point. Do not materialize all returned candidates.

- [ ] **Step 5: Remove the Next.js TMAP search proxy**

Delete `searchLoc.ts`, remove web-side `TMAP_APP_KEY` documentation and use, and verify no browser/server bundle contains the key or direct TMAP POI endpoint.

- [ ] **Step 6: Run web unit and regression checks**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: PASS; current map, route marker, and selected-place behavior remain intact.

- [ ] **Step 7: Run an interactive search/selection smoke test**

With API, DB, and web running, search each current category, select a result, reload its detail, and select the same result again.

Expected: results render as before, a stable internal ID is returned, and the database contains one source/place for repeated selection.

- [ ] **Step 8: Commit**

```bash
git add apps/web packages/contracts pnpm-lock.yaml
git commit -m "refactor: use unified place IDs in web search"
```

### Task 7: Add Merge-Safe Boundaries, Observability, and Place Documentation

**Files:**
- Create: `apps/api/src/places/services/place-merge.port.ts`
- Create: `apps/api/src/places/services/place-merge.port.spec.ts`
- Create: `docs/development/unified-places.md`
- Create: `docs/operations/place-provider-incidents.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: complete places module
- Produces: a non-HTTP `PlaceMergePort` contract for future administrator tooling; provider metrics/logging conventions; documented source onboarding and incident response

- [ ] **Step 1: Write failing merge-boundary tests**

Define tests proving merge requires explicit source and target IDs, rejects merging a place into itself, rejects inactive/unknown targets, and produces a dry-run impact result without modifying rows. Do not implement an administrator endpoint.

- [ ] **Step 2: Define the future merge port**

Expose `previewMerge(sourcePlaceId, targetPlaceId): Promise<PlaceMergeImpact>` and `merge(..., actor): Promise<void>` as interfaces only, with a default implementation that rejects execution as unsupported. Later visit/ranking plans must reference this boundary for foreign-key migration and recalculation.

- [ ] **Step 3: Add provider observability**

Record sanitized metrics for request count, latency, timeout, rate limit, provider error, normalized-result count, invalid-result count, place creation, source refresh, and unique-race recovery. Never use search text, coordinates, phone/address, or keys as metric labels.

- [ ] **Step 4: Document unified place behavior**

Explain canonical/source separation, selection-token lifetime, persistence timing, mutable-field refresh rules, coordinate system, category mapping, how future providers are added, why proximity auto-merge is forbidden, and how downstream features must use internal IDs.

- [ ] **Step 5: Document provider incident handling**

Add procedures for invalid credentials, rate limits, timeouts, malformed data, provider ID changes, and rollback to the previous API version without restoring direct web access to TMAP.

- [ ] **Step 6: Run the full quality gate**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace passes.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/places docs README.md
git commit -m "docs: define unified place operations and merge boundary"
```
