# Seller Content Hub Routing and Banners

## Scope

This note tracks the seller dashboard entrypoint refactor and content hub UI/data enhancements for:

- seller default landing behavior,
- seller overview route relocation,
- content banners,
- announcement card background color customization.

## Routing Changes

### Seller default dashboard target

- Auth and dashboard helpers now route seller users to `'/dashboards/seller/content'` as the primary dashboard URL.
- This applies to:
  - middleware guest-route redirect handling,
  - sign-in role-based post-login redirects,
  - generic dashboard URL helper used by shared navigation CTA components,
  - admin impersonation API default dashboard resolution.

Canonical paths:

- `src/middleware.ts`
- `src/components/auth/sign-in-form.tsx`
- `src/lib/dashboard-redirect.ts`
- `src/app/api/admin/impersonate/route.ts`

### Seller overview route move

- Historical seller analytics page content moved from route root to `'/dashboards/seller/overview'`.
- Route root now performs compatibility redirect:
  - `'/dashboards/seller' -> '/dashboards/seller/content'`.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/page.tsx` (redirect)
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/overview/page.tsx` (analytics dashboard implementation)

### Seller navigation update

- Seller navigation `Overview` item now points to `'/dashboards/seller/overview'`.
- Permission map explicitly includes `'/dashboards/seller/overview'` with `dashboard:seller:access`.

Canonical paths:

- `src/data/navigations.ts`
- `src/configs/navigation-permissions.ts`

## Content Hub Data Model Enhancements

`Content` adds optional presentation fields to support feed card background styling.

New field:

- `backgroundColor: String?` (HEX expected in app validation)

Global banner data now lives in dedicated `Banner` model.

Fields used by seller carousel:

- `title: String`
- `description: String`
- `imageUrl: String?`
- `backgroundColor: String?`
- `textColor: String?`
- `ctaLabel: String?`
- `ctaLink: String?`
- `priority: Int @default(0)`
- `isActive: Boolean @default(true)`

Index:

- `@@index([isActive, priority, createdAt])`

Canonical path:

- `prisma/schema.prisma`

Migrations:

- `prisma/migrations/20260422224000_add_content_banners_and_background_color/migration.sql`
- `prisma/migrations/20260423094500_extend_banner_fields_for_seller_hub_carousel/migration.sql`

## Validation and Server Actions

Admin content validation supports background color fields.

- `backgroundColor` accepts optional `#RRGGBB` only.
  Admin actions persist `backgroundColor` for content cards.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/content/_lib/validations.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/content/_lib/actions.ts`

## Admin Forms

Create/Edit content forms include:

- background color input via color picker + HEX text field.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/content/_components/create-content-form.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/content/[id]/edit/_components/edit-content-form.tsx`

## Seller Content Hub Rendering

Seller feed includes top carousel banners and styled cards.

### Banners

- Seller banner query reads active rows from `Banner` model.
- Feed renders up to 3 banners above content list.
- Carousel behavior:
  - auto-slide every 5s,
  - pause on hover,
  - previous/next arrows + dot indicators,
  - hidden when no active banners,
  - no auto/manual slide controls when only one banner.
- Dismissed banners are persisted in localStorage key `seller-content-hub-dismissed-banners-v1`.
- Banner slide supports optional background image with dark overlay, optional CTA label/link, and optional textColor override.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-banners.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-feed.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/page.tsx`

### Background color and readability

- Announcement rows apply admin-selected `backgroundColor` directly when provided.
- Invalid color values are safely ignored.

Canonical paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-card.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-detail-view.tsx`

## Permissions

No permission keys were removed or renamed for content operations.

- Existing content permissions remain authoritative:
  - `content:view`
  - `content:create`
  - `content:update`
  - `content:delete`

Validation/action/query changes are layered on top of existing `requirePermission(...)` checks.
