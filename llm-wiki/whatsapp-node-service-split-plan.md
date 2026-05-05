# WhatsApp Node Service Split Plan

## Goal

Move WhatsApp transport, session management, webhook handling, and outbound delivery out of the Next.js app into a separately hosted Node service so it can scale and fail independently from Vercel.

Assumption: by "bialys" you likely mean **Baileys**. This plan is written for a Baileys-style unofficial WhatsApp Web client integration, but the service boundary also keeps the door open for a future official provider.

## Current State Audit

### 1. Admin WhatsApp configuration surface

Current admin WhatsApp management lives in:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/whatsapp/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/whatsapp/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/whatsapp/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/whatsapp/_components/whatsapp-admin-page.tsx`

Today this surface handles:

- provider selection (`wasender` or `meta`)
- credential storage in `WhatsAppConfig`
- connection testing
- webhook secret display
- inbound number access mapping
- manual group creation / sync / member add-remove
- manual group message sending
- opt-out management and delivery stats

### 2. Admin WhatsApp automation / messaging surface

Current broadcast and reminder UI lives in:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_components/whatsapp-messaging-page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_components/whatsapp-reminder-page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/actions.ts`

Today this surface handles two different jobs:

- ad hoc group messaging and stock broadcasts to WhatsApp groups
- scheduled seller reminders with product snapshots and run history

### 3. Inbound webhook automation

Inbound message handling currently runs inside the app at:

- `src/app/api/whatsapp-webhook/route.ts`

That route currently:

- verifies webhook requests
- parses provider payloads
- handles `stock`, product-number replies, `help` / `aide`, `STOP`, and `START`
- loads seller visibility and warehouse context from app logic
- returns live stock data back through WhatsApp

This is tightly coupled to commerce logic, warehouse visibility, and seller authorization.

### 4. Worker / queue path

Scheduled reminder execution currently uses:

- `src/lib/queues/whatsapp-reminder-queue.ts`
- `src/workers/whatsapp-reminder-worker.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/reminder-delivery.ts`

Important detail: the reminder worker does **not** send through the main provider abstraction. It still uses direct Meta Cloud helpers in:

- `src/lib/whatsapp/messages.ts`

### 5. Data model already in the main app DB

Relevant tables/models today:

- `AutomatedReminder`
- `AutomatedReminderProduct`
- `AutomatedReminderRun`
- `WhatsAppConfig`
- `WhatsAppOptOut`
- `WhatsAppMessageMetric`
- `WhatsAppGroup`
- `WhatsAppGroupMember`
- `WhatsAppGroupMessage`

Defined in:

- `prisma/schema.prisma`

## Main Problems In The Current Design

### 1. Provider handling is inconsistent

The codebase has a provider abstraction in:

- `src/lib/whatsapp/types.ts`
- `src/lib/whatsapp/provider.ts`
- `src/lib/whatsapp/config-service.ts`

But actual execution is split:

- group management and group messaging are effectively **Wasender-only**
- reminder delivery is effectively **Meta-only**
- inbound webhook logic is provider-aware, but still executes inside the main app

So the current design is not one coherent WhatsApp runtime.

### 2. The app mixes control-plane and execution-plane concerns

The Next.js app is currently doing all of this:

- admin configuration UI
- business rules and seller visibility
- webhook handling
- session/provider orchestration
- outbound delivery
- reminder worker execution

That makes WhatsApp reliability depend on the web app deployment shape.

### 3. Unofficial session-based providers do not belong on Vercel

If you move to Baileys or a similar session-based unofficial stack, you should expect:

- long-lived socket connections
- QR/session reconnect flows
- local auth/session persistence
- retry loops and background recovery
- more memory/CPU variance than normal server actions

That is a poor fit for Vercel-hosted app runtime and a much better fit for a dedicated Node service.

### 4. Duplicating business logic in the new service would be a mistake

The inbound stock flow depends on seller scoping, visible products, warehouse stock, and formatting rules already implemented in the app. Re-implementing that logic inside the new service would create drift.

## Recommended Target Architecture

## High-level split

Keep the **Next.js app** as the **control plane**.

Move a new **Node WhatsApp service** into the **execution plane**.

### Next.js app should keep owning

- admin pages and forms
- reminder definitions and product selection UX
- seller visibility rules
- stock query logic
- warehouse-aware inventory reads
- message preview generation
- reporting views for admins

### Node WhatsApp service should own

- Baileys session lifecycle
- QR / reconnect / device status
- outbound send execution
- outbound retries / backoff / pacing
- inbound webhook or socket event consumption
- group operations against WhatsApp
- delivery receipts and event normalization
- service health and worker concurrency

## Recommended integration pattern

Do **not** make the new service a second copy of the app domain.

Instead:

1. The app decides **what** should be sent and **to whom**.
2. The service decides **how** to send it over WhatsApp reliably.
3. For inbound seller commands, the service asks the app for business answers instead of re-implementing them.

## Proposed service responsibilities

### A. Session management

The new service should expose internal endpoints for:

- session status
- QR generation / refresh
- reconnect
- logout / re-pair
- health checks

Example surface:

- `GET /internal/session`
- `POST /internal/session/reconnect`
- `POST /internal/session/logout`
- `GET /internal/health`

### B. Outbound messaging

The service should accept normalized outbound jobs such as:

- send text to a group
- send image + caption to a group
- send a seller reminder batch
- send a direct reply to one seller

Example surface:

- `POST /internal/messages/groups/text`
- `POST /internal/messages/groups/image`
- `POST /internal/messages/direct/text`
- `POST /internal/reminders/send`

