# DevTaskHub — Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         INTERNET / CLIENTS                              │
│                                                                         │
│   Browser (Team)          Browser (Partner)        Mobile / API Client  │
│        │                        │                         │             │
└────────┼────────────────────────┼─────────────────────────┼─────────────┘
         │                        │                         │
         ▼                        ▼                         │
┌────────────────┐   ┌────────────────────┐                 │
│  Next.js Web   │   │  Next.js Partner   │                 │
│  App :3000     │   │  Portal :3002      │                 │
│  (Tailwind)    │   │  (Scoped access)   │                 │
└───────┬────────┘   └────────┬───────────┘                 │
        │                     │                             │
        └──────────┬──────────┘                             │
                   │                                        │
                   ▼                                        ▼
         ┌─────────────────────────────────────────────────────┐
         │                  NestJS API  :3001                  │
         │                                                     │
         │  ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐  │
         │  │  Auth   │ │  Tasks   │ │ Projects │ │ Notifs │  │
         │  │ Module  │ │  Module  │ │  Module  │ │ Module │  │
         │  └────┬────┘ └────┬─────┘ └────┬─────┘ └───┬────┘  │
         │       │           │             │           │       │
         │  ┌────▼───────────▼─────────────▼───────────▼────┐  │
         │  │              Services Layer (SOLID)            │  │
         │  │  TaskDependencyService ← DAG (topological sort)│  │
         │  │  NotificationsService  ← MinHeap (priority Q)  │  │
         │  │  SearchService         ← Trie (prefix search)  │  │
         │  └────────────────────────────────────────────────┘  │
         └──────────────┬──────────────────────┬────────────────┘
                        │                      │
            ┌───────────▼──────┐   ┌───────────▼──────┐
            │   PostgreSQL     │   │     Redis         │
            │   (TypeORM)      │   │   (Cache / Queue) │
            │                  │   │                   │
            │  organizations   │   │  - Response cache │
            │  users           │   │  - Session store  │
            │  workspaces      │   │  - Rate limit ctx │
            │  projects        │   └───────────────────┘
            │  tasks           │
            │  task_deps (DAG) │
            │  comments        │
            │  notifications   │
            │  refresh_tokens  │
            └──────────────────┘


## AWS Production Topology

         ┌──────────────────────────────────────────────────────┐
         │                      AWS Cloud                       │
         │                                                      │
         │  ┌──────────────┐    ┌──────────────────────────┐   │
         │  │ CloudFront   │    │        VPC               │   │
         │  │ (CDN + WAF)  │    │                          │   │
         │  └──────┬───────┘    │  ┌─────────────────────┐ │   │
         │         │            │  │   ECS Cluster        │ │   │
         │         │            │  │                      │ │   │
         │         ▼            │  │  ┌──────┐ ┌───────┐  │ │   │
         │  ┌──────────────┐    │  │  │ API  │ │  Web  │  │ │   │
         │  │   ALB        │────┼──┼──│ Task │ │ Task  │  │ │   │
         │  │(Load Balancer│    │  │  │:3001 │ │:3000  │  │ │   │
         │  └──────────────┘    │  │  └──┬───┘ └───────┘  │ │   │
         │                      │  └─────┼─────────────────┘ │   │
         │                      │        │                    │   │
         │                      │  ┌─────▼──────┐            │   │
         │                      │  │  RDS        │            │   │
         │                      │  │  PostgreSQL │            │   │
         │                      │  │  (Multi-AZ) │            │   │
         │                      │  └─────────────┘            │   │
         │                      │                             │   │
         │                      │  ┌──────────────┐           │   │
         │                      │  │ ElastiCache  │           │   │
         │                      │  │   Redis      │           │   │
         │                      │  └──────────────┘           │   │
         │                      │                             │   │
         │  ┌──────────────┐    │  ┌──────────────┐           │   │
         │  │     S3       │    │  │   Secrets    │           │   │
         │  │ (file uploads│    │  │   Manager    │           │   │
         │  │  + static)   │    │  └──────────────┘           │   │
         │  └──────────────┘    └────────────────────────────┘   │
         │                                                        │
         │  ┌──────────────┐    ┌──────────────┐                  │
         │  │   ECR        │    │  CloudWatch  │                  │
         │  │ (Docker imgs)│    │  (Logs+Alarms│                  │
         │  └──────────────┘    └──────────────┘                  │
         └──────────────────────────────────────────────────────┘


## CI/CD Pipeline (GitHub Actions)

  git push → main
       │
       ▼
  ┌─────────────────────────────────────────────────────────┐
  │  Job 1: test                                            │
  │  ├── npm ci                                             │
  │  ├── eslint                                             │
  │  ├── jest unit tests (DAG, MinHeap, Trie, services)     │
  │  └── upload coverage to Codecov                         │
  └──────────────────────────┬──────────────────────────────┘
                             │ on success
                             ▼
  ┌─────────────────────────────────────────────────────────┐
  │  Job 2: build                                           │
  │  ├── aws-actions/configure-aws-credentials (OIDC)       │
  │  ├── docker build apps/api  → ECR devtaskhub-api:sha    │
  │  └── docker build apps/web  → ECR devtaskhub-web:sha    │
  └──────────────────────────┬──────────────────────────────┘
                             │ on success
                             ▼
  ┌─────────────────────────────────────────────────────────┐
  │  Job 3: deploy (environment: production)                │
  │  ├── aws ecs update-service devtaskhub-api              │
  │  ├── aws ecs update-service devtaskhub-web              │
  │  └── aws ecs wait services-stable                       │
  └─────────────────────────────────────────────────────────┘


## Database Schema (ERD — simplified)

  organizations ──< organization_members >── users
       │                                       │
       └──< workspaces ──< projects ──< tasks ─┤
                                        │      │
                               task_deps│   comments
                              (DAG edges│   notifications
                               for topo │   file_attachments
                               sort)    │   labels (M:M)
                                        │
                               refresh_tokens
                               partner_invites


## DSA Integration Points

  1. Task Dependencies → DAG (Directed Acyclic Graph)
     File: src/shared/dsa/dag.ts
     Used: TaskDependencyService.validateCanComplete()
           TaskDependencyService.getExecutionOrder()  ← topological sort
           TaskDependencyService.addDependencies()    ← cycle detection

  2. Notification Delivery → MinHeap (Priority Queue)
     File: src/shared/dsa/min-heap.ts
     Used: NotificationsService.enqueue()   ← push with priority
           NotificationsService.drainQueue() ← pop highest priority first

  3. Task/Project Search → Trie
     File: src/shared/dsa/trie.ts
     Used: SearchService (future) — prefix search over task titles


## SOLID Principles Map

  S — Single Responsibility
      TaskDependencyService  handles only dependency graph logic
      NotificationsService   handles only notification delivery
      TasksService           handles only task CRUD + orchestration

  O — Open/Closed
      NotificationChannel interface: add Slack/Email/SMS without touching
      NotificationsService

  L — Liskov Substitution
      EmailNotifier, SlackNotifier both implement INotifier interface;
      swap freely in NotificationsModule

  I — Interface Segregation
      IPartnerService (scoped read-only) ≠ IUserService (full admin)

  D — Dependency Inversion
      All services depend on Repository<Entity> abstractions injected
      by NestJS DI container, not concrete implementations
```
