# DevTaskHub — CLAUDE.md

Multi-tenant SaaS project management platform. NPM workspaces monorepo with three apps:
- `apps/api` — NestJS 10, PostgreSQL 16, Redis 7 (port 3001)
- `apps/web` — Next.js 14 App Router (port 3000)
- `apps/partner-portal` — Next.js 14 minimal (port 3002)

---

## Local Development

```bash
# 1. Start infrastructure
docker compose up -d postgres redis

# 2. Start apps (separate terminals)
npm run dev:api
npm run dev:web
npm run dev:partner

# Swagger docs
open http://localhost:3001/api/docs
```

All dependencies are hoisted to the root `node_modules` via npm workspaces. Never run `npm install` inside individual app folders — always run from root.

---

## Pre-Push Checklist

Before pushing any feature branch:

```bash
# 1. Lint all workspaces
npm run lint

# 2. Unit tests
npm run test:api

# 3. Type check web app
cd apps/web && npx tsc --noEmit
cd apps/partner-portal && npx tsc --noEmit

# 4. E2E tests (requires running dev stack)
npm run test:e2e
```

All four must pass. The CI pipeline enforces these as a quality gate — a PR that skips any of them will be blocked from merging.

---

## Git Workflow

- Branch naming: `feature/<name>`, `fix/<name>`, `chore/<name>`
- Target branch for PRs: `develop` (not `main` directly)
- `main` deploys to production after manual approval — never push directly to it
- Squash-merge feature branches; keep the commit history on `develop` and `main` clean
- Write PR descriptions that explain *why*, not just what changed

---

## API (NestJS) Conventions

### Module structure
Every feature module must have this layout:
```
modules/<feature>/
├── <feature>.module.ts
├── <feature>.controller.ts
├── <feature>.service.ts
├── dto/
│   ├── create-<feature>.dto.ts
│   └── update-<feature>.dto.ts
└── <feature>.service.spec.ts
```

### Multi-tenancy — most important rule
Every query that touches organization-scoped data **must** include `organizationId` in the WHERE clause. The `TenantGuard` sets `req.user.organizationId` on every authenticated request. Do not rely on the user providing an org ID in the request body — always take it from `@CurrentUser()`.

```typescript
// Correct
findAll(organizationId: string) {
  return this.repo.find({ where: { organization: { id: organizationId } } });
}

// Wrong — leaks cross-tenant data
findAll() {
  return this.repo.find();
}
```

### DTOs and validation
- All controller inputs must be typed as DTO classes with `class-validator` decorators
- Never accept a plain `object` or `any` as a controller parameter
- Use `@IsUUID()` for ID fields, `@IsEnum()` for enum fields
- The global `ValidationPipe` with `whitelist: true` strips unknown fields automatically

### Response shape
The `TransformInterceptor` wraps all responses:
```json
{ "success": true, "data": <payload>, "timestamp": "..." }
```
Never return raw objects directly from controllers — they get wrapped automatically. Errors are handled by `GlobalExceptionFilter`.

### Database migrations
- `synchronize: true` is on in development for convenience
- Before merging any entity change that will go to production, generate a migration:
  ```bash
  npm run migration:generate --workspace=apps/api -- --name DescriptiveName
  ```
- Never rely on auto-sync in staging or production — `synchronize` is `false` there
- Always test `migration:run` and `migration:revert` locally before pushing

### Guards — don't skip them
- `JwtAuthGuard` — required on every protected endpoint
- `TenantGuard` — required on every endpoint that touches org data
- `RolesGuard` + `@Roles()` — required on any write/delete endpoint
- Public endpoints must be explicitly marked with `@Public()`

---

## Web App (Next.js) Conventions

### Data fetching
- Use TanStack React Query hooks (`useQuery`, `useMutation`) for all server state
- Custom hooks live in `src/hooks/` and wrap React Query — don't call the API client directly from components
- The Axios instance in `src/lib/` handles 401 token refresh silently; don't add auth retry logic elsewhere

