# ADR 001 — Multi-Tenancy Strategy

**Date:** 2024-07  
**Status:** Accepted  
**Deciders:** Architecture review

---

## Context

DevTaskHub is a multi-tenant SaaS platform. Every tenant (organization) must be completely isolated from every other tenant: their data must not be readable, writable, or even enumerable by users outside that organization.

There are three standard strategies for multi-tenant relational databases:

| Strategy | Isolation | Ops complexity | Cost |
|---|---|---|---|
| Separate DB per tenant | Strongest | Highest (N connections, N migration runs) | Expensive |
| Separate schema per tenant | Strong | High (schema-per-tenant migrations) | Medium |
| Shared schema + `organizationId` column | Adequate | Low (single migration, normal ORM usage) | Lowest |

---

## Decision

**Shared DB, shared schema with `organizationId` enforced at the application layer via `TenantGuard`.**

Every request that accesses an organization-scoped resource must pass through `TenantGuard`, which:
1. Extracts the org identifier from route params (direct `organizationId`, `orgSlug`, or indirect via `workspaceId`)
2. Queries `organization_members` to confirm the requesting user belongs to that org
3. Attaches `req.organizationId` and `req.membership` for downstream guards and logging

All TypeORM queries in services are already scoped by `projectId` / `workspaceId`, which chain back to `organizationId` through the FK graph.

---

## Why not separate schema?

- **Migrations:** Prisma Migrate and TypeORM migrations run against a single schema. Per-tenant schemas require either a meta-migration runner or a background job for each new tenant — significant ops overhead for a portfolio project and most early-stage SaaS.
- **Connection pooling:** pgBouncer and RDS Proxy work cleanly with a single schema. Multiple schemas complicate the connection string per request.
- **ORM support:** TypeORM's `@Entity` decorators assume a single target schema. Supporting multiple schemas requires runtime schema switching, which is fragile.

---

## Consequences

- Every new entity **must** include a direct or indirect FK to `organizations`.  
- Services must not query across org boundaries — the TenantGuard enforces this at the HTTP layer, but service-layer tests (`tenant.guard.spec.ts`) explicitly assert cross-tenant access returns 403.
- Future migration to separate schemas is possible by extracting tenant-scoped connections — the TenantGuard already provides the `organizationId` per request, which is the only change needed to route to a different schema.

---

## Row-Level Security (future)

PostgreSQL Row Level Security (RLS) would provide defense-in-depth by enforcing isolation inside the DB engine itself. This was deferred because it requires a `SET app.current_org = :orgId` call on every connection, which is non-trivial with connection pooling. If this project scales, RLS is the next investment.