### C. Group management

Move group execution fully into the service:

- create group
- sync group metadata
- add participants
- remove participants
- send group message

Example surface:

- `POST /internal/groups`
- `POST /internal/groups/sync`
- `POST /internal/groups/{groupJid}/participants`
- `DELETE /internal/groups/{groupJid}/participants/{phone}`
- `POST /internal/groups/{groupJid}/messages`

### D. Inbound event handling

The service should own inbound WhatsApp events and normalize them into a stable event model:

- `message.received`
- `message.sent`
- `message.failed`
- `message.delivered`
- `session.connected`
- `session.disconnected`

For seller commands like `stock`, `help`, or a product-number reply:

- service receives message
- service resolves sender/session metadata
- service calls app internal endpoints for business answers
- app returns formatted or semi-formatted reply payload
- service sends the reply

This keeps the seller-facing WhatsApp bot behavior correct without cloning app logic.

## Recommended app-to-service boundary

### Option A: Service reads the main app database directly

Pros:

- fastest to build
- admin UI can keep using existing tables
- fewer integration endpoints at first

Cons:

- the service becomes tightly coupled to Prisma schema details
- harder to secure with least privilege
- harder to evolve independently

### Option B: Signed internal API between app and service

Pros:

- clean ownership boundary
- easier future provider swap
- least-privilege access
- easier to host the service separately

Cons:

- more initial work
- app must expose a few internal endpoints

### Recommendation

Use a **hybrid** approach:

- the service may read/write a **small dedicated WhatsApp persistence area**
- the app remains the source of truth for commerce/business data
- the service should call app internal endpoints for seller lookup, stock visibility, recipient resolution, and reminder payload generation

That gives you separation without rewriting all app business logic.

## Suggested data ownership

### Keep in the main app DB

- `AutomatedReminder`
- `AutomatedReminderProduct`
- `AutomatedReminderRun`
- seller-phone and visibility data
- admin-managed inbound access rules

Reason: these are business/admin concepts, not transport concepts.

### Move or mirror into the service domain

- WhatsApp session state
- QR / auth credentials
- low-level message attempts
- raw provider events
- reconnect history
- delivery receipt timeline

Recommended new service tables:

- `whatsapp_service_session`
- `whatsapp_service_event`
- `whatsapp_outbound_attempt`
- `whatsapp_inbound_message`
- `whatsapp_group_snapshot`

The existing app-facing tables like `WhatsAppGroup` and `WhatsAppGroupMessage` can either:

- remain canonical in the main app DB and be updated by the service, or
- become read models replicated from service events

I would prefer the second approach long-term, but the first is the lower-friction migration path.

## Specific recommendations for this repo

### 1. Stop sending reminders directly from Meta helpers

Today reminder execution in:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/reminder-delivery.ts`

still uses:

- `src/lib/whatsapp/messages.ts`

That should be replaced by a call to the new service. Otherwise you will still have two independent WhatsApp runtimes.

### 2. Remove provider-specific execution from server actions

Today these actions instantiate `WasenderProvider` directly:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/whatsapp/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-actions.ts`

After the split, these actions should call the Node service instead.

### 3. Keep inbound stock intelligence in the app

The stock-response behavior in:

- `src/app/api/whatsapp-webhook/route.ts`

depends on seller visibility and warehouse-aware stock logic. Keep that domain logic in the app, but convert it into internal service-consumable endpoints instead of letting the webhook live in Next.js.

### 4. Treat the service as the only WhatsApp transport runtime

After migration, the app should no longer:

- connect to Baileys
- hold socket/session state
- send provider HTTP requests directly
- own WhatsApp webhook execution

It should only orchestrate and observe.

### 5. Add signed internal auth between app and service

Use HMAC or a shared service token for:

- app -> service commands
- service -> app internal business lookups
- service -> app event callbacks if needed

Do not rely only on IP allowlists.

## Proposed deployment shape

### Service runtime

- Node.js service, not serverless
- persistent process manager or container
- separate autoscaling policy from Vercel
- own Redis for queues/retries
- persistent disk or durable store for Baileys auth state

Good fits:

- Fly.io
- Railway
- Render background service
- VPS / Docker on your own host

### Minimum components

- API server
- session manager
- outbound queue worker
- inbound event processor
- persistence layer

## Suggested migration path

### Phase 1. Introduce service boundary without changing admin UX

- keep the current admin pages
- replace direct `WasenderProvider` calls with service API calls
- replace reminder delivery with service API calls
- keep writing to existing app tables for now

### Phase 2. Move inbound webhook runtime out of Next.js

- service receives WhatsApp inbound events
- app exposes internal endpoints for seller resolution and stock responses
- service sends final replies

### Phase 3. Move transport-level observability into the service

- raw event logs
- reconnect history
- delivery attempt traces
- health dashboards

### Phase 4. Clean up app schema and provider code

- remove direct Wasender execution code
- deprecate legacy Meta-only reminder helpers
- simplify `WhatsAppConfig` into service connection settings instead of provider credentials for app runtime

## Final Recommendation

Build the new WhatsApp runtime as a **separate Node service using Baileys**, but do **not** move seller stock/business logic into it.

The clean design for this repo is:

- **App** = admin UI, reminder definitions, stock/visibility rules, reporting
- **Service** = WhatsApp session, send pipeline, inbound event runtime, retries, group execution

That gives you the deployment isolation you want, lets you scale WhatsApp separately, and avoids damaging the Vercel app with long-lived session concerns.
