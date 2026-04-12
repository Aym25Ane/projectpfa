# Self-hosting options for the affiliate dashboard

This guide summarizes what the current Next.js 15.5.9 app needs in production and how to host it outside Vercel without losing `next/cache`, tag/path revalidation, the POS offline experience, or authentication.

## Runtime checklist for this repo

- **Framework & toolchain.** The project runs the App Router with MDX pages, i18n segments, and NextAuth middleware (`pnpm`, Node 20+) as configured in [package.json](../package.json) and [next.config.mjs](../next.config.mjs).
- **Edge middleware & localization.** Authentication, locale routing, and RBAC hints execute inside middleware ([src/middleware.ts](../src/middleware.ts)), so any host must support the Edge runtime shim that ships with `next start`.
- **`next/cache` usage.** Server actions call `revalidateTag`/`revalidatePath` across POS, delivery, and admin dashboards (for example [src/components/dashboards/pos-sales/\_lib/actions.ts](../src/components/dashboards/pos-sales/_lib/actions.ts) and [src/app/[lang]/(delivery-layout)/delivery/\_lib/actions.ts](<../src/app/%5Blang%5D/(delivery-layout)/delivery/_lib/actions.ts>)). Production instances must share the Incremental Cache if you run more than one replica.
- **Offline/PWA obligations.** The `next-pwa` runtime caching rules and `/offline` fallback in [next.config.mjs](../next.config.mjs) plus the workflow in [README.md](../README.md) mean `sw.js`, `workbox-*`, `fallback-*`, and `manifest.json` **must** be served bypassing middleware and cached headers.
- **Data layer.** Prisma targets PostgreSQL ([prisma/schema.prisma](../prisma/schema.prisma)), queues rely on `bullmq` + `ioredis`, and Puppeteer/Chromium is used for PDF/image work (see dependencies in [package.json](../package.json)). Self-hosted stacks therefore need Postgres, Redis, and system packages like `libvips`, `nss`, and fonts for headless Chromium.
- **Background workers.** Automation such as WhatsApp reminders runs outside Next (see `Dockerfile.worker` and `src/workers/*`). Plan for a separate process/container that shares the same Redis/Postgres credentials.

## Baseline Node.js deployment

1. Install production deps: `pnpm install --frozen-lockfile`.
2. Build once: `pnpm build` (generates `.next`, service worker assets, Prisma client, etc.).
3. Launch with `NODE_ENV=production pnpm start` behind a process manager (systemd, PM2) and reverse proxy (Nginx, Caddy).
4. Populate required env vars (`DATABASE_URL`, `AUTH_SECRET`, Redis URL, UploadThing keys, `HOME_PATHNAME`, locale defaults, etc.).

