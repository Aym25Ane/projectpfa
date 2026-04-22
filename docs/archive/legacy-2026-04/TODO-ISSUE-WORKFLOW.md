# TODO Issue Workflow and Feature Planning

This repository uses the [`juulsn/todo-issue`](https://github.com/juulsn/todo-issue) GitHub Action to keep lightweight TODO comments visible, while larger efforts are managed through dedicated feature issues.

## When to open a feature request

Use the `Feature request` issue form (`New issue → Feature request`) whenever a change requires multiple components or a coordinated rollout. Fill in:

- **Summary** – e.g. _Admin can set seller-specific pricing overrides_
- **Business rationale** – who benefits and why it matters now
- **Scope outline** – affected UI, APIs, data model, and background jobs
- **Acceptance criteria & rollout considerations**
- **Primary owner** – GitHub handle of the developer who will lead the work

Once the issue is created:

1. Add it to the appropriate GitHub Project column.
2. Assign the developer who will deliver the feature.
3. Link follow-up tasks or PRs back to the issue for traceability.

## How the TODO action behaves now

The workflow (`.github/workflows/my-workflow.yml`) runs on every push to `main` or `master`, and on manual dispatch. Configuration highlights:

- Only `TODO` and `FIXME` comments are converted into issues.
- No automatic assignee or default label is applied.
- Files under `node_modules/` are ignored.

### Adding labels on TODO issues

Append labels in square brackets at the end of the comment. Example:

```ts
// TODO Handle per-seller price override [Feature]
```

The generated issue will be tagged with the `Feature` label. Add multiple labels by separating them with commas inside the bracket, e.g. `[Feature,Backend]`.

### Reserving assignments for specific work

Because `autoAssign` is disabled, issues created from TODOs are unassigned. After the action runs, reassign any TODO-driven issue to the appropriate owner or replace the comment with a full feature issue if the scope is substantial.

## Suggestion for the seller-specific pricing feature

1. Create a new Feature Request using the template and title it **“Feature: Seller-specific pricing overrides”**.
2. Fill in the required sections to capture scope (admin UI, pricing APIs, DB migrations, checkout logic) and risks (promo interactions, validation, reporting).
3. Assign the designated developer and link any supporting docs or mocks.
4. Break the delivery into smaller TODOs or subtasks only if they are actionable components of the larger issue.

This approach keeps the high-impact feature visible in the backlog while still allowing TODO automation to surface day-to-day follow-ups.
