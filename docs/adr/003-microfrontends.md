# ADR 003 — Microfrontend Architecture with Webpack Module Federation

**Date:** 2024-07  
**Status:** Accepted  
**Deciders:** Architecture review

---

## Context

DevTaskHub has two distinct user-facing surfaces:

1. **Main web shell** (`web`, port 3000) — used by org members (managers, developers)
2. **Partner portal** (`partner-portal`, port 3002) — used by external partners who have limited, scoped access to tasks assigned to them

These surfaces have different auth flows, different UX requirements, and are owned by different "teams" in a real org. The question is: how do they share components and state?

---

## Options Evaluated

| Option | Deployment | Runtime sharing | Complexity |
|---|---|---|---|
| Single Next.js monorepo app | Coupled deploys | Trivial | Low |
| Separate apps, npm package sharing | Independent deploys | Build-time only | Medium |
| Separate apps + Webpack Module Federation | Independent deploys | Runtime | High |

---

## Decision

**Webpack Module Federation via `@module-federation/nextjs-mf`.**

The partner-portal is the **remote**: it exposes `./TaskList` under the scope `partnerPortal`.  
The web shell is the **host**: it consumes `partnerPortal/TaskList` at runtime via a dynamic import.

```
partner-portal (port 3002)
  → serves: /_next/static/chunks/remoteEntry.js
  → exposes: partnerPortal/TaskList

web (port 3000)
  → consumes: http://localhost:3002/_next/static/chunks/remoteEntry.js
  → usage: dynamic(() => import('partnerPortal/TaskList'))
```

### What problem does this solve?

The primary SaaS problem is **independent deployability**. When the partner portal team ships a UI change to the TaskList component, they deploy `partner-portal` independently. The main web shell picks up the new version on its next page load — no rebuild of `web` required, no versioning of an npm package, no coordinated release.

### Shared singletons

React and ReactDOM are declared as singletons in both configs. Without this, the host and remote end up with two React instances, causing hooks to break silently — a notoriously hard bug to debug.

### State contract

The `TaskList` component accepts `projectId` and `accessToken` as props. It owns its own API calls. This is intentional: the component must work in both the standalone partner portal and when embedded in the shell, and it must not depend on the shell's Zustand store.

### Tradeoffs

- Module Federation adds webpack build complexity and requires `next.config.js` (not `next.config.ts`) in both apps.
- SSR of federated components requires the `nextjs-mf` plugin's `extraOptions` — pure RSC (React Server Components) cannot be federated today; the exposed components must be Client Components.
- In production, the remote URL (`PARTNER_PORTAL_URL`) must be environment-specific — pointing to the staging or production partner-portal deployment.

---

## Alternatives Rejected

**Single app with conditional routing:** Would couple the two user surfaces and prevent independent deployments. The partner portal has different auth (token-scoped, not JWT with org membership) and different hosting requirements.

**npm package:** Build-time sharing only. Every change to a shared component requires a publish + version bump + rebuild of the consuming app. Module Federation solves this at the cost of runtime complexity.
