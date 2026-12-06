# Social Authentication and User Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add secure Naver, Kakao, and Google login, explicit multi-provider account linking, privacy-aware profiles, rotating sessions, and anonymizing account deletion to the monorepo foundation.

**Architecture:** NestJS owns OAuth redirects, callbacks, user identity, and application sessions. Each provider implements one common adapter so provider-specific token and profile formats do not leak into controllers. The API stores only hashed refresh tokens, sends authentication through Secure HttpOnly cookies, and exposes public profile data through privacy-filtered DTOs; Next.js supplies login, callback-result, profile, provider-linking, and account-deletion screens.

**Tech Stack:** NestJS 11, Next.js 16, TypeScript 5, Prisma, PostgreSQL 17, JOSE, Argon2id, Vitest, Supertest, React Testing Library

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- This plan starts only after `docs/superpowers/plans/2026-11-02-pnpm-monorepo-foundation.md` is complete.
- Support exactly `NAVER`, `KAKAO`, and `GOOGLE` as first-release social providers.
- Never merge accounts solely because providers return the same email address.
- Link an additional provider only for an authenticated user who explicitly starts and completes a fresh provider authorization.
- Keep OAuth client secrets, JWT signing keys, and database credentials in API environment variables; never expose them through `NEXT_PUBLIC_*`.
- Do not return provider access/refresh tokens or application refresh tokens to the browser body, URL, log, or local storage.
- Use a 15-minute application access token and a rotating 30-day refresh session.
- Use `HttpOnly`, `Secure` in production, `SameSite=Lax`, and explicit cookie paths; verify allowed `Origin` on state-changing requests.
- Publicly display private users only as `비공개 사용자`, with no nickname, profile image, or visit-place list.
- On deletion, remove social identities, sessions, profile identifiers, consent records no longer legally required, and authored posts; later visit plans must anonymize retained aggregate visits.
- Do not implement places, visits, rankings, posts, images, AWS infrastructure, or administrator UI in this plan.

## Review Focus

- OAuth callback replay or forged `state`: reject it without creating a user or session; Task 4 tests one-time, expiring state consumption.
- Same email from different providers: create separate users unless an authenticated explicit-link flow exists; Task 5 tests identity separation.
- Refresh-token theft or reuse: revoke the rotated session family and clear cookies; Task 3 tests reuse detection.
- Last-provider unlink: reject it so an active account cannot become unreachable; Task 6 tests the invariant.
- Concurrent account deletion and refresh: deletion revokes all sessions transactionally and subsequent refresh fails; Task 7 tests the race boundary.

---

### Task 1: Add Authentication Contracts and Environment Validation

**Files:**
- Create: `packages/contracts/src/auth.ts`
- Create: `packages/contracts/src/auth.test.ts`
- Create: `packages/contracts/src/users.ts`
- Create: `packages/contracts/src/users.test.ts`
- Modify: `packages/contracts/src/index.ts`
- Create: `apps/api/src/config/auth.config.ts`
- Create: `apps/api/src/config/auth.config.spec.ts`
- Modify: `apps/api/.env.example`
- Modify: `.env.example`

**Interfaces:**
- Consumes: `@my-plan/contracts` and NestJS API from the foundation plan
- Produces: `AuthProvider`, `AuthUser`, `PrivateProfile`, `PublicProfile`, `LinkedProvider`, `SessionResponse`, `AuthConfig`, and `loadAuthConfig(env: NodeJS.ProcessEnv): AuthConfig`

- [ ] **Step 1: Write failing contract tests**

Add tests proving `isAuthProvider` accepts only `NAVER`, `KAKAO`, and `GOOGLE`; add tests proving `toPublicProfile` returns nickname/image for a public user and exactly `{ id, displayName: '비공개 사용자', imageUrl: null, isPrivate: true }` for a private user.

- [ ] **Step 2: Run contract tests to verify failure**

Run: `pnpm --filter @my-plan/contracts test -- auth.test.ts users.test.ts`

Expected: FAIL because the contracts and functions do not exist.

- [ ] **Step 3: Define stable authentication and profile contracts**

Define `AuthProvider = 'NAVER' | 'KAKAO' | 'GOOGLE'`. Define internal authenticated user and private/public response shapes without provider tokens or raw provider payloads. Export all public types and guards from `packages/contracts/src/index.ts`.

