# ADR 002 — Authentication & Authorization Strategy

**Date:** 2024-07  
**Status:** Accepted  
**Deciders:** Architecture review

---

## Context

Two distinct concerns:

**Authentication** — who is making this request?  
**Authorization** — what are they allowed to do?

These are often conflated in smaller projects. Keeping them separate is the right call here because the authorization model is multi-dimensional: the same user can be an `owner` in org A and a `member` in org B.

---

## Authentication: Short-lived JWT + Refresh Token Rotation

### Decision

- **Access token**: HS256 JWT, 15-minute TTL, signed with `JWT_ACCESS_SECRET`. Stateless — verified by `passport-jwt` strategy on every request without a DB call.
- **Refresh token**: 128-byte cryptographically random token, SHA-256 hashed before storage in `refresh_tokens` table, 7-day TTL.
- **Rotation**: On every refresh, the old token is revoked and a new pair is issued. Replay detection: if a revoked token is presented, all tokens for that user can be revoked (stolen token detection).

### Why not sessions?

Sessions require server-side state (Redis). While Redis is available, stateless JWTs scale horizontally without session affinity — every API instance can verify any token independently.

### Why not OAuth / Passkeys?

OAuth adds correct complexity when third-party identity (Google, GitHub) is a product requirement. For a first version, email+password with refresh token rotation covers the auth baseline. Adding an OAuth strategy is additive — `passport-google-oauth20` drops in alongside the existing JWT strategy.

---

## Authorization: RBAC Scoped to Organization

### Decision

Roles are per-organization (stored in `organization_members.role`), not global. The four roles are:

| Role | Capabilities |
|---|---|
| `owner` | Full control including billing, delete org, manage members |
| `admin` | Invite/remove members, manage projects and workspaces |
| `member` | Create/edit tasks, comment, view everything in the org |
| `partner` | Read-only access to assigned tasks in a specific project |

### Enforcement layers

1. **TenantGuard** — "is this user a member of this org?" (auth boundary)
2. **RolesGuard** — "does this user have the required role?" (authz boundary)
3. **Service layer** — fine-grained checks (e.g., only comment author can edit a comment)

Guards are applied via NestJS decorators: `@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)` + `@Roles(MemberRole.ADMIN)`.

### Why not ABAC (attribute-based)?

ABAC (e.g., Casbin, OPA) provides more expressive policies but at significant complexity cost. The four-role model covers all real use cases for a PM tool at this scale. ABAC becomes worth it when policies differ per-resource type — that's a v2 decision.

---

## Token Storage (Frontend)

Access and refresh tokens are stored in `localStorage` via Zustand's `persist` middleware. The key tradeoff:

- **localStorage** is vulnerable to XSS; `httpOnly` cookies are not.
- **httpOnly cookies** are vulnerable to CSRF; requires CSRF tokens.

This project uses `localStorage` with Helmet's Content-Security-Policy headers as XSS mitigation. A production hardening step would be to move to `httpOnly` cookies with a `SameSite=Strict` CSRF strategy — documented here as a known tradeoff, not an oversight.