### State management
- Zustand stores in `src/store/` are for client-only state (auth session, nav state)
- Do not put server data (tasks, projects, etc.) into Zustand — that belongs in React Query cache

### Forms
- All forms use React Hook Form + Zod schema validation
- Define Zod schemas co-located with the form component or in a `schema.ts` next to it
- Never use uncontrolled inputs for data that will be submitted to the API

### Route protection
- Protected routes live under `app/(dashboard)/`
- The dashboard layout handles auth redirection — don't add per-page redirect logic
- Organization and workspace context is provided by `src/context/` — use the context hooks, don't re-fetch from individual pages

### Styling
- Tailwind utility classes only — no inline `style` props, no CSS modules
- Use `clsx` + `tailwind-merge` (via the `cn()` utility) for conditional class names
- Reusable primitives (Button, Input, Modal, Badge) live in `src/components/ui/` — use them before creating new ones

---

## Module Federation (Partner Portal)

Module Federation via `@module-federation/nextjs-mf` is currently **disabled** — it is incompatible with the Next.js App Router. See `docs/adr/003-microfrontends.md` for context.

Do not attempt to re-enable it without first migrating to `@module-federation/enhanced`. As a workaround, the partner portal can be embedded as an iframe in the main app.

---

## Testing

### Unit tests (API)
- Test files: `*.spec.ts` co-located with the service they test
- Use `@nestjs/testing` `Test.createTestingModule()` — do not instantiate services directly
- Mock external dependencies (TypeORM repos, Stripe, S3) — do not hit real infrastructure in unit tests
- Run: `npm run test:api`

### E2E tests (Playwright)
- Tests live in `e2e/` at the repo root
- They run against a **live** local stack — both `dev:api` and `dev:web` must be running
- Auth helpers in `e2e/` handle login flows — reuse them, don't duplicate
- CI runs E2E only on `main` and `develop` with 2 retries; don't chase flaky failures locally with `--retries` — fix the underlying timing issue
- Run: `npm run test:e2e`

### Coverage
Coverage is uploaded to Codecov on CI (flag: `api`). Keep it from regressing — new service code needs accompanying tests.

---

## Security

- JWT secrets must be at least 32 characters — the `.env.example` placeholder values must never be used in staging or production
- Never log sensitive fields: passwords, JWT tokens, Stripe keys, AWS credentials
- File uploads go through S3 presigned URLs — never stream files through the API server
- Stripe webhook payloads must be verified with `STRIPE_WEBHOOK_SECRET` before processing
- The `TenantGuard` is the last line of defense against cross-tenant data leakage — test it for every new endpoint that introduces a new resource type
- `helmet` and `@nestjs/throttler` are global — do not disable them per-route without a documented reason

---

## Environment Variables

Never commit real secrets. The `.env` file at the repo root is gitignored. Use `.env.example` as the source of truth for required variables. When adding a new env var:
1. Add it to `.env.example` with a descriptive placeholder
2. Add it to `src/config/configuration.ts` typed accessor
3. Document it in this file under the relevant section

---

## CI/CD Pipeline

| Stage | Trigger | What runs |
|---|---|---|
| Quality Gate | every push/PR | lint, typecheck, unit tests |
| E2E | main/develop | Playwright against live stack |
| Build & Push | main only | Docker images pushed to ECR |
| Deploy Staging | main only | ECS update + smoke test |
| Deploy Production | main only | **Manual approval required** |

Do not merge to `main` unless the staging smoke test (`/api/v1/health/ready`) passes. Production deployments require a human reviewer to approve in GitHub Environments.

---

## Docker

```bash
# Start only infrastructure (recommended for local dev)
docker compose up -d postgres redis

# Start full stack via Docker (integration testing)
docker compose up -d

# Tear down
docker compose down

# View logs
docker compose logs -f api
```

The `version` field in `docker-compose.yml` will show a deprecation warning — it can be removed safely.
