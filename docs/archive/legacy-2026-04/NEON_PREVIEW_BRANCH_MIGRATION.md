# Neon Preview Branch Migration

> **Goal**: Stop maintaining two separate Neon databases (prod + preview) and use Neon's built-in branching to create preview databases automatically from production.

---

## Part 1: Understanding the Current Setup & Its Problems

### Current Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CURRENT SETUP                           │
│                                                             │
│  ┌──────────────────────┐    ┌──────────────────────┐       │
│  │   Neon Account #1    │    │   Neon Account #2    │       │
│  │   (Production)       │    │   (Preview)          │       │
│  │                      │    │                      │       │
│  │  ep-billowing-block  │    │  ep-sparkling-       │       │
│  │  ...agpx2e5u         │    │  butterfly...a28g0uej│       │
│  │  DB: neondb          │    │  DB: affiliatenour.. │       │
│  │  Owner: neondb_owner │    │  Owner: affiliate..  │       │
│  └──────────┬───────────┘    └──────────┬───────────┘       │
│             │                           │                   │
│             ▼                           ▼                   │
│  Vercel Production Deploy     Vercel Preview Deploys        │
│  (main branch)                (feature branches)            │
│                                                             │
│          ❌ NO SYNC BETWEEN THEM ❌                         │
└─────────────────────────────────────────────────────────────┘
```

### What's Currently Happening

| Aspect            | Production DB                                  | Preview DB                              |
| ----------------- | ---------------------------------------------- | --------------------------------------- |
| **Neon Account**  | Separate account #1                            | Separate account #2                     |
| **Endpoint**      | `ep-billowing-block-agpx2e5u`                  | `ep-sparkling-butterfly-a28g0uej`       |
| **Database name** | `neondb`                                       | `affiliatenourhijab`                    |
| **Region**        | `eu-central-1` (pooler v2: `c-2.eu-central-1`) | `eu-central-1`                          |
| **Env vars**      | Commented out in `.env`, used in Vercel prod   | Active in `.env` for local dev          |
| **Schema sync**   | Migrations run on prod                         | Migrations must be run AGAIN on preview |
| **Data sync**     | Has real production data                       | Has stale/different data                |

### The Problems This Creates

1. **Double migration work** — Every `prisma migrate deploy` must be run against both databases separately. If you forget one, schema drift occurs.
2. **Data divergence** — Preview has stale data that doesn't reflect production reality. Testing against fake/old data leads to bugs that only appear in production.
3. **Two accounts to manage** — Two Neon accounts = two billing dashboards, two sets of credentials, two connection strings to track.
4. **Manual sync is error-prone** — There's no automated mechanism. You have to manually remember to apply changes to both.
5. **Local dev confusion** — The `.env` file has production credentials commented out and preview credentials active, creating confusion about which DB you're actually hitting.

---

## Part 2: How Neon Branching Works (The Solution)

### What Is a Neon Branch?

A Neon **branch** is a **copy-on-write clone** of your database. Think of it like `git branch` but for your database:

```
┌─────────────────────────────────────────────────────────────┐
│                  NEON BRANCHING MODEL                       │
│                                                             │
│              ┌─────────────┐                                │
│              │  main branch │ ← Production (your real data) │
│              │  (root)      │                                │
│              └──────┬───────┘                                │
│                     │                                        │
│          ┌──────────┼──────────┐                             │
│          │          │          │                              │
│          ▼          ▼          ▼                              │
│   ┌────────────┐ ┌──────┐ ┌──────────┐                      │
│   │preview/    │ │preview│ │preview/  │                      │
│   │feature-a   │ │/fix-x │ │feature-b │                      │
│   └────────────┘ └──────┘ └──────────┘                      │
│                                                             │
│   Each branch:                                              │
│   ✅ Starts with ALL production data + schema               │
│   ✅ Is completely isolated (writes don't affect prod)       │
│   ✅ Created instantly (copy-on-write, no data copying)      │
│   ✅ Gets its own connection string                          │
│   ✅ Auto-deleted when git branch is deleted                 │
└─────────────────────────────────────────────────────────────┘
```

### Key Concepts

| Concept                   | How It Works                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Copy-on-write**         | Branch creation is instant. Data is shared with the parent until modified. Only changes (deltas) are stored separately. |
| **Isolation**             | Writes to a branch never affect the parent (production). Each branch is independent.                                    |
| **No performance impact** | Creating a branch does NOT add load to the production database.                                                         |
| **Schema + Data**         | Branches include everything: schema, data, indexes, sequences — an exact clone at the point of creation.                |
| **Auto-cleanup**          | When you delete a git branch (after merging a PR), the corresponding Neon branch is automatically deleted.              |

### How Neon-Vercel Integration Automates This

With the **Neon-Managed Integration** (recommended since you already have a Neon account):

```
Developer pushes to feature branch
        │
        ▼
Vercel triggers preview deployment
        │
        ▼
Neon integration receives webhook
        │
        ▼
Creates branch: preview/<git-branch-name>
  (instant clone of production main branch)
        │
        ▼
Injects DATABASE_URL + DATABASE_URL_UNPOOLED
  into that specific Vercel preview deployment
        │
        ▼
Vercel build runs: prisma migrate deploy && next build
  (applies any pending migrations to the branch)
        │
        ▼
Preview deployment is live with production-like data!
        │
        ▼
Git branch deleted → Neon branch auto-deleted
```

**Environment variables set automatically by the integration:**

- `DATABASE_URL` — Pooled connection (for the app)
- `DATABASE_URL_UNPOOLED` — Direct connection (for Prisma migrations)
- `PGHOST`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` — Legacy PG vars

---

## Part 3: Implementation Plan

### Prerequisites

- [ ] Your production Neon project (the one with `ep-billowing-block-agpx2e5u`)
- [ ] Your Vercel project for `affiliate-nourhijab`
- [ ] Access to both Neon Console and Vercel Dashboard

### Phase 1: Preparation (Before Any Changes)

#### Step 1.1 — Backup & Verify Production

```bash
# Verify the production DB is healthy and all migrations are applied
# Connect to production and check migration status
DATABASE_URL="postgresql://neondb_owner:***@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require" \
  pnpm exec prisma migrate status
```

Ensure output shows: `Database schema is up to date!`

#### Step 1.2 — Document Current Vercel Env Vars

Before changing anything, screenshot or note down ALL environment variables currently set in Vercel under:

- **Production** environment
- **Preview** environment
- **Development** environment

This is your rollback reference.

#### Step 1.3 — Verify No Pending Changes

Make sure there are no un-committed schema changes:

```bash
pnpm exec prisma migrate diff \
  --from-migrations ./prisma/migrations \
  --to-schema-datamodel ./prisma/schema.prisma \
  --shadow-database-url "YOUR_SHADOW_DB_URL"
```

### Phase 2: Install the Neon-Vercel Integration

#### Step 2.1 — Remove Old Preview Env Vars from Vercel

1. Go to **Vercel Dashboard** → Your Project → **Settings** → **Environment Variables**
2. Remove or rename any existing `DATABASE_URL` and `DATABASE_URL_UNPOOLED` variables that are scoped to the **Preview** environment
3. Keep the **Production** environment variables as they are (for now — the integration will manage them)

> ⚠️ **Important**: The integration will fail if conflicting env vars exist.

#### Step 2.2 — Install Integration from Neon Console

1. Go to [Neon Console](https://console.neon.tech/) → Your production project
2. Navigate to **Integrations** → Find **Vercel** → Click **Add**
3. Click **Install from Vercel Marketplace**
4. Select **Link Existing Neon Account** → **Continue**
5. Choose which Vercel projects can use this integration (select your `affiliate-nourhijab` project)
6. Click **Install**

#### Step 2.3 — Configure the Integration

In the **Integrate Neon** dialog:

1. **Select your Vercel project**: `affiliate-nourhijab`
2. **Choose your Neon project**: The production project (`neondb`)
3. **Select database**: `neondb`
4. **Select role**: `neondb_owner`
5. **Enable these options**:
   - ✅ **Create a branch for your development environment** (creates `vercel-dev` branch)
   - ✅ **Automatically delete obsolete Neon branches** (cleanup when git branches are deleted)
6. Click **Connect** → **Done**

#### Step 2.4 — Verify Integration

After installation, verify:

**In Neon Console:**

- A `vercel-dev` branch should appear under **Branches**

**In Vercel:**

- `DATABASE_URL` and `DATABASE_URL_UNPOOLED` should appear under **Settings → Environment Variables** for Production, Preview, and Development environments

### Phase 3: Configure Build Command for Migrations

#### Step 3.1 — Update Vercel Build Command

1. Go to **Vercel Dashboard** → Your Project → **Settings** → **General**
2. Under **Build & Development Settings**, find **Build Command**
3. Enable **Override** and set it to:

```bash
pnpm exec prisma migrate deploy && pnpm run build
```

This ensures that every preview deployment:

1. Runs pending migrations against its branch database
2. Then builds the Next.js app

> **Why `migrate deploy` not `migrate dev`?**  
> `migrate deploy` only applies existing migration files — it never creates new ones or uses a shadow database. This is the correct command for CI/CD environments.

#### Step 3.2 — Verify `prisma.config.ts` Is Compatible

Your current `prisma.config.ts` already correctly uses `DATABASE_URL_UNPOOLED` with fallback to `DATABASE_URL`:

```typescript
datasource: {
  url: env("DATABASE_URL_UNPOOLED") || env("DATABASE_URL"),
}
```

This is correct. The integration injects both variables, so migrations will use the unpooled (direct) connection.

### Phase 4: Update Local Development

#### Step 4.1 — Update `.env` for Local Dev

After the integration creates the `vercel-dev` branch, update your `.env` to use the dev branch connection string:

```bash
# Pull the latest env vars from Vercel (includes dev branch URL)
pnpm exec vercel env pull .env.local
```

Or manually update `.env`:

```dotenv
# Local Development — uses the vercel-dev branch (clone of production)
DATABASE_URL="<connection-string-from-vercel-dev-branch>"
DATABASE_URL_UNPOOLED="<unpooled-connection-string-from-vercel-dev-branch>"
```

> You can find the dev branch connection string in **Neon Console** → **Branches** → `vercel-dev` → **Connection Details**.

#### Step 4.2 — Update `.env.example`

Remove the old preview DB references and clarify the setup:

```dotenv
# Database Configuration
# For local development: use the vercel-dev branch from Neon
# The Neon-Vercel integration manages preview + production URLs automatically
DATABASE_URL="postgresql://username:password@host:port/database?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://username:password@host:port/database?sslmode=require"
```

### Phase 5: Test the Full Flow

#### Step 5.1 — Test Preview Branching

1. Create a test branch:
   ```bash
   git checkout -b test/preview-branching
   ```
2. Make a small harmless change (e.g., update a comment in a file)
3. Push to remote:
   ```bash
   git push origin test/preview-branching
   ```
4. Open a PR
5. Verify in **Neon Console** → **Branches**: A `preview/test/preview-branching` branch should appear
6. Verify the Vercel preview deployment uses the correct database (check build logs for the migration step)
7. Test the preview deployment — it should have production data

#### Step 5.2 — Test Schema Migration in Preview

1. On the test branch, create a harmless migration:
   ```bash
   # Add a comment column to a non-critical table or create a test table
   # Then generate a migration
   pnpm exec prisma migrate dev --name test_preview_migration
   ```
2. Push the migration
3. Verify the preview deployment:
   - Build logs show `prisma migrate deploy` running successfully
   - The new schema change is applied to the preview branch only
   - Production database is **NOT** affected

#### Step 5.3 — Test Cleanup

1. Delete the test branch:
   ```bash
   git branch -d test/preview-branching
   git push origin --delete test/preview-branching
   ```
2. Verify in **Neon Console**: The `preview/test/preview-branching` branch should be automatically deleted

### Phase 6: Decommission the Old Preview Database

> ⚠️ **Only do this after Phase 5 is fully verified and working.**

#### Step 6.1 — Remove Old Preview DB References

1. Remove old preview `DATABASE_URL` from Vercel environment variables (if any remain)
2. Remove old preview connection strings from `.env.example`
3. Clean up any documentation referencing the old preview setup

#### Step 6.2 — Keep the Old Preview DB as Backup (Optional)

Keep the old preview database (`ep-sparkling-butterfly-a28g0uej`) alive for 2–4 weeks as a safety net. After confirming everything works:

1. Export any unique data if needed
2. Delete the project from the old Neon account
3. Optionally close the second Neon account if it's no longer needed

---

## Summary: Before vs After

```
BEFORE                                    AFTER
──────                                    ─────

┌──────────┐    ┌──────────┐             ┌──────────────────────────────┐
│ Neon     │    │ Neon     │             │ Single Neon Account          │
│ Account 1│    │ Account 2│             │                              │
│ (prod)   │    │ (preview)│             │  main (production)           │
│          │    │          │             │    ├── preview/feature-a     │
│ No sync  │ ❌ │ Stale    │             │    ├── preview/fix-bug-x    │
│ between  │    │ data     │             │    ├── preview/feature-b    │
│ them     │    │          │             │    └── vercel-dev (local)   │
└──────────┘    └──────────┘             │                              │
                                         │  ✅ All branches auto-sync   │
 ❌ Manual migration on both              │  ✅ Fresh prod data always   │
 ❌ Data divergence                       │  ✅ Auto-cleanup             │
 ❌ Two accounts to manage               │  ✅ Single account           │
 ❌ Time-consuming                        │  ✅ Zero manual sync         │
                                         └──────────────────────────────┘
```

## Quick Reference

| Action                       | Command / Location                                  |
| ---------------------------- | --------------------------------------------------- |
| Check migration status       | `pnpm exec prisma migrate status`                   |
| Deploy migrations (CI/CD)    | `pnpm exec prisma migrate deploy`                   |
| Pull Vercel env vars locally | `pnpm exec vercel env pull .env.local`              |
| View branches                | Neon Console → Branches                             |
| Manage integration           | Neon Console → Integrations → Vercel → Manage       |
| Vercel build command         | `pnpm exec prisma migrate deploy && pnpm run build` |

## Risks & Mitigations

| Risk                                          | Mitigation                                                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Preview branch has real production data (PII) | Neon supports **schema-only branching** if needed. For now, since this is an internal admin dashboard, full data copies are acceptable. |
| Branch creation adds cost                     | Neon branches use copy-on-write storage — cost is minimal (only deltas are charged). Branches with no writes cost nearly nothing.       |
| Build time increases (migrations)             | `prisma migrate deploy` with no pending migrations takes < 2 seconds. Negligible impact.                                                |
| Integration breaks                            | The integration depends on the selected PostgreSQL role. Don't delete `neondb_owner`.                                                   |
| Rollback needed                               | Keep old preview DB alive for 2–4 weeks. Old Vercel env vars are documented in Step 1.2.                                                |

## Important Notes

- **Don't rename Neon branches** created by the integration — it breaks the name-matching cleanup logic.
- **Don't create child branches** on preview branches — it prevents automatic deletion.
- **One Neon project ↔ One Vercel project** — this is a limitation of the integration.
- The `vercel-dev` branch can be **reset from parent** at any time to re-sync with the latest production data (Neon Console → Branches → vercel-dev → Reset from parent).
