# Maroc Affiliate

> ⚠️ **PROPRIETARY SOFTWARE** - Copyright © 2024-2026 Khalid Echchahid. All Rights Reserved.
> This software is proprietary and confidential. Unauthorized copying, distribution, or use is strictly prohibited.
> See [LICENSE](./LICENSE) for details.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router + Turbopack)
- **Language:** TypeScript
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** NextAuth v5
- **UI:** Tailwind CSS + Radix UI + shadcn/ui
- **Package Manager:** pnpm

---

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** >= 22.x (LTS)
- **pnpm** >= 10.x (`npm install -g pnpm`)
- **PostgreSQL** database (local or cloud like Neon, Supabase, etc.)

---

## Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd maroc-affiliate
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Environment Setup

Copy the example environment file and configure your variables:

```bash
cp .env
```

Edit `.env` with your actual values:

```ini
# Required - Database
DATABASE_URL="postgresql://username:password@host:port/database"

# Required - Authentication
AUTH_SECRET="generate-a-32-char-secret"  # Run: openssl rand -base64 32
AUTH_URL="http://localhost:3000"

# Required - Application
API_URL="http://localhost:3000/api"
BASE_URL="http://localhost:3000"
```

### 4. Database Setup

Generate Prisma client and run migrations:

```bash
# Generate Prisma client
pnpm exec prisma generate
```

### 5. Run Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command                   | Description                             |
| ------------------------- | --------------------------------------- |
| `pnpm dev`                | Start development server with Turbopack |
| `pnpm build`              | Build for production                    |
| `pnpm start`              | Start production server                 |
| `pnpm lint`               | Run ESLint                              |
| `pnpm lint:fix`           | Run ESLint with auto-fix                |
| `pnpm format`             | Format code with Prettier               |
| `pnpm agent:skills:setup` | Create local agent skill links          |
| `pnpm migrate`            | Run Prisma migrations                   |

---

## Database Debugging via Scripts

For local debugging, prefer the existing `scripts/` setup (it uses the same Prisma adapter pattern as the app).

1. Ensure env is loaded in `.env.local` (at least `DATABASE_URL`).
2. Use `scripts/utils/create-prisma-client.js` in ad-hoc debug commands.

Example:

```bash
node -e 'require("dotenv").config(); const { createPrismaClient } = require("./scripts/utils/create-prisma-client"); const prisma = createPrismaClient(); (async () => { const order = await prisma.order.findUnique({ where: { id: 626 }, include: { deliveryFee: true, fulfillmentWarehouse: true, orderBenefit: true } }); console.log(JSON.stringify(order, null, 2)); await prisma.$disconnect(); })().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });'
```

Useful references:

- `scripts/utils/create-prisma-client.js` - shared Prisma client for scripts
- `scripts/debug-delivery-orders.js` - example end-to-end debugging script
- `scripts/switch-db.sh` - helper to switch configured DB target

---

## Project Structure

```
├── prisma/              # Database schema and migrations
├── public/              # Static assets
├── src/
│   ├── app/             # Next.js App Router pages
│   ├── components/      # Reusable UI components
│   ├── lib/             # Utility functions and configs
│   ├── hooks/           # Custom React hooks
│   └── types/           # TypeScript type definitions
├── docs/                # Project documentation
└── scripts/             # Utility scripts
```

---

## Agent Knowledge Layer (LLM Wiki)

This repository includes a maintained wiki for AI assistants in `llm-wiki/`.

- Start from `llm-wiki/index.md`
- Agent workflow and rules are in `AGENTS.md`
- Use `llm-wiki/log.md` as chronological memory of major updates
- Install local agent skill links with `pnpm agent:skills:setup`

For local agent tool setup (without committing many dot folders), see `docs/AGENT_SETUP.md`.

---

## Vercel Deployment

This project uses `prisma db push` for Vercel deployments to handle database schema synchronization without migration history tracking. This approach:

- Avoids migration conflicts on Neon PostgreSQL
- Automatically syncs current schema to database
- Handles existing enums and tables gracefully

---

## PWA / Offline Mode (Development)

To test PWA offline functionality during development:

1. Add to `.env.local`:

   ```ini
   ENABLE_PWA_DEV=true
   NEXT_PUBLIC_ENABLE_PWA_DEV=true
   ```

2. Restart the dev server and visit the app once while online.

3. Open DevTools → Application → Service Workers to verify `sw.js` is active.

4. Toggle "Offline" in DevTools Network tab to test offline mode.

---

## Troubleshooting

### Database Connection Issues

- Verify `DATABASE_URL` is correct
- Ensure PostgreSQL is running
- Check firewall/network settings

### Prisma Issues

```bash
# Reset and regenerate
pnpm exec prisma generate
pnpm exec prisma migrate reset
```

### Port Already in Use

```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

---

## Contact

For licensing inquiries or questions, contact: **khalidechchahid@gmail.com**
