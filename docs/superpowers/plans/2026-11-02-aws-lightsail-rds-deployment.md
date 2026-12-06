# AWS Lightsail and RDS Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the completed NestJS API to AWS Lightsail Container Service in Seoul with a private, encrypted RDS PostgreSQL database, HTTPS custom domain, repeatable CI/CD, monitored health, tested backup restoration, and a documented rollback path.

**Architecture:** Vercel continues serving Next.js while `api.<domain>` terminates HTTPS at a Lightsail Container Service in `ap-northeast-2`. The NestJS container reaches a non-public RDS PostgreSQL instance through Lightsail-to-default-VPC peering and a narrowly scoped security group. GitHub Actions uses AWS OIDC—never long-lived access keys—to build, test, push a versioned image to Lightsail, run a separately gated database migration, deploy, smoke-test, and roll back.

**Tech Stack:** AWS Lightsail Container Service, Amazon RDS for PostgreSQL, default VPC peering, Lightsail DNS/TLS, GitHub Actions OIDC, Docker BuildKit, Prisma migrations, AWS CLI, Vercel

**Spec:** `docs/superpowers/specs/2026-11-02-visit-records-platform-design.md`

## Global Constraints

- Execute this plan only after all local feature plans pass their complete quality gates.
- Use AWS Seoul region `ap-northeast-2` for Lightsail and RDS.
- Start the API on a Lightsail Micro container node or the smallest plan proven to run the measured production image with safe memory headroom; do not assume Nano is sufficient for NestJS.
- Keep RDS non-public, encrypted at rest, Single-AZ for the first production phase, with storage autoscaling, 7-day automated backup retention, deletion protection, and a final snapshot on intentional deletion.
- Connect Lightsail to RDS through regional Lightsail VPC peering and the default VPC; never open PostgreSQL port 5432 to `0.0.0.0/0` or the public internet.
- Expose only the NestJS application port through the Lightsail public endpoint.
- Serve the production API only through HTTPS at `api.<domain>` and set production cookie/security configuration accordingly.
- Use immutable image tags containing the Git commit SHA; never deploy `latest` as the only rollback reference.
- Use GitHub Actions OIDC with least-privilege IAM roles; do not store AWS access keys in GitHub secrets.
- Do not run destructive Prisma reset commands or automatic schema rollbacks in production.
- Separate schema migration approval from application deployment; migrations must follow expand/migrate/contract compatibility.
- Do not place raw secrets in Git, Docker layers, CI logs, Terraform state, shell history, or generated deployment artifacts retained as public build outputs.
- Lightsail container environment values are not equivalent to ECS task-role-based secret retrieval. Treat this as an acknowledged initial limitation, restrict AWS console/IAM access, rotate secrets, and use ECS Fargate when stronger runtime secret delivery or private-service controls become required.
- Use Lightsail container logs/metrics/alarms for the initial phase. Do not claim CloudWatch log integration exists unless separately implemented and verified.

## Review Focus

- RDS remains unreachable from the internet but reachable from the deployed container over peering; Task 3 runs positive and negative network tests.
- A failed Prisma migration does not replace the healthy running deployment; Task 5 gates deployment after migration and preserves the prior image.
- A new container fails readiness: Lightsail health checks reject it and the workflow rolls back to the previous commit-tagged deployment; Task 5 tests the failure path.
- OAuth cookies and callbacks after domain change: Secure/SameSite/CORS/allowed Origin and provider callback URLs match the final HTTPS domains; Task 7 verifies all three providers.
- Point-in-time restore exists only if it is exercised: Task 6 restores to a new DB instance and validates data before documenting recovery time.

---

### Task 1: Harden and Verify the Production Container

**Files:**
- Create: `apps/api/Dockerfile`
- Create: `apps/api/.dockerignore`
- Create: `apps/api/docker-entrypoint.sh`
- Create: `apps/api/src/config/production.config.spec.ts`
- Modify: `apps/api/package.json`
- Modify: root `package.json`
- Modify: `.gitignore`
- Create: `docs/operations/container-image.md`