- [ ] **Step 4: Write failing API configuration tests**

Test `loadAuthConfig` for missing JWT keys, missing provider ID/secret/callback triplets, malformed frontend URL, and production cookie security. Assert successful parsing of all three provider configurations and exact lifetimes of 900 seconds and 2,592,000 seconds.

- [ ] **Step 5: Implement strict auth environment parsing**

Implement `loadAuthConfig(env)` with these required variables: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`, `NAVER_CALLBACK_URL`, `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`, `KAKAO_CALLBACK_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL`. Fail API startup with variable names but never secret values.

- [ ] **Step 6: Run contracts and configuration tests**

Run: `pnpm --filter @my-plan/contracts test && pnpm --filter @my-plan/api test -- auth.config.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add packages/contracts apps/api/src/config apps/api/.env.example .env.example
git commit -m "feat: define authentication contracts and config"
```

### Task 2: Add User, Social Identity, Consent, and Session Persistence

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0002_auth_identity/migration.sql`
- Create: `apps/api/src/auth/domain/auth.types.ts`
- Create: `apps/api/src/auth/repositories/auth.repository.ts`
- Create: `apps/api/src/auth/repositories/prisma-auth.repository.ts`
- Create: `apps/api/src/auth/repositories/prisma-auth.repository.int-spec.ts`
- Create: `apps/api/src/users/repositories/user.repository.ts`
- Create: `apps/api/src/users/repositories/prisma-user.repository.ts`

**Interfaces:**
- Consumes: Prisma service and PostgreSQL from the foundation plan
- Produces: `User`, `SocialAccount`, `RefreshSession`, and `UserConsent` models; `AuthRepository` and `UserRepository` ports; provider identity uniqueness on `(provider, providerUserId)`

- [ ] **Step 1: Write failing repository integration tests**

Against a disposable PostgreSQL database, test: creating a user plus social identity atomically; rejecting the same provider identity twice; allowing identical normalized emails on two different users; attaching a second provider to one user; creating and revoking refresh-session families.

- [ ] **Step 2: Run integration tests to verify failure**

Run: `pnpm --filter @my-plan/api test:int -- prisma-auth.repository.int-spec.ts`

Expected: FAIL because models and repositories do not exist.

- [ ] **Step 3: Add the authentication schema**

Add enums for provider, user status, consent type, and session status. Add nullable normalized profile fields, privacy flag defaulting to false, provider metadata limited to provider user ID/email, hashed refresh token, session family ID, expiry/revocation/replacement fields, and created/updated timestamps. Do not store provider access or refresh tokens.

- [ ] **Step 4: Add database invariants and indexes**

Make `(provider, providerUserId)` unique, allow duplicate/null emails, index social accounts by `userId`, index active sessions by `userId` and `familyId`, and prevent physical deletion of a user while active social/session rows remain except through the lifecycle service transaction.

- [ ] **Step 5: Implement repository ports and Prisma adapters**

Expose transactional methods for identity lookup, new-user creation, explicit linking, session creation/rotation/revocation, user lookup, privacy update, and lifecycle deletion. Keep Prisma types out of controller-facing interfaces.

- [ ] **Step 6: Apply migration and run integration tests**

Run: `pnpm db:up && pnpm --filter @my-plan/api db:migrate && pnpm --filter @my-plan/api test:int -- prisma-auth.repository.int-spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/prisma apps/api/src/auth apps/api/src/users apps/api/package.json pnpm-lock.yaml
git commit -m "feat: persist users social identities and sessions"
```

### Task 3: Implement Application Tokens and Rotating Sessions

**Files:**
- Create: `apps/api/src/auth/services/token.service.ts`
- Create: `apps/api/src/auth/services/token.service.spec.ts`
- Create: `apps/api/src/auth/services/session.service.ts`
- Create: `apps/api/src/auth/services/session.service.spec.ts`
- Create: `apps/api/src/auth/http/auth.cookies.ts`
- Create: `apps/api/src/auth/http/auth.cookies.spec.ts`

**Interfaces:**
- Consumes: `AuthRepository`, `AuthConfig`, active `User`
- Produces: `TokenService.issueAccessToken(user): Promise<string>`; `TokenService.verifyAccessToken(token): Promise<AccessClaims>`; `SessionService.create(user, metadata): Promise<IssuedSession>`; `SessionService.rotate(rawRefreshToken, metadata): Promise<IssuedSession>`; `SessionService.revoke(rawRefreshToken): Promise<void>`

