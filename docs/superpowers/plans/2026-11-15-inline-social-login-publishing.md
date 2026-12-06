# Inline Social Login Publishing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a publishing-only login toggle to the home page that reveals Google, Kakao, and Naver buttons inline.

**Architecture:** Keep `app/page.tsx` as a server component and render a focused client component above `PlanMain`. The client component owns only the expanded state; the provider buttons are inert UI placeholders for later OAuth wiring.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 3, Vitest 4

**Spec:** `docs/superpowers/specs/2026-11-15-inline-social-login-publishing-design.md`

## Global Constraints

- Publishing only: no OAuth redirect, API call, token handling, or login persistence.
- Keep the existing mobile-first `max-w-md` home layout and route recommendation flow.
- Add no dependency and no provider image asset.
- Use semantic buttons and expose expanded state with `aria-expanded` and `aria-controls`.

## Review Focus

- Initial render keeps provider choices hidden; test the initial state.
- Repeated login-button activation toggles open and closed; test both transitions.
- Expanded content exposes exactly Google, Kakao, and Naver choices; test literal labels.
- Provider placeholders must not submit forms or navigate; assert every provider control has `type="button"` and no link target.
- Existing route recommendation remains rendered after login UI insertion; retain the existing home composition and verify build/typecheck.

---

### Task 1: Inline Social Login Selector

**Files:**
- Create: `apps/web/src/features/auth/components/InlineSocialLogin.tsx`
- Create: `apps/web/src/features/auth/components/inlineSocialLoginState.ts`
- Test: `apps/web/src/features/auth/components/inlineSocialLoginState.test.ts`
- Modify: `apps/web/src/app/page.tsx`

**Interfaces:**
- Consumes: React client state and the existing home `max-w-md` layout.
- Produces: `toggleLoginExpanded(current: boolean): boolean` and default component `InlineSocialLogin`.

- [ ] **Step 1: Write the failing state test**

Add tests named `opens the provider choices from the initial state` and `closes the provider choices when activated again`, asserting `false → true → false` through `toggleLoginExpanded`.

- [ ] **Step 2: Run the focused test to verify RED**

Run: `pnpm --filter @my-plan/web exec vitest run src/features/auth/components/inlineSocialLoginState.test.ts`

Expected: FAIL because `inlineSocialLoginState.ts` does not exist.

- [ ] **Step 3: Implement the state function and client component**

Implement `toggleLoginExpanded(current: boolean): boolean`. Render a full-width `로그인` toggle with `aria-expanded` and `aria-controls="social-login-options"`. When expanded, render inert `type="button"` controls labeled `Google로 로그인`, `Kakao로 로그인`, and `Naver로 로그인`, using neutral/brand-distinct Tailwind colors.

- [ ] **Step 4: Insert the component on the home page**

Render `InlineSocialLogin` between the header and the existing route recommendation section without changing `PlanMain`.

- [ ] **Step 5: Verify GREEN and workspace quality**

Run: `pnpm --filter @my-plan/web test && pnpm --filter @my-plan/web typecheck && pnpm --filter @my-plan/web lint && pnpm --filter @my-plan/web build`

Expected: tests and build pass, typecheck has no errors, lint has no new errors beyond the existing warning baseline.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/auth apps/web/src/app/page.tsx docs/superpowers/specs/2026-11-15-inline-social-login-publishing-design.md docs/superpowers/plans/2026-11-15-inline-social-login-publishing.md
git commit -m "feat: publish inline social login choices"
```