**Interfaces:**
- Consumes: completed NestJS app, `/health/live`, `/health/ready`, pnpm lockfile
- Produces: non-root linux/amd64 production image listening on `PORT=4000`; deterministic image build; separate migration command; graceful SIGTERM behavior

- [ ] **Step 1: Write failing production configuration tests**

Test startup rejection for missing production secrets, insecure cookie setting, non-HTTPS frontend/API/callback origins, wildcard CORS, development logging, absent trusted proxy configuration, and database URL without TLS requirements.

- [ ] **Step 2: Implement production configuration hardening**

Require `NODE_ENV=production`, exact allowed frontend/API origins, Secure cookies, trusted proxy count appropriate to Lightsail, structured stdout/stderr logs with secret/coordinate redaction, connection-pool bounds, and graceful shutdown timeout.

- [ ] **Step 3: Create a multi-stage non-root Docker image**

Use the pinned Node 20 runtime and `pnpm-lock.yaml` with `--frozen-lockfile`; build only contracts/API workspaces; copy production dependencies and compiled output; set a non-root UID; include no `.env`, source maps containing secrets, tests, Git metadata, or web application.

- [ ] **Step 4: Keep migrations out of application startup**

The normal entrypoint starts only the API. Add a separate explicit command for `prisma migrate deploy`; never run migrations on every container start or health-check restart.

- [ ] **Step 5: Build and scan locally**

Run the image with a local PostgreSQL container, verify both health endpoints, send SIGTERM and confirm graceful connection close, inspect image history/files for secrets, and run the chosen container vulnerability scanner with documented severity policy.

- [ ] **Step 6: Verify resource usage**

Measure cold start, idle/peak memory, CPU, DB connection count, and image size under a representative smoke workload. Record whether Lightsail Micro has at least 30% memory headroom; choose the next plan if not.

- [ ] **Step 7: Commit**

```bash
git add apps/api/Dockerfile apps/api/.dockerignore apps/api/docker-entrypoint.sh apps/api/src/config apps/api/package.json package.json .gitignore docs/operations/container-image.md
git commit -m "build: add hardened API production image"
```

### Task 2: Define AWS Account, IAM, Budget, and Resource Baseline

**Files:**
- Create: `infra/aws/README.md`
- Create: `infra/aws/iam/github-oidc-trust.json`
- Create: `infra/aws/iam/github-deploy-policy.json`
- Create: `infra/aws/scripts/check-prerequisites.sh`
- Create: `docs/operations/aws-access-and-budget.md`

**Interfaces:**
- Consumes: AWS account, GitHub repository identity, `ap-northeast-2`
- Produces: least-privilege GitHub deployment role, human administrator/MFA requirements, tagging convention, monthly budget alarms, prerequisite verification script

- [ ] **Step 1: Define account and human-access controls**

Require root-account MFA with no routine use, individual IAM Identity Center/IAM users with MFA, no shared users, billing alerts, and break-glass documentation. Define tags `Project=my-plan`, `Environment=production`, `ManagedBy=<method>`, and `Owner`.

- [ ] **Step 2: Create a monthly budget and anomaly alerts**

Set user-approved monthly forecast/actual thresholds and billing recipients before creating compute/database resources. Include RDS, Lightsail, data transfer, DNS, snapshots, and tax/currency variance; avoid promising a fixed total because regional pricing changes.

- [ ] **Step 3: Configure GitHub OIDC trust**

Restrict role assumption to the exact repository, protected production environment, intended branch/tag workflow, and audience. Do not allow arbitrary forks or pull requests to assume the production role.

- [ ] **Step 4: Define least-privilege deployment permissions**

Allow only required Lightsail container image/deployment reads/writes, health inspection, tightly scoped RDS describe/migration connectivity support, and approved secret retrieval/injection path. Explicitly deny IAM mutation, broad RDS deletion, snapshot deletion, and unrelated regions/resources.

- [ ] **Step 5: Add prerequisite checks**

