# Place Community and Moderation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the current `아지트 주인` publish one current text message and let verified visitors publish one public text record per accepted visit, with privacy projection, reporting, moderation, ownership-change safety, and a clean future attachment boundary.

**Architecture:** A persisted ownership-term model snapshots each change of eligible first-place owner. Owner messages belong to one ownership term, so losing and later regaining first place creates a new term and never revives the prior message. Visitor records have a one-to-one relation with an accepted visit. Public reads join only the current ownership term and visible content; reports and operator moderation change visibility without destroying audit history.

**Tech Stack:** NestJS 11, Next.js 16, TypeScript 5, Prisma, PostgreSQL 17, Vitest, Supertest, React Testing Library, TanStack Query

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- This plan starts only after authentication, places, verified visits, and cumulative rankings are complete.
- Show only the current ownership term's owner message. Never show or automatically restore a previous term's message.
- Allow the current eligible owner to create at most one owner message per ownership term and to edit or delete only that message.
- Allow a user to create at most one visitor record per accepted visit they own.
- First release content is plain text only: no Markdown/HTML rendering, links, photos, video, comments, replies, reactions, or likes.
- Set owner-message body length to 1–1,000 Unicode characters after normalization and visitor-record body length to 1–500 characters.
- Normalize line endings and trim outer whitespace; reject empty/control-character-only content; render as text, never `dangerouslySetInnerHTML`.
- Private authors display as `비공개 사용자`; deleted authors' content is removed under the approved account-deletion policy.
- Reports do not automatically hide content based only on report count; an authenticated operator action changes moderation state to avoid report brigading.
- Keep hidden/deleted content out of public APIs immediately while preserving the minimum audit record for the documented retention period.
- Photos remain a later plan. Define an attachment port and response field that can be added compatibly, but do not create upload, S3, image-processing, or attachment database code now.
- Do not implement general chat, direct messages, follows, notifications, rewards, administrator web UI, or AWS infrastructure.

## Review Focus

- Owner loses first place while saving: the write is rejected or tied only to the still-current term; no stale owner message becomes public; Task 3 tests the race transactionally.
- Former owner later becomes first again: a new ownership term is created and the old message stays hidden; Task 2 tests non-restoration.
- One accepted visit receives concurrent record submissions: exactly one record is created and all other requests return a stable duplicate result; Task 4 tests the unique conflict.
- Private author changes visibility after posting: every read uses current privacy projection without rewriting content; Task 5 tests live redaction.
- Reported content remains visible until operator review but reports cannot be spammed by one user; Task 6 tests reporter/content uniqueness and moderation authorization.

---

### Task 1: Define Community, Report, and Moderation Contracts

**Files:**
- Create: `packages/contracts/src/community.ts`
- Create: `packages/contracts/src/community.test.ts`
- Modify: `packages/contracts/src/index.ts`
- Create: `apps/api/src/community/domain/community.types.ts`
- Create: `apps/api/src/community/domain/content-policy.ts`
- Create: `apps/api/src/community/domain/content-policy.spec.ts`

**Interfaces:**
- Consumes: public profile, place, visit, and ranking contracts
- Produces: `PlaceOwnerMessage`, `VisitorRecord`, `CommunityFeedPage`, `CreateOwnerMessageRequest`, `CreateVisitorRecordRequest`, `ReportReason`, `ContentReportRequest`, `ModerationDecision`

- [ ] **Step 1: Write failing contract tests**

Test text-only request shapes, owner length 1–1,000, visitor length 1–500, stable record IDs, author public projection, timestamps, opaque cursor, empty optional `attachments` response array reserved for later compatibility, and rejection of HTML/attachment/upload/comment fields in create requests.

- [ ] **Step 2: Write failing content-policy tests**

Test trimming, CRLF normalization, preservation of intentional internal newlines, Unicode grapheme-safe length, empty/whitespace/control-character-only rejection, null-byte/bidi-control policy, plain `<script>` retained only as inert text data, and no automatic URL linkification.

- [ ] **Step 3: Define report and moderation enums**