The official Next.js deployment guide confirms that the standard `build` + `start` scripts give you the full feature set on any Node-capable host, so this path keeps tag/path revalidation, middleware, and streaming intact ([Next.js deployment docs, Apr 2025](https://nextjs.org/docs/deployment)).

## Docker / container workflow

- Add `output: "standalone"` to `next.config.mjs` so the builder emits a minimal server bundle. Fly.io’s guide shows this cuts ~400 MB from the final image and lets you copy just `.next/standalone`, `.next/static`, and `public` into the runtime layer ([Fly.io Next.js guide](https://fly.io/docs/js/frameworks/nextjs/#standalone-builds-recommended)).
- Use a multi-stage Dockerfile (builder image with PNPM + Prisma + Playwright dependencies, runtime image with Node 20). Map a writable volume to `.next/cache` if you want the incremental cache to persist across restarts.
- Run the background worker from `Dockerfile.worker` (or a second service) so BullMQ jobs keep executing when the web container restarts.

## Cache and revalidation strategy

- **Single instance?** Nothing extra. The incremental cache lives inside `.next/cache` on disk and `revalidateTag`/`revalidatePath` calls inside server actions immediately invalidate it.
- **Multiple replicas or horizontal scaling?** Share cache metadata. Options:
  - Set the experimental `NEXT_CACHE_REDIS_URL` / `NEXT_CACHE_REDIS_TOKEN` envs (Next 15+) to push the incremental route/data cache into Redis so every replica sees the same tags.
  - Provide a custom `incrementalCacheHandlerPath` that writes to Redis or Postgres.
  - Adopt OpenNext on AWS/Cloudflare/Netlify, which ships distributed cache and revalidation queues out of the box ([OpenNext overview, Jan 2026](https://opennext.js.org/)).
- **On-demand revalidation endpoints.** Keep them inside Route Handlers so you can protect them with API auth and trigger them from your admin UI or CRON.
- **Deployment hooks.** When clearing caches (for example after Prisma migrations), call the relevant server actions or `POST /api/revalidate` endpoints so POS stock/ticket dashboards refresh immediately.

## Hosting option matrix

| Option                                                                      | How it works                                                                                                                                                                                                                                                                                                            | Cache & revalidation support                                                                                                                                                        | Morocco latency notes                                                                                                                               |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Single VPS (OVHcloud, Scaleway, Hetzner, Contabo)**                       | Provision Ubuntu ≥22.04, install Node 20 + PNPM, run `pnpm build && pnpm start`, fronted by Nginx and a Redis/Postgres managed service.                                                                                                                                                                                 | Native `next start` incremental cache; share `.next/cache` with a persistent volume or keep a single replica.                                                                       | Pick Paris, Madrid, or Marseille POPs (<60 ms RTT to Casablanca). OVH’s GRA or Scaleway PAR datacenters are typical choices.                        |
| **Docker on VPS / Kubernetes**                                              | Build a `standalone` image, push to your registry, deploy via docker-compose, Nomad, or k8s. Mount volumes for `.next/cache`, `/var/lib/redis`, and Prisma migration artifacts.                                                                                                                                         | Same as above; you can add a shared Redis cache for multi-pod setups.                                                                                                               | Works well on regional clusters (e.g., Scaleway Kapsule in PAR, Civo FRA, OVH Managed Kubernetes in GRA).                                           |
| **Managed containers (Fly.io, Render, Railway, DigitalOcean App Platform)** | Use provider CLIs or the official templates linked in Next.js docs (Render, Fly, Google Cloud Run, DigitalOcean, SST) to build & run your Docker image or `next start` directly ([Next.js deployment docs](https://nextjs.org/docs/deployment)). Fly.io recommends the `standalone` output and multi-stage Dockerfiles. | Each platform persists the incremental cache to ephemeral disks; add Redis (managed add-ons) to coordinate invalidations. Render/Railway expose `cron` and worker dynos for BullMQ. | Choose the closest region: Fly `mad` (Madrid), Render `fra`, Railway `par`, DigitalOcean `fra1`/`lon1`. Pair with Cloudflare CDN for static assets. |
| **OpenNext on AWS (SST) or Cloudflare Workers**                             | OpenNext packages your build into Lambda@Edge, CloudFront, and S3 (AWS) or multiple Workers + KV/R2 (Cloudflare) ([OpenNext docs](https://opennext.js.org/)). It wires middleware, route handlers, image optimization, and revalidation queues automatically.                                                           | Distributed tag/path revalidation, ISR queues, and image optimization are handled by the adapter (SQS + DynamoDB for AWS, KV + Durable Objects for Cloudflare).                     | Global POP coverage. Place origin buckets in eu-west-3 (Paris) or eu-south-2 (Madrid) so Moroccan users hit nearby edges.                           |
| **Netlify (OpenNext adapter)**                                              | Connect the repo and let Netlify’s OpenNext adapter create the correct Functions, Edge Functions, and caching primitives ([Netlify Next.js overview, Nov 2025](https://docs.netlify.com/frameworks/next-js/overview/)).                                                                                                 | Full support for App Router, tag/path revalidation, middleware, and image optimization. Incremental cache & skew protection are preconfigured.                                      | Netlify’s CDN has POPs in Madrid and Lisbon, yielding low RTT to Morocco.                                                                           |
| **Cloudflare Pages + Workers (via OpenNext)**                               | Use the Cloudflare adapter to emit Workers for SSR/middleware and KV/R2 for caching. Ideal if you already use Cloudflare Tunnel/Zero Trust.                                                                                                                                                                             | Distributed cache via Workers KV; tag revalidation maps to Durable Objects. Requires rewriting file uploads (UploadThing already supports Cloudflare).                              | Excellent latency thanks to Casablanca/Agadir POPs; static assets served from nearest Cloudflare edge.                                              |

## Recommended combinations for this project

1. **"All-in-one" VPS stack (fastest path).** OVHcloud Rise or Scaleway PRO2 (8 vCPU, 16 GB RAM) in Paris, running Next.js (`pnpm start`), Redis, Postgres (managed), and the BullMQ worker container. Mount a persistent volume for `.next/cache` and use Cloudflare CDN in front.
2. **Managed container + add-ons.** Fly.io machines (shared-cpu-2x, 2 GB RAM) in Madrid for the web tier, Fly Redis for queues, Neon.tech or Supabase for Postgres. Deploy worker machines via `fly scale count worker=1`. This keeps latency <40 ms for Moroccan users and gives autoscaling.
3. **Distributed edge via OpenNext + AWS/SST.** If you need multi-region failover, run OpenNext. S3 stores static assets, Lambda handles server logic, DynamoDB/SQS keep revalidation tags consistent, and CloudFront serves Morocco from the Madrid edge. Pair with RDS Aurora PostgreSQL and ElastiCache Redis.
4. **Netlify CDN-first.** Minimal ops burden, automatic tag/path revalidation, and good global reach. Use Netlify background functions for BullMQ-style jobs or continue running the worker on a small Fly/Railway instance while Netlify handles the web tier.

## Practical next steps

- Decide whether you need horizontal scaling. If yes, plan Redis-based incremental cache sharing or adopt OpenNext.
- Add `output: "standalone"` and a production Dockerfile so you can target both VPS and managed container hosts with a single artifact.
- Document every required env var (DB, Redis, UploadThing, NextAuth, localization) in `.env.example` for whoever provisions the host.
- Test the service worker offline mode (`ENABLE_PWA_DEV=true`) against your chosen host before migrating traffic to confirm caching headers survive behind your proxy/CDN.
- Run load tests (k6 or Artillery) from Morocco-located probes (e.g., Updown.io’s Casablanca probe) to validate latency after choosing a provider.

## References

- Next.js Docs — _How to deploy your Next.js application_ (updated Apr 22 2025). Confirms Node.js & Docker deployments support all framework features and lists official templates for Render, Fly, Google Cloud Run, DigitalOcean, SST, etc. <https://nextjs.org/docs/deployment>
- Fly.io Docs — _Run a Next.js App_ (accessed Jan 2026). Recommends `output: "standalone"`, multi-stage Dockerfiles, and `CMD ["node","server.js"]` for production images. <https://fly.io/docs/js/frameworks/nextjs/>
- OpenNext Docs — _OpenNext overview_ (updated Jan 13 2026). Describes the shared adapters for AWS, Cloudflare, and Netlify, including cache/revalidation components. <https://opennext.js.org/>
- Netlify Docs — _Next.js on Netlify_ (updated Nov 13 2025). Details full support for App Router, tag/path revalidation, middleware via Edge Functions, skew protection, and image optimization powered by the OpenNext adapter. <https://docs.netlify.com/frameworks/next-js/overview/>