Verify active account/region, default VPC presence, Lightsail availability, AWS CLI version, OIDC provider/role, unexpired domain control, service quotas, and tags. Exit without mutation when any prerequisite is missing.

- [ ] **Step 6: Dry-run and review policies**

Use IAM policy validation/simulation for allowed deployment calls and representative denied calls. Obtain human approval before applying IAM or budgets.

- [ ] **Step 7: Commit**

```bash
git add infra/aws docs/operations/aws-access-and-budget.md
git commit -m "ops: define AWS access and budget controls"
```

### Task 3: Provision Private RDS PostgreSQL and Lightsail VPC Peering

**Files:**
- Create: `infra/aws/scripts/create-networking.sh`
- Create: `infra/aws/scripts/create-rds.sh`
- Create: `infra/aws/scripts/verify-rds-network.sh`
- Create: `infra/aws/config/production.example.env`
- Create: `docs/operations/rds-provisioning.md`

**Interfaces:**
- Consumes: default VPC in `ap-northeast-2`, Lightsail regional VPC, approved DB sizing
- Produces: peering enabled, private RDS PostgreSQL endpoint, restricted security group, encrypted storage, managed/rotated master credential, application DB role

- [ ] **Step 1: Resolve and record network ranges**

Discover the default VPC/subnets and Lightsail VPC CIDR for Seoul; verify non-overlap and DNS resolution behavior. Do not hardcode an assumed CIDR before discovery.

- [ ] **Step 2: Enable Lightsail VPC peering**

Enable the account-level Seoul-region peering relationship to the default VPC and verify route/DNS state. Make the script idempotent and fail safely if the default VPC is absent or ranges overlap.

- [ ] **Step 3: Create the RDS security group**

Allow inbound PostgreSQL 5432 only from the verified Lightsail peered network/security source supported by the final topology and approved operator access path. Keep all other inbound closed; allow required outbound responses.

- [ ] **Step 4: Create encrypted non-public RDS PostgreSQL**

Use the same supported major PostgreSQL version as local, `db.t4g.micro` or the smallest measured suitable class, Single-AZ, gp3 with at least the AWS-required minimum storage, storage autoscaling, encryption, `PubliclyAccessible=false`, 7-day backup retention, deletion protection, performance/monitoring settings approved for cost, and no auto minor upgrade during an uncontrolled window.

- [ ] **Step 5: Create least-privilege application and migration roles**

Use the RDS master credential only for bootstrap/rotation. Create an application role limited to runtime schema operations and a separate migration role with DDL privileges. Do not use the master user in `DATABASE_URL`.

- [ ] **Step 6: Verify network isolation**

From an untrusted public network, assert the RDS endpoint/5432 is unreachable. From a temporary Lightsail resource/container in the peered region, assert TLS PostgreSQL connection works with the application role. Verify non-TLS connection is rejected when the chosen RDS parameter policy requires SSL.

- [ ] **Step 7: Document credential rotation and teardown safeguards**

Record where the managed master secret resides, how application/migration credentials are rotated without logging them, final-snapshot naming, deletion-protection removal approval, and recovery if peering is disabled.

- [ ] **Step 8: Commit**

```bash
git add infra/aws docs/operations/rds-provisioning.md
git commit -m "ops: provision private RDS network plan"
```

### Task 4: Provision Lightsail Container Service, HTTPS, and Runtime Configuration

**Files:**
- Create: `infra/aws/scripts/create-lightsail-service.sh`
- Create: `infra/aws/scripts/push-image.sh`
- Create: `infra/aws/scripts/deploy-lightsail.sh`
- Create: `infra/aws/scripts/configure-domain.sh`
- Create: `infra/aws/templates/lightsail-deployment.example.json`
- Create: `docs/operations/lightsail-deployment.md`

**Interfaces:**
- Consumes: versioned API image, private RDS endpoint/role, domain control
- Produces: Lightsail Container Service in Seoul, public endpoint on app port, `/health/ready` deployment health check, validated TLS certificate, `api.<domain>` assignment

- [ ] **Step 1: Create the container service idempotently**