Define report reasons `SPAM`, `ABUSE`, `PRIVACY`, `ILLEGAL`, and `OTHER`; content states `VISIBLE`, `HIDDEN`, `AUTHOR_DELETED`, and `REMOVED`; moderation actions `HIDE`, `RESTORE`, and `REMOVE`. Public contracts expose only visibility-approved content.

- [ ] **Step 4: Implement normalization and contract guards**

Keep normalization deterministic between web character counters and API validation. Export only transport contracts from `@my-plan/contracts`; keep operator notes and audit metadata API-internal.

- [ ] **Step 5: Run contracts and content tests**

Run: `pnpm --filter @my-plan/contracts test -- community.test.ts && pnpm --filter @my-plan/api test -- content-policy.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts apps/api/src/community/domain
git commit -m "feat: define place community contracts"
```

### Task 2: Persist Ownership Terms and Reconcile Ranking Changes

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0007_ownership_terms/migration.sql`
- Create: `apps/api/src/community/ownership/ownership.repository.ts`
- Create: `apps/api/src/community/ownership/prisma-ownership.repository.ts`
- Create: `apps/api/src/community/ownership/ownership.service.ts`
- Create: `apps/api/src/community/ownership/ownership.service.spec.ts`
- Create: `apps/api/src/community/ownership/ownership.service.int-spec.ts`
- Modify: `apps/api/src/rankings/services/ranking-invalidation.port.ts`

**Interfaces:**
- Consumes: `PlaceRankingService.getOwner`, ranking invalidation events
- Produces: `PlaceOwnershipTerm` model; `OwnershipService.reconcile(placeId, reason)`; `getCurrentTerm(placeId)`; one open term per place

- [ ] **Step 1: Write failing ownership transition tests**

Test no owner/no term, first owner opens term 1, unchanged owner keeps the same term, new owner closes term 1 and opens term 2, no eligible owner closes the current term, former owner returns and opens term 3, and concurrent reconcile calls leave exactly one open term.

- [ ] **Step 2: Run ownership tests to verify failure**

Run: `pnpm --filter @my-plan/api test -- ownership.service.spec.ts`

Expected: FAIL because ownership terms do not exist.

- [ ] **Step 3: Add ownership-term schema**

Store place ID, owner user ID, monotonically increasing place-local term number, started/ended timestamps, change reason, and ranking snapshot count. Enforce one open term per place with a PostgreSQL partial unique index and unique `(placeId, termNumber)`.

- [ ] **Step 4: Implement transactional reconciliation**

Lock the place's ownership state, resolve the current eligible owner through the ranking service/repository, close a changed/open term, and create a new term only when owner identity changes. Do not reopen an old term.

- [ ] **Step 5: Connect ownership reconciliation to invalidation events**

Invoke reconciliation after accepted visit commit, visit invalidation, user privacy-independent eligibility change, user disable/delete, and place merge. A privacy toggle alone does not change ownership eligibility but must invalidate projections.

- [ ] **Step 6: Apply migration and run concurrency tests**

Run: `pnpm db:up && pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test:int -- ownership.service.int-spec.ts`

Expected: PASS; a former owner regaining first place receives a new term ID/number.

- [ ] **Step 7: Commit**

```bash
git add apps/api/prisma apps/api/src/community/ownership apps/api/src/rankings
git commit -m "feat: track current place ownership terms"
```

### Task 3: Add Current Owner Message Persistence and Authorization

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0008_owner_messages/migration.sql`
- Create: `apps/api/src/community/owner-message/owner-message.repository.ts`
- Create: `apps/api/src/community/owner-message/prisma-owner-message.repository.ts`
- Create: `apps/api/src/community/owner-message/owner-message.service.ts`
- Create: `apps/api/src/community/owner-message/owner-message.service.spec.ts`
- Create: `apps/api/src/community/owner-message/owner-message.service.int-spec.ts`

**Interfaces:**
- Consumes: authenticated user, current ownership term, normalized owner text
- Produces: `OwnerMessageService.getCurrent(placeId)`; `createOrUpdate(placeId, userId, body)`; `deleteCurrent(placeId, userId)`; one message per ownership term

- [ ] **Step 1: Write failing authorization tests**

