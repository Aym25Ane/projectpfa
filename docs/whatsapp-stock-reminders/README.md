# WhatsApp Stock Reminder Service

## 1. Overview

- Purpose: deliver timely stock snapshots to affiliate sellers over WhatsApp so they can replenish quickly and promote the right items.
- Primary beneficiaries: marketplace operations team (configure and monitor reminders) and registered sellers (receive updates).
- Deliverables:
  - Admin tooling for scheduling, previewing, and monitoring reminders.
  - Background delivery service that composes seller-ready messages and calls the WhatsApp Cloud API.
  - Observability and safeguards that keep runs compliant with Meta policies.

## 2. Business Context

- Current pain: manual WhatsApp broadcasts are inconsistent and dependent on the operations team.
- Business value: automated updates raise seller engagement, reduce overselling, and surface slow-moving inventory.
- Scale target: 30 000 outbound messages per month across the seller base.

## 3. WhatsApp Policy Essentials

- Customer-service window: after a seller messages the business, replies within 24 hours are free-form and uncharged.
- Business-initiated messaging: sending outside the 24 hour window requires approved templates and is billed per message.
- For predictable daily pushes assume business-initiated utility templates; track per-country pricing in Meta's rate card.
- Maintain opt-in evidence and respect unsubscribe keywords to meet WhatsApp terms.

## 4. Cost Planning

- Morocco utility-template rates typically land between USD 0.003 and 0.005 per message; confirm exact figure in the Business Manager.
- Estimated monthly spend at 30 000 messages: USD 90 to 150 plus any Business Solution Provider surcharge.
- Budget guardrails: store rolling send counts, expose a monthly cap, and alert when 80 percent of the limit is reached.

## 5. Functional Requirements

- Admin config:
  - Enable or pause reminders.
  - Select reminder time, timezone, optional weekend skipping.
  - Curate product list with ordering and custom notes.
  - Provide intro text and attachment links where needed.
- Delivery:
  - Compose localized messages with per-variant availability and optional images.
  - Send to each opted-in seller as an individual WhatsApp conversation.
  - Retry transient API failures with exponential backoff.
- Monitoring:
  - Persist run history with status, counts, payload snapshot, and error messages.
  - Surface delivery failures in the admin UI and via alerting channel.

## 6. Non-Functional Requirements

- Scalability: support thousands of sellers without blocking UI threads; job queue processing must be idempotent.
- Reliability: once a reminder is marked sent it must have either succeeded, logged a failure, or scheduled a deterministic retry.
- Security: WhatsApp tokens and phone-number IDs stored in secrets manager or environment variables with least-privilege access.
- Compliance: log consent events, support manual opt-out, and redact payloads in logs beyond operational metadata.

## 7. Target Architecture

- Core components:
  - Admin App (Next.js): configuration UI, server actions, reminder preview, run history.
  - Scheduler: cron trigger (Vercel cron or Cloud Scheduler) that enqueues reminder jobs.
  - Reminder Worker (Node.js service): dequeues jobs, composes payloads, and sends WhatsApp messages.
  - WhatsApp Adapter: isolated module for API calls, rate limiting, templating, and error normalization.
- Integration flow:
  1. Admin updates reminder config; Prisma persists records in `AutomatedReminder` tables.
  2. Scheduler checks due reminders and enqueues work items `{ reminderId, scheduledFor }` in Redis-backed queue (BullMQ).
  3. Worker fetches seller recipients, normalizes phone numbers, composes text/media chunks, and calls the adapter per seller.
  4. Worker records results in `AutomatedReminderRun` with payload snapshot and recipient summary.
  5. Admin UI queries recent runs and presents status and errors.

## 8. Service Placement

- Recommended approach: keep configuration UI and Prisma models inside the main Next.js app but run the worker as a separate process or container in the same repository.
- Advantages:
  - Independent scaling and deployment cadence for delivery workloads.
  - Isolation of secrets and long-running tasks from the web request lifecycle.
  - Shared codebase for types and validation while keeping clear responsibility boundaries.
- Alternative: fully separate microservice if future roadmap includes additional channels (SMS, email) or external consumers.

## 9. Data Model Summary

- `AutomatedReminder`: identifies the WhatsApp stock reminder, scheduling metadata, provider, and group/sender identifiers.
- `AutomatedReminderProduct`: ordered association with marketplace products including custom notes and priority.
- `AutomatedReminderRun`: execution ledger with timestamps, status, counts, payload snapshot, and error message.
- `AutomatedReminderRunRecipient` (optional future table): normalized per-recipient outcomes when more granularity is required.