Provision the measured power/scale in `ap-northeast-2`, one node initially, project/environment tags, and no extra public containers. Capture the default service domain and private-domain behavior.

- [ ] **Step 2: Define a sanitized deployment template**

Set image tag, port 4000, public endpoint, command, and health check path `/health/ready` with thresholds allowing normal cold start but rejecting DB-unready revisions. Keep secret values as runtime placeholders and never commit a rendered deployment JSON.

- [ ] **Step 3: Define the initial secret injection procedure**

Retrieve/generate production secrets through the approved encrypted systems and inject them into the Lightsail deployment without printing them. Restrict Lightsail read/deploy IAM access, mask CI values, rotate DB/JWT/OAuth secrets on schedule, and document the limitation that container environment values lack ECS task-role secret delivery.

- [ ] **Step 4: Push the commit-tagged image**

Push `my-plan-api:<full-commit-sha>` to the Lightsail container image store, verify digest, scan result, architecture, and provenance. Preserve at least the currently deployed and previous known-good tags.

- [ ] **Step 5: Deploy and verify default HTTPS endpoint**

Deploy the candidate, wait for Lightsail `Ready`, assert liveness/readiness and a non-sensitive API response over the default HTTPS domain, and confirm plain HTTP is not the production application path.

- [ ] **Step 6: Create and validate the custom-domain certificate**

Request a Lightsail certificate for `api.<domain>`, add validation DNS records, wait for validation, attach it to the service, and assign the domain. Support Route 53 or the existing DNS provider without requiring a nameserver migration.

- [ ] **Step 7: Verify DNS and TLS**

Assert correct alias/CNAME resolution, valid certificate chain/SAN/expiry, TLS-only API access, no mixed-content browser error from Vercel, and successful `/health/ready` at the custom domain.

- [ ] **Step 8: Commit**

```bash
git add infra/aws docs/operations/lightsail-deployment.md
git commit -m "ops: define Lightsail container and HTTPS deployment"
```

### Task 5: Add Gated GitHub Actions CI/CD, Migrations, Smoke Tests, and Rollback

**Files:**
- Create: `.github/workflows/api-ci.yml`
- Create: `.github/workflows/api-production-deploy.yml`
- Create: `infra/aws/scripts/run-production-migration.sh`
- Create: `infra/aws/scripts/smoke-production.sh`
- Create: `infra/aws/scripts/rollback-lightsail.sh`
- Create: `docs/operations/production-release.md`

**Interfaces:**
- Consumes: protected GitHub production environment, OIDC role, commit-tagged image, migration credential
- Produces: verified build pipeline, manual production approval, one-run migration lock, health-gated deployment, previous-revision rollback

- [ ] **Step 1: Add pull-request and main CI**

Run frozen pnpm install, lint, typecheck, unit/integration/E2E tests with ephemeral PostgreSQL, build, Docker build, vulnerability scan, migration drift/status check, and secret scan. Do not grant AWS production credentials to pull-request jobs.

- [ ] **Step 2: Add protected production workflow entry**

Allow deployment only for a tested commit on the protected branch/tag, require GitHub environment approval, assume AWS role through OIDC, verify region/account/resource tags, and record current Lightsail deployment/image before mutation.

- [ ] **Step 3: Add pre-migration backup and compatibility gate**

For schema-changing releases, take/verify a manual RDS snapshot, inspect pending Prisma migrations, reject destructive/unreviewed SQL, and require expand/migrate/contract compatibility with the currently running API.

- [ ] **Step 4: Run production migration separately**

Execute `prisma migrate deploy` once using the migration role from an approved network path that can reach private RDS. Use a PostgreSQL advisory lock to prevent concurrent migration workflows. On failure, stop before application deployment and leave the current API running.

- [ ] **Step 5: Deploy and health-gate the candidate**

Push/deploy the commit-tagged image, wait for service readiness, run liveness/readiness, CORS, authentication-cookie, public place, and non-mutating API smoke tests. Never create production visits/posts as generic smoke data.

