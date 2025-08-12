# Dynamic RBAC Plan (Auth.js v5 + Prisma)

This document describes the plan to implement dynamic Role-Based Access Control (RBAC) using our existing Prisma schema and Auth.js (NextAuth v5) in the Next.js App Router app.

Goals:

- Map user/role/permission models to runtime authorization with minimal coupling.
- Support multi-role users, granular permissions, and fast checks.
- Ensure session invalidation when roles/permissions change via `sessionVersion`.
- Keep client UI hints in sync but enforce on the server.

Scope of this plan:

- Data model and naming conventions
- Seeding initial roles/permissions
- Auth.js v5 integration (JWT strategy) + session invalidation
- RBAC resolution and caching helper
- Enforcement in middleware, API routes, and server actions
- Auditing hooks and admin updates
- Testing and quality gates

---

## 1) Data model recap

We will use the existing Prisma models (already in `prisma/schema.prisma`):

- `Role { id, name, isSystem, ... }`
- `Permission { id, name, module, ... }` e.g., `products:create`, `orders:view`
- `RolePermission { roleId, permissionId }` many-to-many
- `UserRole { userId, roleId }` many-to-many (multi-role users)
- `User { id, sessionVersion, userRoles, ... }`
- `UserRoleUpdate { userId, version, updatedAt }` (audit bump)

We will not change the schema for RBAC at this stage. We will enforce and cache permissions at runtime.

Naming conventions:

- Permission name format: `<module>:<action>` (lowercase kebab/verb), e.g., `products:create`, `products:update`, `orders:view`, `users:assign-role`.
- Modules map to application domains (products, orders, users, settings, reports, etc.).
- Optional grouping (not used for checks): keep `Permission.module` aligned with the left side of `name`.

---

## 2) Seeding baseline roles & permissions

Add a `prisma/seed.ts` that:

1. Upserts a minimal permission set per module.
2. Upserts system roles (e.g., `admin`, `manager`, `seller`, `affiliate`) with `isSystem=true` for non-deletable roles.
3. Links `RolePermission` according to a default policy (admin => all, manager => curated subset, seller/affiliate => minimal).

Run seeds with pnpm after `prisma migrate dev`.

Environment note: ensure `DATABASE_URL` points to your Postgres DB.

---

## 3) Auth.js (NextAuth v5) integration

Packages:

- `next-auth@latest` (Auth.js v5)
- `@auth/prisma-adapter`
- `argon2` or `bcrypt` for password hashing (credentials flow)

Config strategy:

- JWT sessions (no `Session` model needed). Store only minimal claims in the token.
- Use `@auth/prisma-adapter` for OAuth accounts, verification tokens, etc. (models already present).
- Callbacks:
  - `jwt`: include `{ sub: userId, version: sessionVersion, twoFa: boolean }`. On each request, compare DB `sessionVersion`; if mismatch, refresh token payload or require re-login.
  - `session`: expose `user.id`, names, and optionally derived `roleIds` or a short permission hash if needed client-side. Avoid sending the full permission list unless required.
  - `signIn`: enforce `emailVerified`, `isVerifiedByAdmin`, and 2FA gate if `isTwoFactorEnable` is true.

Environment:

- `AUTH_SECRET` required (Auth.js v5). For OAuth, add provider secrets as needed.

File layout (planned):

- `src/auth.ts` – Auth.js v5 config (providers, adapter, callbacks)
- `src/lib/prisma.ts` – Prisma singleton (already present)
- `src/lib/rbac.ts` – Permission resolution & helpers
- `src/lib/authorize.ts` – Thin assertion helpers for routes/actions
- `src/middleware.ts` – Route protection (augment existing middleware)

---

## 4) Permission resolution and caching

Centralize RBAC in `src/lib/rbac.ts`:

- `getUserPermissions(userId: string)` → returns a Set<string> of permission names by joining `UserRole -> RolePermission -> Permission`.
- Cache per-request using a simple in-memory Map keyed by `userId` (or a request-scoped cache). In edge/runtime, avoid global caching unless using a stable cache with TTL.
- `hasPermission(userId: string, perm: string)` → resolves once per request and checks membership.
- Optionally support permission wildcards (e.g., `products:*`) if needed later; keep initial implementation exact-match only.

