# RBAC: Permissions First

## Rule

Authorization in this project is permission-based, not role-name-based.

- Use permission checks such as `requirePermission("stock:view")`, `requireAnyPermission([...])`, or `hasPermission(...)`.
- Do **not** gate business logic by literal role names like `admin`, `warehouse`, `seller`.

## Why

Role names are labels that can be customized and remapped in the RBAC roles dashboard.
Permissions are the stable contract for access control and feature capability.

## Practical Guidance

- If a feature needs access control, add/check a permission.
- If code currently branches on strings like `"admin"`/`"warehouse"`, treat those as non-RBAC UI or pricing context labels only.
- Keep naming explicit when context is not RBAC (for example, `StockValueView` instead of `UserRole`).

## References

- Permission enforcement helpers: `src/lib/authorize.ts`
- RBAC logic and permission resolution: `src/lib/rbac.ts`
- Roles/permissions UI: admin RBAC roles dashboard