- [ ] **Step 6: Implement rollback**

If deployment/readiness/smoke checks fail, redeploy the recorded previous image/config and verify health. Do not automatically reverse database migrations; forward-fix or restore is a separate human-approved incident action.

- [ ] **Step 7: Test the pipeline failure paths in staging/dry run**

Exercise test failure, scan failure, OIDC denial, migration failure, unready container, smoke failure, and successful rollback. Confirm secrets are masked and no rendered deployment file is retained as a public artifact.

- [ ] **Step 8: Commit**

```bash
git add .github/workflows infra/aws/scripts docs/operations/production-release.md
git commit -m "ci: add gated Lightsail production deployment"
```

### Task 6: Configure Monitoring, Alerts, Backups, and Restore Drills

**Files:**
- Create: `infra/aws/scripts/configure-alerts.sh`
- Create: `infra/aws/scripts/verify-backups.sh`
- Create: `infra/aws/scripts/restore-drill.sh`
- Create: `docs/operations/monitoring-and-alerts.md`
- Create: `docs/operations/rds-restore.md`

**Interfaces:**
- Consumes: Lightsail service metrics/logs, RDS events/metrics/backups, external HTTPS endpoint
- Produces: actionable alerts, sanitized logs, external uptime check, verified point-in-time restore runbook with measured RTO/RPO

- [ ] **Step 1: Configure application and Lightsail monitoring**

Use structured stdout/stderr logs with request correlation IDs and redaction. Configure available Lightsail alarms for CPU/memory-equivalent service metrics, health/unavailability, and capacity signals; add an external HTTPS check for `/health/live` and `/health/ready` without exposing secret details.

- [ ] **Step 2: Configure RDS monitoring and events**

Alert on CPU, free storage, connections, memory, replication/backup events where applicable, failed backups, maintenance, and unexpected restart. Set thresholds from measured baseline and instance limits, not generic percentages alone.

- [ ] **Step 3: Verify automated backups and manual snapshot workflow**

Assert backup retention is 7 days, latest restorable time advances, encryption is enabled, and a pre-release manual snapshot can be created/tagged. Document that point-in-time restore creates a new DB instance rather than modifying the source.

- [ ] **Step 4: Perform a point-in-time restore drill**

Create identifiable non-sensitive test data, record the target instant, mutate it, restore RDS to a new isolated instance at the target time, connect from an approved temporary resource, run schema/data integrity checks, and delete the restored drill instance only after approval.

- [ ] **Step 5: Measure recovery objectives**

Record backup lag/RPO, restore duration/RTO, DNS/config switch steps, connection-string rotation, migration compatibility, validation checklist, and cost of retained drill resources. Update the runbook from observed results.

- [ ] **Step 6: Test alert delivery**

Trigger safe synthetic failures for endpoint health, high resource signal where practical, and notification delivery. Ensure alerts identify service/environment/runbook without including request bodies, coordinates, tokens, or secrets.

- [ ] **Step 7: Commit**

```bash
git add infra/aws/scripts docs/operations/monitoring-and-alerts.md docs/operations/rds-restore.md
git commit -m "ops: add monitoring and tested RDS recovery"
```

### Task 7: Configure Vercel, OAuth Providers, CORS, Cookies, and Production Privacy

**Files:**
- Create: `docs/operations/vercel-and-oauth-production.md`
- Create: `infra/aws/scripts/verify-production-security.sh`
- Modify: `apps/api/.env.example`
- Modify: `apps/web/.env.example`

**Interfaces:**
- Consumes: Vercel production URL/custom domain, Lightsail API domain, three provider consoles
- Produces: exact production origins/callbacks, production cookie policy, verified browser/API integration, privacy-safe headers

- [ ] **Step 1: Configure production web/API variables**

Set Vercel `NEXT_PUBLIC_API_URL=https://api.<domain>` and API `FRONTEND_URL=https://<web-domain>` with exact origins. Keep provider/client secrets only in API runtime configuration.

- [ ] **Step 2: Update provider callback registrations**