Test current owner create/update/delete, non-owner rejection, former owner rejection, private current owner allowed with anonymous public projection, inactive place, no current owner, hidden/removed content, and deleted user.

- [ ] **Step 2: Write failing ownership-race integration tests**

Pause a write after reading the term, change ownership, then resume. Assert the stale write fails and no message for the closed term becomes current/public. Test concurrent first writes yield one message row for the term.

- [ ] **Step 3: Add owner-message schema**

Store term ID unique, place/author IDs for indexed audit, normalized body, content state, created/updated/deleted timestamps, and moderation version. Do not store rendered HTML or attachment columns.

- [ ] **Step 4: Implement term-bound writes**

Inside one transaction, lock/read the current open term and verify `ownerUserId === actorUserId` immediately before upsert. Reads resolve only the current open term; previous-term messages remain inaccessible through public service methods even if visible state was not changed.

- [ ] **Step 5: Apply migration and run owner-message tests**

Run: `pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test -- owner-message.service.spec.ts && pnpm --filter @my-plan/api test:int -- owner-message.service.int-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/community/owner-message
git commit -m "feat: add current owner place messages"
```

### Task 4: Add Verified Visitor Records

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0009_visitor_records/migration.sql`
- Create: `apps/api/src/community/visitor-record/visitor-record.repository.ts`
- Create: `apps/api/src/community/visitor-record/prisma-visitor-record.repository.ts`
- Create: `apps/api/src/community/visitor-record/visitor-record.service.ts`
- Create: `apps/api/src/community/visitor-record/visitor-record.service.spec.ts`
- Create: `apps/api/src/community/visitor-record/visitor-record.service.int-spec.ts`

**Interfaces:**
- Consumes: authenticated user, accepted visit ID owned by that user, normalized visitor text
- Produces: `create(visitId, userId, body)`; `update(recordId, userId, body)`; `delete(recordId, userId)`; `listVisible(placeId, cursor?, limit?)`

- [ ] **Step 1: Write failing visitor-record service tests**

Test accepted owned visit success, rejected-attempt ID, invalidated visit, another user's visit, visit/place mismatch, one record per visit, author update/delete, non-author rejection, private author projection, deleted author removal, inactive place read policy, and visible ordering newest first then record ID.

- [ ] **Step 2: Write failing concurrent-create integration test**

Submit at least 10 records for one visit simultaneously. Assert exactly one row, one created response, stable duplicate responses referencing the existing record, and no unhandled unique violation.

- [ ] **Step 3: Add visitor-record schema and indexes**

Store unique accepted visit ID, place/author IDs, normalized body, content state, created/updated/deleted timestamps, and moderation version. Index visible pagination by place, state, created time, and ID.

- [ ] **Step 4: Implement ownership and visit validation**

Resolve accepted visit and its author/place server-side. Do not accept place/user/visit status from the client. Convert the unique conflict into a stable existing-record response.

- [ ] **Step 5: Apply migration and run tests**

Run: `pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test -- visitor-record.service.spec.ts && pnpm --filter @my-plan/api test:int -- visitor-record.service.int-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/community/visitor-record
git commit -m "feat: add verified visitor place records"
```

### Task 5: Expose Owner Message and Visitor Record APIs

**Files:**
- Create: `apps/api/src/community/community.module.ts`
- Create: `apps/api/src/community/http/community.controller.ts`
- Create: `apps/api/src/community/http/community.controller.e2e-spec.ts`
- Create: `apps/api/src/community/http/community.dto.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Consumes: owner-message and visitor-record services, auth guards, profile projection
- Produces: `GET /api/places/:placeId/community`; `PUT /api/places/:placeId/owner-message`; `DELETE /api/places/:placeId/owner-message`; `POST /api/visits/:visitId/record`; `PATCH /api/visitor-records/:recordId`; `DELETE /api/visitor-records/:recordId`

- [ ] **Step 1: Write failing public-feed E2E tests**

Test current owner message only, prior-term exclusion, visitor pagination, public/private/currently changed author projection, hidden/removed/deleted exclusion, empty community, inactive/unknown place, invalid cursor/limit, and response bodies containing no internal user/visit/term IDs.

