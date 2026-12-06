# Yarn 1 to pnpm workspace migration

## Decision

The repository uses pnpm 10.20.0 with one root lockfile. The existing Next.js
application lives in `apps/web`, the NestJS API in `apps/api`, and shared wire
contracts in `packages/contracts`.

pnpm was selected for workspace filtering, deterministic installation from a
single lockfile, content-addressed package storage, and stricter dependency
isolation. Package-specific commands use `pnpm --filter <package>`, while root
quality commands recurse through all workspace packages.

## CI and contributor workflow

CI and clean local environments must run:

```bash
corepack enable
pnpm install --frozen-lockfile
```

Dependencies must be declared by the package that imports them. A dependency
being available elsewhere in the workspace is not a supported contract.
Changes to any package manifest must include the resulting root
`pnpm-lock.yaml` update.

## Migration risks

- pnpm's stricter layout can reveal undeclared imports that Yarn hoisting hid.
- Moving the web app changes relative configuration and output paths.
- Framework upgrades can be accidentally mixed into a package-manager move;
  dependency updates therefore remain separate, deliberate changes.
- CI caches must use the pnpm store and the committed pnpm version.

The rollback boundary is commit `e654e9b`, which records the pre-migration
application and baseline results. Rollback should use normal Git history; do
not restore Yarn metadata alongside a partially migrated workspace.
