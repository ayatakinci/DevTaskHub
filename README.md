# DevTaskHub

A production-grade, multi-tenant SaaS project management platform inspired by Linear and Jira. Built as a portfolio project to demonstrate full-stack engineering, DevOps, data structures & algorithms, and SOLID design principles.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Features](#features)
- [DSA Implementations](#dsa-implementations)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [CI/CD Pipeline](#cicd-pipeline)
- [API Reference](#api-reference)
- [ADRs](#adrs)

---

## Overview

DevTaskHub is a multi-tenant project management platform where organizations can manage workspaces, projects, and tasks. It supports role-based access control, a Kanban board with drag-and-drop, a Partner Portal for external collaborators, Stripe billing, S3 file attachments, and real-time notifications.

The system is deployed to AWS (ECS + RDS + ElastiCache + S3 + ECR) behind a 4-stage GitHub Actions CI/CD pipeline with a manual approval gate before production.

---

## Tech Stack

### Backend — `apps/api`

| Layer | Technology |
|---|---|
| Framework | [NestJS](https://nestjs.com/) 10 (TypeScript) |
| ORM | [TypeORM](https://typeorm.io/) + PostgreSQL 16 |
| Cache / Queue | Redis 7 |
| Auth | JWT (access + refresh tokens), bcrypt, SHA-256 token hashing |
| Validation | `class-validator` / `class-transformer` |
| File Storage | AWS S3 (presigned PUT/GET) |
| Payments | Stripe (webhooks + subscriptions) |
| API Docs | Swagger / OpenAPI 3 |
| Testing | Jest + Supertest |

### Frontend — `apps/web`

| Layer | Technology |
|---|---|
| Framework | [Next.js](https://nextjs.org/) 14 (App Router, TypeScript) |
| Styling | Tailwind CSS 3 |
| State | Zustand (auth + nav stores) |
| Data fetching | TanStack React Query v5 |
| Forms | React Hook Form + Zod |
| Drag & Drop | @dnd-kit/core + @dnd-kit/sortable |
| UI primitives | Radix UI (Dialog, Dropdown, Select, Tooltip) |
| HTTP client | Axios (with silent 401 refresh interceptor) |

### Partner Portal — `apps/partner-portal`

Separate Next.js 14 microfrontend running on port 3002. Exposes a `TaskList` federated component consumed by the main web app via Module Federation.

### DevOps

| Tool | Purpose |
|---|---|
| Docker Compose | Local development stack (postgres, redis, api, web, partner-portal) |
| GitHub Actions | 4-stage CI/CD pipeline |
| AWS ECS (Fargate) | Container orchestration |
| AWS RDS | Managed PostgreSQL |
| AWS ElastiCache | Managed Redis |
| AWS S3 | File storage |
| AWS ECR | Container registry |
| AWS IAM OIDC | Keyless CI/CD auth |
| Codecov | Coverage reporting |

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        Client Layer                              │
│  Next.js 14 (port 3000)          Partner Portal (port 3002)     │
│  App Router + React Query        Microfrontend (Module Fed.)     │
└────────────────────┬─────────────────────────┬───────────────────┘
                     │  REST / HTTP             │  REST / HTTP
┌────────────────────▼─────────────────────────▼───────────────────┐
│                      NestJS API (port 3001)                      │
│  Auth · Orgs · Workspaces · Projects · Tasks · Comments          │
│  Files · Notifications · Analytics · Search · Billing            │
│  PartnerInvites · Health                                         │
└────────────────┬──────────────────────┬──────────────────────────┘
                 │                      │
    ┌────────────▼────────┐   ┌─────────▼────────┐
    │  PostgreSQL 16       │   │  Redis 7          │
    │  (TypeORM entities)  │   │  (cache / queues) │
    └─────────────────────┘   └──────────────────┘
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for full ASCII diagrams including AWS topology, CI/CD flow, ERD, and DSA+SOLID mapping.

---

## Features

### Core

- **Multi-tenancy** — Organizations → Workspaces → Projects → Tasks hierarchy with complete data isolation via `TenantGuard`
- **JWT Auth** — Access + refresh token rotation with bcrypt hashing; tokens invalidated on logout
- **Role-based access** — Owner, Admin, Member, Partner roles enforced on every endpoint
- **Kanban board** — Drag-and-drop status changes (Todo → In Progress → In Review → Done) powered by @dnd-kit
- **Task system** — Priority, labels, assignees, due dates, dependencies (DAG validation), comments, file attachments
- **Onboarding wizard** — Two-step org + workspace creation for new users with slug auto-generation

### Advanced

- **Partner Portal** — External collaborators get a scoped view of only their assigned tasks via an invite-link flow
- **Module Federation** — Partner portal exposes `TaskList` as a federated remote; web app consumes it at runtime
- **Workspace switcher** — Dropdown in the sidebar to jump between all orgs and workspaces in one click
- **Analytics endpoint** — Aggregated task counts by status, priority, and assignee per workspace
- **Search (Trie)** — Prefix search across task and project titles using an in-memory Trie
- **Stripe billing** — Subscription management with webhook handling for plan upgrades/downgrades
- **S3 uploads** — Presigned PUT for direct client-to-S3 upload; presigned GET for secure downloads
- **Structured logging** — `requestId`-tagged JSON logs via `RequestLoggerMiddleware` on every API request
- **Health checks** — `/api/v1/health` (liveness) and `/api/v1/health/ready` (readiness with DB ping)

---

## DSA Implementations

| File | Structure | Used For |
|---|---|---|
| `src/shared/dsa/dag.ts` | Directed Acyclic Graph (Kahn's topological sort) | Task dependency cycle detection |
| `src/shared/dsa/min-heap.ts` | Binary min-heap (priority queue) | Notification delivery ordering |
| `src/shared/dsa/trie.ts` | Trie (prefix tree) | Task and project title search |

All three have accompanying Jest unit tests (`*.spec.ts`).

---

## Project Structure

```
devtaskhub/
├── apps/
│   ├── api/                    # NestJS backend
│   │   └── src/
│   │       ├── common/         # Guards, decorators, filters, pipes, middleware
│   │       ├── config/         # Configuration modules (DB, JWT, S3, Stripe, Redis)
│   │       ├── database/       # TypeORM entities & migrations
│   │       ├── modules/        # Feature modules (auth, orgs, workspaces, …)
│   │       └── shared/         # DSA implementations, utilities
│   │
│   ├── web/                    # Next.js 14 main frontend
│   │   └── src/
│   │       ├── app/            # App Router pages and layouts
│   │       │   ├── (dashboard)/         # Authenticated layout group
│   │       │   │   ├── [orgSlug]/
│   │       │   │   │   └── [workspaceSlug]/   # Projects, Kanban, Analytics
│   │       │   ├── auth/                # Login / Register
│   │       │   └── onboarding/          # New-user setup wizard
│   │       ├── components/     # UI components (kanban, layout, tasks, ui)
│   │       ├── context/        # OrgWorkspaceContext (slug→UUID resolution)
│   │       ├── hooks/          # React Query hooks (useProjects, useTasks, …)
│   │       ├── lib/            # Axios API client
│   │       ├── store/          # Zustand stores (auth, nav)
│   │       └── types/          # Shared TypeScript types
│   │
│   └── partner-portal/         # Next.js 14 Partner microfrontend (port 3002)
│
├── e2e/                        # Playwright E2E test suite
│   ├── auth.spec.ts
│   ├── onboarding.spec.ts
│   ├── projects.spec.ts
│   └── helpers.ts
│
├── docs/
│   └── adr/                    # Architecture Decision Records
│       ├── 001-multi-tenancy.md
│       ├── 002-auth-strategy.md
│       └── 003-microfrontends.md
│
├── infra/                      # AWS/Terraform infrastructure (future)
├── docker-compose.yml
├── playwright.config.ts
├── ARCHITECTURE.md
└── package.json                # npm workspaces root
```

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- npm ≥ 10
- Docker & Docker Compose

### 1 — Clone and install

```bash
git clone https://github.com/your-username/devtaskhub.git
cd devtaskhub
npm install
```

### 2 — Configure environment variables

```bash
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env — see Environment Variables section below
```

### 3 — Start the full stack with Docker Compose

```bash
npm run docker:up
```

This starts PostgreSQL, Redis, the NestJS API (port 3001), the Next.js web app (port 3000), and the Partner Portal (port 3002).

### 4 — Run services individually (development)

```bash
# In separate terminals:
npm run dev:api        # NestJS with hot-reload
npm run dev:web        # Next.js dev server (port 3000)
npm run dev:partner    # Partner Portal dev server (port 3002)
```

### 5 — Run tests

```bash
# API unit tests
npm run test:api

# E2E tests (requires running stack)
npm run test:e2e
```

### 6 — API documentation

With the API running, visit [http://localhost:3001/api/docs](http://localhost:3001/api/docs) for the Swagger UI.

---

## Environment Variables

### `apps/api/.env`

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=devtaskhub
DB_PASSWORD=devtaskhub_secret
DB_NAME=devtaskhub_db

# JWT
JWT_ACCESS_SECRET=change_me_access
JWT_REFRESH_SECRET=change_me_refresh
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# AWS S3
AWS_REGION=eu-west-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=devtaskhub-files

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# App
NODE_ENV=development
PORT=3001
```

### `apps/web/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
```

---

## CI/CD Pipeline

The GitHub Actions workflow (`.github/workflows/ci-cd.yml`) runs in four stages:

```
push/PR
  │
  ▼
[1] quality          Lint · TypeCheck · Unit Tests (API + Web)
                     Runs on every push and PR
  │  needs: quality
  ▼
[2] e2e              Playwright E2E tests against real stack
                     Runs on main and develop branches only
  │  needs: [quality, e2e]
  ▼
[3] build            Docker build + push to AWS ECR
                     Runs on main only
  │  needs: build
  ▼
[4a] deploy-staging  Force-deploy to staging ECS + smoke test
  │  needs: deploy-staging
  ▼
[4b] deploy-prod     Manual approval gate → production ECS deploy
```

AWS authentication uses OIDC (no long-lived keys stored in secrets).

---

## API Reference

Base URL: `http://localhost:3001/api/v1`

| Module | Endpoints |
|---|---|
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` |
| **Organizations** | `GET /organizations`, `POST /organizations`, `GET /organizations/:id` |
| **Workspaces** | `GET /organizations/:orgId/workspaces`, `POST …`, `GET …/:slug`, `PATCH …/:id`, `DELETE …/:id` |
| **Projects** | `GET /workspaces/:wsId/projects`, `POST …`, `PATCH …/:id`, `DELETE …/:id` |
| **Tasks** | `GET /projects/:projectId/tasks`, `POST …`, `PATCH …/:id`, `DELETE …/:id` |
| **Comments** | `GET /tasks/:taskId/comments`, `POST …`, `PATCH …/:id`, `DELETE …/:id` |
| **Files** | `POST /tasks/:taskId/attachments/upload-url`, `POST …/confirm`, `GET …/:fileId/download-url` |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| **Analytics** | `GET /workspaces/:wsId/analytics` |
| **Search** | `GET /search?q=:query&workspaceId=:id` |
| **Billing** | `POST /billing/checkout`, `POST /billing/portal`, `POST /billing/webhook` |
| **Partner Invites** | `POST /organizations/:orgId/partner-invites`, `GET /partner-invites/:token/accept`, `POST …/accept` |
| **Health** | `GET /health`, `GET /health/ready` |

Full interactive docs at `/api/docs` (Swagger UI).

---

## ADRs

Architecture Decision Records live in `docs/adr/`:

| ADR | Decision |
|---|---|
| [001](docs/adr/001-multi-tenancy.md) | Multi-tenancy via shared schema with org/workspace foreign keys + TenantGuard |
| [002](docs/adr/002-auth-strategy.md) | JWT access + refresh rotation with SHA-256 token hashing in DB |
| [003](docs/adr/003-microfrontends.md) | Module Federation for partner portal — remote exposes `TaskList`, host consumes at runtime |

---

## License

MIT