- [ ] **Step 1: Write failing token tests**

Test exact issuer/audience, `sub` user ID, 15-minute expiry, signature rejection, expired-token rejection, and absence of nickname/email/provider fields from access claims.

- [ ] **Step 2: Implement JWT access tokens with JOSE**

Use a dedicated access signing key and fixed issuer/audience. Verify algorithm, issuer, audience, expiry, and subject on every protected request.

- [ ] **Step 3: Write failing refresh-session tests**

Test Argon2id hashing, 30-day expiry, successful one-time rotation, family preservation across rotation, previous-token rejection, reuse-triggered family revocation, expired-session rejection, and user-wide revocation.

- [ ] **Step 4: Implement rotating refresh sessions**

Generate at least 256 bits of randomness for raw refresh tokens; persist only Argon2id hashes. In one transaction, revoke the presented session, create its replacement, and record replacement linkage. If an already rotated token is presented, revoke the whole family.

- [ ] **Step 5: Write and implement cookie policy tests**

Assert access cookie path `/`, refresh cookie path `/api/auth`, `HttpOnly`, `SameSite=Lax`, production `Secure`, correct max ages, and clearing attributes identical to setting attributes. Add a readable CSRF cookie only if the Origin check cannot cover the deployed request pattern; do not add it speculatively.

- [ ] **Step 6: Run authentication service tests**

Run: `pnpm --filter @my-plan/api test -- token.service.spec.ts session.service.spec.ts auth.cookies.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/auth apps/api/package.json pnpm-lock.yaml
git commit -m "feat: add secure rotating application sessions"
```

### Task 4: Implement One-Time OAuth State and Provider Adapters

**Files:**
- Create: `apps/api/src/auth/oauth/oauth-provider.adapter.ts`
- Create: `apps/api/src/auth/oauth/oauth-state.service.ts`
- Create: `apps/api/src/auth/oauth/oauth-state.service.spec.ts`
- Create: `apps/api/src/auth/oauth/google-oauth.adapter.ts`
- Create: `apps/api/src/auth/oauth/google-oauth.adapter.spec.ts`
- Create: `apps/api/src/auth/oauth/kakao-oauth.adapter.ts`
- Create: `apps/api/src/auth/oauth/kakao-oauth.adapter.spec.ts`
- Create: `apps/api/src/auth/oauth/naver-oauth.adapter.ts`
- Create: `apps/api/src/auth/oauth/naver-oauth.adapter.spec.ts`
- Create: `apps/api/src/auth/oauth/oauth-adapter.registry.ts`

**Interfaces:**
- Consumes: provider configuration and platform `fetch`
- Produces: `OAuthProviderAdapter.getAuthorizationUrl(context): Promise<AuthorizationRequest>`; `exchangeCode(input): Promise<ProviderIdentity>`; `OAuthStateService.issue(intent, actorUserId?): Promise<OAuthState>`; `consume(state, cookieBinding): Promise<OAuthIntent>`

- [ ] **Step 1: Write failing OAuth state tests**

Test 10-minute expiration, cryptographic randomness, cookie binding, intent values `LOGIN` and `LINK`, authenticated actor binding for `LINK`, one-time consumption, replay rejection, mismatch rejection, and tamper rejection.

- [ ] **Step 2: Implement signed one-time OAuth state**

Persist a hash of each state nonce with intent, optional actor ID, binding hash, expiry, and consumed timestamp. Return the raw nonce only to the browser authorization redirect. Consume it transactionally before exchanging the provider code.

- [ ] **Step 3: Write provider contract tests with mocked HTTP**

For each provider, assert authorization URL parameters, callback URI, minimal scopes, token endpoint request, profile mapping to `{ provider, providerUserId, email?, displayName?, imageUrl? }`, non-2xx handling, malformed JSON handling, missing stable user ID rejection, and no token/profile body logging.

- [ ] **Step 4: Implement the three provider adapters**

Use provider-documented authorization, token, and user-info endpoints behind the common interface. Request only stable user ID plus the minimum profile fields required by the product. Configure PKCE per provider only where its current official flow supports it; state protection remains mandatory for all three.