Register exact HTTPS callbacks for Naver, Kakao, and Google; remove obsolete callbacks after rollback window; verify allowed origins and consent-screen production status without broad wildcard domains.

- [ ] **Step 3: Verify CORS and cookie behavior**

Test allowed Vercel/custom origin with credentials, blocked unknown/null origins, Secure HttpOnly SameSite cookie attributes, refresh path, logout clearing, OAuth redirect/callback, and no token in URL/local storage.

- [ ] **Step 4: Configure security and privacy headers**

Verify HSTS only after HTTPS/domain stability, content-type protection, referrer policy, frame policy/CSP appropriate to map/OAuth providers, no server banner, and cache prevention for authenticated/private responses.

- [ ] **Step 5: Run all three production sandbox/test-user flows**

Verify first login, repeat login, explicit account linking, logout/refresh, private profile, account deletion, and provider failure redirects without recording real secrets or personal payloads.

- [ ] **Step 6: Verify location privacy in production telemetry**

Submit accepted/rejected synthetic field checks with approved test accounts and confirm exact GPS coordinates, addresses, profile data, OAuth payloads, and tokens are absent from Lightsail logs, alerts, analytics, and CI artifacts.

- [ ] **Step 7: Commit**

```bash
git add docs/operations/vercel-and-oauth-production.md infra/aws/scripts/verify-production-security.sh apps/api/.env.example apps/web/.env.example
git commit -m "ops: document production web and OAuth integration"
```

### Task 8: Run Staged Cutover, Rollback Drill, Cost Review, and Handoff

**Files:**
- Create: `docs/operations/production-cutover.md`
- Create: `docs/operations/rollback-and-incidents.md`
- Create: `docs/operations/monthly-aws-review.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: verified container, RDS, CI/CD, monitoring, domain, OAuth integration
- Produces: approved go-live checklist, rollback evidence, monthly cost/security/backup checklist, ECS migration triggers

- [ ] **Step 1: Complete a production-like staging rehearsal**

Use isolated data/resources or a temporary deployment to run migrations, deployment, smoke/E2E flows, owner transitions, visit concurrency, community moderation, backup, and rollback. Do not copy real production personal data into staging.

- [ ] **Step 2: Define go/no-go checks**

Require passing quality gates, healthy DB/API, validated backups, monitored endpoint, provider callbacks, domain/TLS, privacy log review, tested rollback, budget alerts, operator contacts, and no unresolved critical/high vulnerabilities.

- [ ] **Step 3: Execute low-traffic cutover**

Lower DNS TTL in advance if applicable, deploy the approved commit, apply only approved migrations, switch production API URL/domain, monitor health/errors/DB connections/login/visit latency, and keep the prior image and DB snapshot available.

- [ ] **Step 4: Perform rollback drill after successful deployment**

Redeploy the previous compatible image, verify application health/data compatibility, then return to the approved release. For incompatible schema incidents, exercise the documented human-approved forward-fix or new-instance restore path instead of destructive migration rollback.

- [ ] **Step 5: Establish monthly review**

Review Lightsail/RDS utilization and cost, backup/restorable time, restore-drill freshness, certificate/domain expiry, OAuth keys, IAM/OIDC access, vulnerabilities, database storage/connections, logs/alerts, rejected GPS patterns, and data-retention jobs.

- [ ] **Step 6: Define ECS Fargate migration triggers**

Escalate from Lightsail when runtime secret delivery needs task roles/Secrets Manager, multiple independently scaling processes are required, autoscaling/ALB/private services become necessary, deployment controls exceed Lightsail capability, or measured capacity/reliability requirements justify added cost and complexity.

- [ ] **Step 7: Run final production verification**

Run non-destructive API/browser checks, inspect alarms and latest restorable time, confirm previous image availability, and record exact deployed Git SHA, migration version, image digest, resource identifiers, and owners in the handoff.

- [ ] **Step 8: Commit**

```bash
git add docs/operations README.md
git commit -m "docs: add production cutover and AWS review runbooks"
```