- [ ] **Step 2: Write failing mutation E2E tests**

Test authentication, wrong Origin, content normalization/length, current-owner writes, stale owner rejection, accepted-visit record, duplicate record, non-author edit/delete, disabled/deleted user, double submit, and plain text containing markup returned without an HTML content type.

- [ ] **Step 3: Implement community controller and DTOs**

Return the owner message and first visitor-record page together for place detail, with an opaque next cursor. Keep mutation routes protected and user identity derived only from authentication.

- [ ] **Step 4: Add current-projection cache rules**

Use `no-store` initially unless a shared invalidation mechanism exists. Any later public cache must invalidate on owner change, message/record mutation, moderation, privacy/status/deletion, visit invalidation, and place merge.

- [ ] **Step 5: Run community E2E tests**

Run: `pnpm --filter @my-plan/api test:e2e -- community.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/community apps/api/src/app.module.ts
git commit -m "feat: expose place community APIs"
```

### Task 6: Add Reporting and Operator Moderation

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0010_content_moderation/migration.sql`
- Create: `apps/api/src/community/moderation/moderation.repository.ts`
- Create: `apps/api/src/community/moderation/prisma-moderation.repository.ts`
- Create: `apps/api/src/community/moderation/moderation.service.ts`
- Create: `apps/api/src/community/moderation/moderation.service.spec.ts`
- Create: `apps/api/src/community/moderation/moderation.controller.ts`
- Create: `apps/api/src/community/moderation/moderation.controller.e2e-spec.ts`
- Modify: `apps/api/src/auth/http/access-token.guard.ts`

**Interfaces:**
- Consumes: authenticated reporter, operator authorization, owner/visitor content IDs
- Produces: `POST /api/community/:contentType/:contentId/reports`; operator-only list/decision endpoints; immutable moderation audit events

- [ ] **Step 1: Write failing report tests**

Test authenticated report success, unknown/removed content, same reporter/content unique constraint, distinct reporters, reason validation, optional note length, reporter unable to see other reports, author self-report policy, and no automatic visibility change at any report count.

- [ ] **Step 2: Write failing operator-authorization tests**

Test unauthenticated, normal user, disabled operator, valid operator, hide, restore, remove, repeated/idempotent decision, stale moderation version conflict, and public feed exclusion immediately after hide/remove.

- [ ] **Step 3: Add report and moderation schema**

Store polymorphic content type plus content ID through validated service boundaries, reporter ID, reason/note, created time, unique reporter/content pair, operator decisions, previous/new state, operator ID, reason, timestamp, and immutable audit sequence. Add the minimum operator-role capability to the existing authorization model without exposing it in public profiles.

- [ ] **Step 4: Implement report and moderation services**

Reporting never changes content state. Operator decisions use optimistic moderation version checks and write state plus audit event transactionally. `REMOVE` is terminal in public behavior; `HIDE` may be restored.

- [ ] **Step 5: Run moderation unit and E2E tests**

Run: `pnpm --filter @my-plan/api test -- moderation.service.spec.ts && pnpm --filter @my-plan/api test:e2e -- moderation.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/prisma apps/api/src/community/moderation apps/api/src/auth
git commit -m "feat: add community reporting and moderation"
```

### Task 7: Add Place Community Web Experience

**Files:**
- Create: `apps/web/src/features/community/api/communityApi.ts`
- Create: `apps/web/src/features/community/api/communityApi.test.ts`
- Create: `apps/web/src/features/community/components/OwnerMessageCard.tsx`
- Create: `apps/web/src/features/community/components/OwnerMessageCard.test.tsx`
- Create: `apps/web/src/features/community/components/OwnerMessageEditor.tsx`
- Create: `apps/web/src/features/community/components/OwnerMessageEditor.test.tsx`
- Create: `apps/web/src/features/community/components/VisitorRecordList.tsx`
- Create: `apps/web/src/features/community/components/VisitorRecordList.test.tsx`
- Create: `apps/web/src/features/community/components/VisitorRecordEditor.tsx`
- Create: `apps/web/src/features/community/components/VisitorRecordEditor.test.tsx`
- Create: `apps/web/src/features/community/components/ReportDialog.tsx`
- Create: `apps/web/src/features/community/components/ReportDialog.test.tsx`
- Modify: place-detail component from the place/ranking plans
- Modify: `apps/web/src/lib/queryKeys.ts`

**Interfaces:**
- Consumes: community/report APIs, current owner/current user/accepted visit state
- Produces: current owner message, owner-only editor, paginated visitor records, verified-visit editor, author controls, and report dialog

- [ ] **Step 1: Write failing owner-message UI tests**

Test current message, no message, public/private owner, owner editor visibility, non-owner read-only state, character count, whitespace validation, update/delete confirmation, stale-owner conflict message, and markup displayed as literal text.

- [ ] **Step 2: Implement owner-message components**

Use server-provided authorization flags only as UI hints while relying on API enforcement. Invalidate owner/community queries after mutation and handle ownership-change conflict by refetching owner and community state.

- [ ] **Step 3: Write failing visitor-record UI tests**

Test verified visit with/without existing record, no accepted visit, paginated records, private author, own edit/delete controls, duplicate submit, 500-character count, loading/empty/error states, hidden-record disappearance, and no attachment UI.

- [ ] **Step 4: Implement visitor-record components**

Create records from server-issued accepted visit IDs, not date/place assertions. Keep plain text rendering, accessible status announcements, focus management, and cursor pagination.

- [ ] **Step 5: Write and implement report-dialog tests**

Test login requirement, reasons, optional note bounds, double-submit prevention, duplicate-report response, success confirmation without hiding content, and no exposure of reporter identity.

- [ ] **Step 6: Run web tests and build**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/features/community apps/web/src/lib/queryKeys.ts
git commit -m "feat: add place community experience"
```