- [ ] **Step 5: Implement the adapter registry**

Implement `OAuthAdapterRegistry.get(provider: AuthProvider): OAuthProviderAdapter`; reject unknown values before any outbound request.

- [ ] **Step 6: Run OAuth unit tests**

Run: `pnpm --filter @my-plan/api test -- oauth-state.service.spec.ts google-oauth.adapter.spec.ts kakao-oauth.adapter.spec.ts naver-oauth.adapter.spec.ts`

Expected: PASS without real provider network calls.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/auth/oauth apps/api/prisma pnpm-lock.yaml
git commit -m "feat: add OAuth state and provider adapters"
```

### Task 5: Add Login, Callback, Refresh, Logout, and Current-User APIs

**Files:**
- Create: `apps/api/src/auth/auth.module.ts`
- Create: `apps/api/src/auth/services/auth.service.ts`
- Create: `apps/api/src/auth/services/auth.service.spec.ts`
- Create: `apps/api/src/auth/http/auth.controller.ts`
- Create: `apps/api/src/auth/http/auth.controller.e2e-spec.ts`
- Create: `apps/api/src/auth/http/access-token.guard.ts`
- Create: `apps/api/src/auth/http/current-user.decorator.ts`
- Create: `apps/api/src/common/http/allowed-origin.guard.ts`
- Modify: `apps/api/src/app.module.ts`
- Modify: `apps/api/src/main.ts`

**Interfaces:**
- Consumes: OAuth registry/state, repositories, token/session services, cookie helpers
- Produces: `GET /api/auth/:provider/start`; `GET /api/auth/:provider/callback`; `POST /api/auth/refresh`; `POST /api/auth/logout`; `GET /api/users/me`

- [ ] **Step 1: Write failing auth-service identity tests**

Test: existing provider identity logs into its user; unseen identity creates a user; Google and Kakao identities with the same email create two users; disabled/deleted users cannot receive sessions; login records required consent versions without treating optional marketing consent as required.

- [ ] **Step 2: Implement login orchestration**

Implement `AuthService.completeLogin(identity, requestMetadata): Promise<IssuedSession>`. Create or retrieve by provider identity only, derive a collision-safe default display name, and issue the application session transactionally after user-status validation.

- [ ] **Step 3: Write failing controller E2E tests**

Test provider allow-listing, redirect start, callback success cookies and frontend redirect without tokens, callback error redirect with a non-sensitive code, state replay failure, refresh rotation, logout idempotence, wrong Origin rejection on POST, missing/expired access cookie on `/api/users/me`, and successful private current-user response.

- [ ] **Step 4: Implement the HTTP authentication flow**

On start, issue state and binding cookies then redirect. On callback, consume state before provider exchange, issue application cookies, clear OAuth cookies, and redirect to `${FRONTEND_URL}/auth/result?status=success`; errors redirect using enumerated codes only. Refresh and logout accept cookies only and never echo tokens.

- [ ] **Step 5: Implement access guard and current-user endpoint**

Read only the access HttpOnly cookie, verify claims, load active user state, and expose typed current user to controllers. Return `PrivateProfile` from `/api/users/me`.

- [ ] **Step 6: Run API auth tests**

Run: `pnpm --filter @my-plan/api test && pnpm --filter @my-plan/api test:e2e -- auth.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/auth apps/api/src/common apps/api/src/app.module.ts apps/api/src/main.ts
git commit -m "feat: expose social login and session APIs"
```

### Task 6: Add Explicit Provider Linking and Privacy-Aware Profiles

**Files:**
- Create: `apps/api/src/users/users.module.ts`
- Create: `apps/api/src/users/users.service.ts`
- Create: `apps/api/src/users/users.service.spec.ts`
- Create: `apps/api/src/users/users.controller.ts`
- Create: `apps/api/src/users/users.controller.e2e-spec.ts`
- Modify: `apps/api/src/auth/http/auth.controller.ts`
- Modify: `apps/api/src/auth/services/auth.service.ts`

**Interfaces:**
- Consumes: authenticated user, `LINK` OAuth intent, auth/user repositories
- Produces: `GET /api/users/me/providers`; `POST /api/users/me/providers/:provider/link`; OAuth callback completion for `LINK`; `DELETE /api/users/me/providers/:provider`; `PATCH /api/users/me`; `GET /api/users/:userId/public`

- [ ] **Step 1: Write failing linking tests**

Test explicit link success, unauthenticated link rejection, state actor mismatch, identity already owned by another user, linking an already-linked provider idempotently, unlinking one of multiple providers, and rejection when unlinking the last provider.

- [ ] **Step 2: Implement explicit provider linking**

Start `LINK` only for an authenticated user and bind state to that user. On callback, attach the identity only if it is unowned or already belongs to the same user. Never move an identity between users automatically.

- [ ] **Step 3: Write failing profile privacy tests**

Test nickname normalization and length bounds, public profile response, private profile redaction to `비공개 사용자`, own-profile access retaining private fields, unsupported image URL rejection, and state-changing Origin enforcement.

- [ ] **Step 4: Implement profile update and public projection**

Allow updating display name, supported HTTPS profile-image URL, and privacy flag. Use the shared `toPublicProfile` projection for every cross-user response so controllers cannot accidentally expose private fields.

- [ ] **Step 5: Run user and E2E tests**

Run: `pnpm --filter @my-plan/api test -- users.service.spec.ts && pnpm --filter @my-plan/api test:e2e -- users.controller.e2e-spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/users apps/api/src/auth packages/contracts pnpm-lock.yaml
git commit -m "feat: add provider linking and private profiles"
```

### Task 7: Add Transactional Account Deletion and Anonymization Boundary

**Files:**
- Create: `apps/api/src/users/account-deletion.service.ts`
- Create: `apps/api/src/users/account-deletion.service.spec.ts`
- Create: `apps/api/src/users/account-deletion.controller.e2e-spec.ts`
- Create: `apps/api/src/users/anonymization.port.ts`
- Modify: `apps/api/src/users/users.controller.ts`
- Modify: `apps/api/src/users/users.module.ts`
- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/0003_user_deletion/migration.sql`