## 10. Message Lifecycle

- Fetch reminder configuration and seller recipients.
- Compute prioritized product inventory snapshot with variant availability and primary images.
- Generate intro text and per-product blocks; validate against template placeholders if using template-based sends.
- For each reachable seller:
  - Ensure phone number normalization (strip punctuation, enforce country codes).
  - Send intro text via `messages` endpoint.
  - Send product items as image or text messages depending on available media.
  - Capture API response for auditing.
- Aggregate successes and failures, mark run status, and surface partial failures with actionable diagnostics.

## 11. Configuration & Secrets

- Environment variables:
  - `WHATSAPP_API_TOKEN`: long-lived or refreshed access token.
  - `WHATSAPP_PHONE_NUMBER_ID`: sending phone number identifier.
  - `WHATSAPP_API_VERSION`: Graph API version (default `v22.0`).
  - `REMINDER_QUEUE_URL` or Redis connection string.
- Store tokens in Vercel/host secret manager; rotate quarterly or when revoking scopes.
- Keep provider-specific template IDs controlled in database or configuration files.

## 12. Error Handling & Observability

- Wrap WhatsApp requests with structured logging (status, error payload, message ID).
- Classify failures:
  - Transient (rate limit, network timeouts) → retry with jitter.
  - Permanent (invalid template, opt-out) → record failure, mark seller unreachable.
- Metrics:
  - Sends per run, success rate, failure breakdown, retry count, time to deliver.
- Alerts:
  - Trigger notifications when failure percentage exceeds threshold or when monthly send quota is near limit.

## 13. Testing Strategy

- Unit tests for:
  - Message composition logic and template variable substitution.
  - Phone-number normalization and recipient filtering.
  - WhatsApp adapter error classification.
- Integration tests using sandbox or mocked Graph API endpoints.
- Load test worker queue with staged data to ensure throughput for 30 000 monthly sends.
- Manual staging verification with live WhatsApp test numbers before production rollout.

## 14. Deployment & Rollout

- Phase 1: Deploy admin UI and manual send capability using sandbox credentials.
- Phase 2: Enable background worker with limited seller cohort; monitor run metrics daily.
- Phase 3: Expand to full seller list; enable automatic cron schedule; configure alerts in Ops channel.
- Post-launch: review monthly cost report, adjust frequency or segmentation if spend exceeds forecast.

## 15. Risks & Mitigations

- Pricing drift: monitor Meta announcements and adjust rate assumptions; negotiate BSP rates if applicable.
- Deliverability: maintain opt-in records and respond to user opt-outs quickly to avoid quality score degradation.
- Token expiration: set automated health checks that validate credentials and raise alarms before expiry.
- Data accuracy: inventory snapshot API must be consistent; add checksum to detect stale product data.

## 16. Future Enhancements

- Seller segmentation by region or category with tailored product lists.
- Multilingual content with per-seller locale detection.
- Attach campaign images or PDFs using media uploads to WhatsApp Cloud API.
- Extend reminder engine to additional channels (email, push) via shared queue and adapter pattern.
- Introduce per-recipient analytics to identify dormant sellers and trigger follow-ups.

## 17. Reference Implementation Notes

- Current codebase already includes Prisma models, server actions, and page scaffolding for reminders.
- Delivery logic should remain in the worker layer while the Next.js action triggers queue inserts and renders run history.
- When running locally, use the WhatsApp Cloud API sandbox phone number for verification flows.

## 18. Local Docker Testing

- `Dockerfile.worker` builds the reminder worker with pnpm and runs `pnpm reminder:worker`.
- `docker-compose.yml` launches Redis (`redis:7.4-alpine`) and the worker container against the same codebase.
- Populate `.env` with `DATABASE_URL`, WhatsApp credentials, and optional concurrency values; compose mounts the file automatically.
- Start the stack via `docker compose up redis whatsapp-reminder-worker` and observe worker logs to confirm queue connectivity.
- The Next.js app can continue running locally (via `pnpm dev`) and use the compose Redis instance by setting `REDIS_URL=redis://localhost:6379`.

---

Prepared for senior stakeholders, engineering teams, and operations to align on design, cost, and rollout of the WhatsApp Stock Reminder Service.