### Task 8: Connect Account Deletion, Retention, and Future Attachments

**Files:**
- Create: `apps/api/src/community/lifecycle/community-anonymization.adapter.ts`
- Create: `apps/api/src/community/lifecycle/community-anonymization.adapter.int-spec.ts`
- Create: `apps/api/src/community/attachments/post-attachment.port.ts`
- Create: `apps/api/src/community/attachments/post-attachment.port.spec.ts`
- Create: `apps/api/src/community/jobs/purge-community-audit.job.ts`
- Create: `apps/api/src/community/jobs/purge-community-audit.job.int-spec.ts`
- Modify: `apps/api/src/users/anonymization.port.ts`
- Create: `docs/development/place-community.md`
- Create: `docs/operations/community-moderation.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: account-deletion transaction, community repositories, moderation retention policy
- Produces: deletion adapter removing authored content/reports as approved; no-op attachment port for later S3 plan; audit-retention job; moderation runbook

- [ ] **Step 1: Write failing account-deletion integration tests**

Test owner message and visitor records removed from public reads in the same deletion transaction, reports by the deleted user handled under retention policy, operator audit identity retained only as legally/operationally required, ownership reconciliation triggered, rollback on lifecycle failure, and no content reappearing if anonymized visits preserve counts.

- [ ] **Step 2: Implement community deletion adapter**

Replace the authentication plan's no-op anonymization boundary with a composite adapter. Mark authored content `AUTHOR_DELETED`, remove body text according to deletion policy, invalidate public reads, and trigger ownership reconciliation without deleting anonymized accepted-visit aggregates.

- [ ] **Step 3: Define and test the attachment extension port**

Expose future methods for listing/deleting attachments by content ID and include an empty `attachments` projection. The current adapter always returns an empty list and rejects upload operations as unsupported; do not create storage credentials or file models.

- [ ] **Step 4: Add audit retention job**

Purge report notes and nonessential hidden-content bodies after the documented period while preserving immutable minimal moderation action metadata. Test cutoff boundaries, batches, retries, and idempotence.

- [ ] **Step 5: Document community and moderation behavior**

Record ownership terms, non-restoration, verified-visit linkage, privacy projection, text limits, report workflow, operator actions, account deletion, retention, attachment extension boundary, and incident rollback.

- [ ] **Step 6: Run the full quality gate**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace passes.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/community apps/api/src/users docs README.md
git commit -m "docs: add community lifecycle and moderation operations"
```