**Interfaces:**
- Consumes: authenticated active user and repositories
- Produces: `AccountDeletionService.deleteUser(userId, confirmation): Promise<void>`; `UserAnonymizationPort.anonymizeOwnedDomainData(userId, tx): Promise<void>`; `DELETE /api/users/me`

- [ ] **Step 1: Write failing deletion tests**

Test confirmation mismatch, deletion of all sessions/social accounts/profile identifiers, invocation of the anonymization port in the same transaction, authored-content deletion hook, session refresh failure after commit, rollback when anonymization fails, and idempotent response for an already deleted subject without revealing former identity.

- [ ] **Step 2: Define the future-domain anonymization boundary**

Create a port invoked inside the deletion transaction. For this plan its default adapter is a no-op because visits/posts do not exist yet; later plans must replace it to anonymize aggregate visits and delete authored posts without changing deletion orchestration.

- [ ] **Step 3: Implement transactional deletion**

Require a fresh authenticated session plus exact confirmation phrase `회원탈퇴`. Revoke every session, delete social accounts, clear identifying fields, mark the user deleted with timestamp, invoke domain anonymization, and clear cookies only after commit.

- [ ] **Step 4: Test deletion versus concurrent refresh**

Run one deletion and one refresh against the same user/session using controlled transaction barriers. Assert that after deletion commits no refresh session remains valid and no new active session can be persisted for the deleted user.

- [ ] **Step 5: Run deletion and full API tests**