Performance:

- Use a single Prisma query with `include` joins and flatten once.
- Defer heavy computation to server (do not rely on client session for enforcement).

---

## 5) Enforcement strategy

We will enforce at three layers:

1. Route Middleware (`src/middleware.ts`)

- Map pathname prefixes to required permissions (e.g., `/admin/products` → `products:view`).
- If not authenticated: redirect to sign-in.
- If authenticated but missing permission: return 403 page or redirect to a safe page.
- Keep the mapping small and focused on top-level nav; use server-side checks for granular operations.

2. Server Actions / Route Handlers

- Create `requirePermission(perm: string)` helper in `src/lib/authorize.ts`.
- Pattern:
  - Read the session via `auth()`.
  - Resolve permissions via `getUserPermissions(session.user.id)`.
  - Throw 403 or return error if missing.

3. UI (Client components)

- Use session data to conditionally render controls for UX only (hide/disable), but never as the sole enforcement.

---

## 6) Session invalidation on role changes

We will use the existing `User.sessionVersion` and `UserRoleUpdate`:

- Any mutation that changes `UserRole` or `RolePermission` affecting a user must: `increment sessionVersion` for that user and insert a `UserRoleUpdate` record.
- In the Auth.js `jwt` callback, compare token `version` with DB `sessionVersion`:
  - If mismatch: reissue token payload with the latest `version` and optionally force re-auth (implementation choice). Minimal approach: update `token.version` on the fly.
- In middleware, optionally detect a hard mismatch and `signOut` / redirect to login if you prefer a strict policy.

---

## 7) Two-Factor Authentication (2FA)

Using existing models `TwoFactorToken` and `TwoFactorConfirmation`:

- After primary authentication (password/OAuth), if `user.isTwoFactorEnable` is true and recent confirmation is missing/expired, require a 2FA step.
- On success, set a short-lived `twoFa=true` flag in JWT and allow.
- Expire flag on sign-out or after TTL; re-prompt depending on sensitivity of operations.

---

## 8) Admin operations & auditing

Admin UI (later):

- Manage Roles, Permissions, and User-Role assignments.
- On updates, always bump `sessionVersion` and add `UserRoleUpdate` for impacted users.
- Prevent deletion of `Role.isSystem=true` roles.

Auditing hooks:

- Log who changed what (actorId, targetUserId, changes).
- Optional telemetry for permission denied events.

---

## 9) Testing & quality gates

Unit tests (RBAC):

- `getUserPermissions` flattens and deduplicates correctly.
- `hasPermission` true/false for simple and multi-role scenarios.
- Session version mismatch is detected and handled.

Integration tests:

- Middleware blocks unauthorized access to protected routes.
- Server actions deny without permission and allow with it.

Quality gates:

- Build, lint, and typecheck must pass.
- Migrations applied and seed runs cleanly.

---

## 10) Rollout steps

1. Dependencies

```bash
pnpm add next-auth @auth/prisma-adapter argon2
```

2. Environment

- Add `AUTH_SECRET` and `DATABASE_URL` to `.env`.

3. Migrate & seed

```bash
pnpm prisma migrate dev
pnpm prisma db seed
```

4. Implement files

- `src/auth.ts` with providers and callbacks (JWT + versioning + 2FA gate)
- `src/lib/rbac.ts` with permission resolution/check helpers
- `src/lib/authorize.ts` for server usage
- Update `src/middleware.ts` to guard key route prefixes

5. Add admin flows to edit roles/permissions and bump `sessionVersion`.

6. Tests: add unit tests for RBAC helpers and a couple of integration tests.

---

## 11) Future enhancements

- Permission wildcards (e.g., `products:*`) and policy sets.
- Row-level authorization (e.g., sellers limited to their own orders).
- Caching layer (Redis) for cross-instance permission caching with short TTL.
- Audit log UI and alerting for sensitive permission changes.

---

## Acceptance criteria

- Users with required permissions can access protected pages and actions.
- Users without permissions are blocked at middleware or server action layer.
- Changing user roles updates `sessionVersion` and takes effect immediately.
- Seeded baseline roles/permissions exist and can be managed via admin flows.

---

If you want, we can now scaffold `src/auth.ts`, `src/lib/rbac.ts`, and seed scripts per this plan.
