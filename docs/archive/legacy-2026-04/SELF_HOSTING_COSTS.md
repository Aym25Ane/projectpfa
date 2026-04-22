# Self-hosting cost & scaling analysis

This note estimates the monthly spend, operational limits, and scale headroom for each hosting path described in [docs/SELF_HOSTING_OPTIONS.md](./SELF_HOSTING_OPTIONS.md). Numbers target the current load requirement (≈1,000 daily active operators, POS staff, and admin users) with headroom for burstier sale days.

## Workload & sizing assumptions

- Peak concurrency: ~120 simultaneous dashboard users (≈12% of DAU), each making 4–6 SSR requests/minute during sales pushes.
- Average request profile: 200ss of server work, 1GB memory, streamed responses + PWA assets (~250KB median payload).
- Background work: 1BullMQ worker handling ≤20 jobs/minute, Redis for cache tags + queues, managed Postgres (~2vCPU / 2GB tier) for Prisma.
- Static assets/cache: 5GB of images + SW bundles pushed to CDN; ~150,000 dynamic requests/month ($30\times$ days).
- Network locality: latency target <60ms to Morocco, so we prefer Paris/Madrid POPs or a global CDN with nearby edge nodes.

## Cost comparison snapshot (USD/month)

| Option                                             | Est. monthly cost                                                                                                                                    | What is included                                                                                              | Key limits / gotchas                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OVH VPS-3 (8vCPU / 24GB)**                       | $12.75 (commit) + $25 managed Postgres + $15 Upstash Redis ≈ **$53**                                                                                 | Single beefy VM for Next.js + BullMQ worker (systemd), off-box DB/Redis                                       | You manage patching, firewall, image optimization cache, and failover; add $5 for Cloudflare CDN if needed. Source: [OVH VPS 2026](https://www.ovhcloud.com/en/vps/).                                                                                                                                   |
| **Scaleway BASIC2-A4C-16G**                        | €50.29 (~$54) + €15 managed Postgres + €10 Redis ≈ **$80**                                                                                           | Ubuntu host or Docker swarm with volumes for `.next/cache`                                                    | Shared vCPU tier; add €0.02/GB for outgoing transfer beyond 50GB. Source: [Scaleway Virtual Instances](https://www.scaleway.com/en/pricing/virtual-instances/).                                                                                                                                         |
| **Fly.io (2× shared-cpu-2x, 2GB)**                 | 2 machines × $11.39 (web + worker) + $15 Redis (Upstash tier) + $0–5 bandwidth ≈ **$38–42**                                                          | Madrid region Machines, autoscaling to 2 replicas, Lite Redis add-on, 3GB persistent volume for `.next/cache` | Free tier gone; pay-as-you-go bandwidth at $0.006/GB EU egress after 100GB. Need to watch local disk cache resilience. Source: [Fly.io pricing](https://fly.io/docs/about/pricing/).                                                                                                                    |
| **Render Standard (2GB)**                          | Web service $25 + Background worker $25 + Postgres Basic 1GB $19 + Redis Starter $10 ≈ **$79**                                                       | Managed deploys in Frankfurt, cron jobs, built-in metrics                                                     | Sticky cache lives on ephemeral disk per instance; multi-service plan requires at least 2 workspace seats ($19 each past Hobby). Source: [Render pricing](https://render.com/pricing).                                                                                                                  |
| **Railway Pro usage**                              | $20 plan credit covers ≈2 shared vCPU hrs/day + 1GB RAM hrs/day (~$8). Add Postgres ($0.00000386/GB-s) + Redis bucket ($0.015/GB-month) ≈ **$20–30** | Pay-per-second compute; autosuspend idle services; global deploys                                             | Must keep usage within included credit or pay on-demand ($0.00000772/vCPU-s). No built-in static IP; volumes limited to 250GB per project on Pro. Source: [Railway pricing](https://railway.com/pricing).                                                                                               |
| **DigitalOcean App Platform (Shared 1×2GB)**       | App container $25 + Dev Postgres $7 + DO Managed Redis (via Marketplace) ~$15 + egress ($0.02/GB) ≈ **$50–55**                                       | Git-deploy managed runtime with autoscale, FRA/LON regions                                                    | Shared CPU tier throttles during spikes; load balancing beyond 1 container costs extra; no native BullMQ worker, so add a second container (+$25). Source: [DO App Platform pricing](https://www.digitalocean.com/pricing/app-platform).                                                                |
| **Netlify Pro + background worker**                | Netlify Pro $20/member (3,000 credits) + Functions overage (~$0.000008/req) + Fly worker $11.39 ≈ **$32–40**                                         | OpenNext adapter handles ISR + middleware, CDN POPs in MAD/LIS                                                | Credits cap bandwidth (10 credits/GB) and compute (5 credits/GB-hr); heavy uploads need UploadThing direct-to-R2. Source: [Netlify pricing](https://www.netlify.com/pricing/).                                                                                                                          |
| **Cloudflare Pages Pro + Workers Paid**            | Pages Pro $20 + Workers Paid $5 (incl. 10M req + 30M CPU-ms) + Durable Objects/KV (~$2) ≈ **$27**                                                    | Global edge SSR via OpenNext, KV-backed tag cache, Durable Object ISR queue                                   | `next-auth` adapters must target `@cloudflare/next-on-pages`; UploadThing must use R2. Long-running PDF generation better on separate job runner. Source: [Cloudflare Pages](https://pages.cloudflare.com/) & [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).           |
| **AWS OpenNext (Lambda + CloudFront Launch plan)** | CloudFront Launch plan $15 + Lambda (150k req ≈ $0.03, 30k GB-s ≈ $0.50) + S3 storage $1 + DynamoDB/SQS $5 ≈ **$22**                                 | Fully managed ISR queues, multi-region edge cache, IAM integration                                            | Requires AWS expertise (CI/CD via SST/CDK), plan enforces 10M request / 50TB caps. Add RDS or Aurora (~$40–80) + ElastiCache (~$15 serverless) for DB/Redis. Sources: [AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/), [CloudFront flat-rate](https://aws.amazon.com/cloudfront/pricing/). |

> _All totals exclude the third-party Postgres provider you already use (Neon/Supabase/etc.). Add ~$20–$40 if you want a fully managed 2vCPU Postgres close to your app._

## Option deep dives

### 1. VPS or bare-metal (OVH, Scaleway, Hetzner)

- **Why**: Lowest cost/latency, total control over Node version, system fonts for Puppeteer, and `.next/cache` persistence.
- **Cost drivers**: VM itself ($13–$60), managed DB/Redis, optional Cloudflare CDN for static assets (~$5 for APO).
- **Limits**: Single failure domain unless you add keepalived/VRRP; need to script system updates, log rotation, and PWA asset cache headers yourself. Add $8/month for a Hetzner Storage Box if you want rolling backups.

### 2. Containerized workloads (Docker on Fly.io / Render / Railway)

- **Fly.io**: One `shared-cpu-2x` Machine (web) + one Worker gives enough burst headroom; volume snapshots cost $0.08/GB-month beyond the free 10GB. Use Madrid (`mad`) or Paris (`cdg`) regions for Morocco proximity.
- **Render**: Pricing jumps fast when you add workers/databases. However, you get managed SSL, autoscaling, and direct cron support for reminders.
- **Railway**: Cheapest if your services idle frequently—the $20 Pro credit often covers the entire month at current load. Watch the 250GB/project volume ceiling and pay attention to per-second billing when running migrations or long jobs.

### 3. DigitalOcean App Platform

- Shared tiers start at $12 but throttle too aggressively for SSR; the $25 shared 2GB plan is the realistic baseline. To keep BullMQ alive, either run a Worker component (+$25) or move automation to Fly/Railway.
- Outbound traffic above 40–50GB/month adds $0.02/GB; enabling autoscale beyond 1 container multiplies costs quickly because each replica is billed at the same rate.

### 4. Jamstack + edge adapters (Netlify, Cloudflare Pages, AWS OpenNext)

- **Netlify Pro**: Credits easily cover 150k monthly requests (45 credits) and ~5GB of builds. Extra credits are $18 per 1,000. Keep an external worker for BullMQ; Netlify Scheduled Functions still cap at 15-min execution.
- **Cloudflare Pages**: Add the $5 Workers Paid plan to unlock ISR compute, Durable Objects for revalidation queues, and KV for the incremental cache. Unlimited bandwidth + POPs in Casablanca/Agadir make it ideal for Moroccan POS devices. Need to ensure UploadThing uses R2 or direct S3-compatible buckets.
- **AWS OpenNext**: Even with CloudFront Launch plan ($15/mo), Lambda costs stay inside free tier at this traffic level. You still pay for RDS/ElastiCache, so the “all-in” AWS bill lands closer to $70–90 once databases are included, but you gain multi-AZ redundancy and IAM.

## Recommendation for ~1k daily users

1. **Primary choice – Fly.io hybrid stack (~$40/mo).**

   - Web + worker Machines in Madrid keep latency <40ms to Morocco.
   - Upstash Redis (built into Fly billing) shares both BullMQ jobs and the Next cache (`NEXT_CACHE_REDIS_URL`).
   - Pair with your existing managed Postgres (Neon/Supabase) so you avoid stateful Fly Postgres.
   - Add Cloudflare CDN in front for image caching + DDoS ($0 plan) if you expose `next start` directly.

2. **Edge-first alternative – Cloudflare Pages + Workers ($25–30/mo).**

   - Deploy via OpenNext to get distributed ISR + middleware compatibility.
   - Use Workers KV/Durable Objects for incremental cache, meaning zero cold-cache issues when you add replicas.
   - Keep the BullMQ worker on Fly/Railway because long-running Puppeteer exports are a poor fit for Workers.

3. **Budget floor – OVH VPS-3 + Cloudflare APO (~$55/mo including DB/Redis).**
   - Best for teams comfortable managing Ubuntu, Nginx, fail2ban, and log shipping.
   - Add a systemd service for the worker plus nightly rsync to Backblaze B2 or an OVH Object Storage bucket.

Whichever route you take, standardize on:

- `output: "standalone"` builds + multi-stage Dockerfiles to keep artifacts portable.
- Redis-backed `next/cache` (via `NEXT_CACHE_REDIS_URL`) so scaling out later is no longer a migration.
- External managed Postgres (Neon, Supabase, Tembo, Crunchy) to avoid vendor lock-in when switching hosts.

With the above, you can sustain the 1k daily operator workload comfortably, keep P99 SSR latency low for POS tablets, and still have a path to multi-region or CDN-first deployments without rewriting the app.