Run: `pnpm --filter @my-plan/api test && pnpm --filter @my-plan/api test:int && pnpm --filter @my-plan/api test:e2e`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/users apps/api/prisma
git commit -m "feat: add transactional account deletion"
```

### Task 8: Add Web Login, Profile, Linking, and Deletion Experience

**Files:**
- Create: `apps/web/src/features/auth/api/authApi.ts`
- Create: `apps/web/src/features/auth/hooks/useCurrentUser.ts`
- Create: `apps/web/src/features/auth/components/LoginButtons.tsx`
- Create: `apps/web/src/features/auth/components/LoginButtons.test.tsx`
- Create: `apps/web/src/features/auth/components/ProviderConnections.tsx`
- Create: `apps/web/src/features/auth/components/ProviderConnections.test.tsx`
- Create: `apps/web/src/features/auth/components/ProfileSettings.tsx`
- Create: `apps/web/src/features/auth/components/ProfileSettings.test.tsx`
- Create: `apps/web/src/features/auth/components/DeleteAccountDialog.tsx`
- Create: `apps/web/src/features/auth/components/DeleteAccountDialog.test.tsx`
- Create: `apps/web/src/app/login/page.tsx`
- Create: `apps/web/src/app/auth/result/page.tsx`
- Create: `apps/web/src/app/profile/page.tsx`
- Modify: `apps/web/src/lib/queryKeys.ts`
- Modify: `apps/web/.env.example`

**Interfaces:**
- Consumes: auth/user HTTP APIs and `@my-plan/contracts`
- Produces: login route, non-sensitive OAuth result route, authenticated profile settings, provider connection management, privacy toggle, and confirmed account deletion UI

- [ ] **Step 1: Write failing login-button tests**

Assert three buttons with Korean accessible labels, redirects to `${NEXT_PUBLIC_API_URL}/api/auth/{provider}/start`, disabled state during redirect, and no popup/token handling in client code.

- [ ] **Step 2: Implement login and callback-result pages**

Use full-page redirects for OAuth. Read only enumerated `status` and `code` query values on the result page, invalidate current-user query on success, and never parse tokens from the URL.

- [ ] **Step 3: Write failing profile and provider tests**

Test current-user loading/error states, privacy toggle copy, three provider connection states, link redirects, last-provider unlink error, nickname validation, and cookie-authenticated requests with `credentials: 'include'`.

- [ ] **Step 4: Implement profile and provider components**

Keep API calls in `authApi.ts`, query state in hooks, and display components free of provider protocol details. Invalidate user/provider queries after every successful mutation.

- [ ] **Step 5: Write failing deletion-dialog tests**

Assert destructive-action warning, disabled submit until the exact phrase `회원탈퇴` is entered, double-submit prevention, success redirect to home, current-user cache clearing, and API error preservation without closing the dialog.

- [ ] **Step 6: Implement account deletion UI**

Send the confirmation phrase in the authenticated DELETE request, clear client query state only after success, and do not attempt to delete or manipulate HttpOnly cookies in browser code.

- [ ] **Step 7: Run web tests and build**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/web packages/contracts pnpm-lock.yaml
git commit -m "feat: add social authentication user experience"
```

### Task 9: Document Provider Setup and Run the Authentication Quality Gate

**Files:**
- Create: `docs/development/social-authentication.md`
- Create: `docs/operations/account-deletion.md`
- Modify: `README.md`
- Modify: `apps/api/.env.example`
- Modify: `apps/web/.env.example`

**Interfaces:**
- Consumes: all preceding tasks
- Produces: reproducible local provider configuration, callback URL matrix, test-user procedure, key-rotation notes, account-deletion runbook, and verified end-to-end authentication flows

- [ ] **Step 1: Document provider console configuration**

For local and future production environments, list exact callback URL patterns, required minimal scopes, consent-screen values, authorized origins, and which secret belongs only in the API environment. Do not place real IDs or secrets in documentation.

- [ ] **Step 2: Document cookie and session operations**

Record access/refresh lifetimes, rotation and reuse response, logout behavior, signing-key rotation procedure, session revocation query, and production HTTPS requirement.

- [ ] **Step 3: Document privacy and deletion behavior**

Record public/private projection, `비공개 사용자` behavior, explicit linking, no email auto-merge, deletion confirmation, immediate session revocation, and the anonymization port that later visit/post plans must implement.

- [ ] **Step 4: Run automated quality gates**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: every workspace passes.

- [ ] **Step 5: Run provider sandbox smoke tests**

For Naver, Kakao, and Google test accounts, verify first login, repeat login, logout, refresh, explicit link, duplicate-identity conflict, unlink, private profile, and account deletion. Record only pass/fail and sanitized provider error codes.

- [ ] **Step 6: Verify security-sensitive logs and browser storage**

Inspect API logs, redirect URLs, cookies, browser local/session storage, and network response bodies.

Expected: no OAuth code after callback completion, provider token, raw refresh token, secret, or private profile field appears outside its approved boundary.

- [ ] **Step 7: Commit**

```bash
git add README.md docs/development/social-authentication.md docs/operations/account-deletion.md apps/api/.env.example apps/web/.env.example
git commit -m "docs: add social authentication operations guide"
```
