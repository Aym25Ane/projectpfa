# LLM Wiki Log

## [2026-05-11] feat | Localize admin and warehouse BL pages

- Added dedicated BL dictionary slices for admin and warehouse dashboards and extended the merged dictionary typing in `src/lib/get-dictionary.ts`.
- Localized the active BL list and BL creation routes for admin and warehouse, including headers, filters, empty states, pagination, download menus, selection summaries, validation messages, success dialogs, and BL action buttons.
- Reused delivery status dictionary labels inside unified BL parcel tables so BL row statuses no longer render as raw enum text.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/add/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-bl-list-table.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-add-bl-content.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/add/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/_components/warehouse-unified-add-bl-content.tsx`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin-bl.json`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/warehouse-bl.json`

## [2026-05-11] fix | Finish delivery dashboard localization sweep and remove NEW_PARCEL from manual admin edits

- Removed `NEW_PARCEL` from the legacy admin delivery status-update dialog so dashboard manual edits cannot send an existing delivery back to parcel creation.
- Localized the remaining legacy admin delivery list stack (`new-parcels`) including table columns, BL actions, sync-results dialog, status filter labels, and selection aria copy.
- Added missing shared delivery selection labels to the admin, warehouse, and seller delivery dictionaries so unified delivery tables no longer hardcode English checkbox labels in page wrappers.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/update-status-dialog.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/delivery-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/delivery-list-action-bar.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/delivery-list-table.tsx`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin-delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/warehouse-delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/seller.json`

## [2026-05-09] fix | Add inline pickup-board scanner and block pre-pickup status regression

- Added an embedded scan dialog to the delivery pickup-board screens so couriers can scan and claim parcels directly from `/delivery/available` and `/delivery/orders` without navigating to the standalone scan page.
- Reused the shared delivery scanner component in embedded mode and refreshed pickup-board data after successful claim.
- Tightened delivery detail manual status editing so pre-pickup states (`NEW_PARCEL`, `WAITING_PICKUP`, `PRE_PICKED_UP`) are no longer available as manual targets after courier assignment.
- Canonical code paths:
  - `src/app/[lang]/(delivery-layout)/delivery/_components/pickup-scan-dialog.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/scan/_components/barcode-scanner-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/available/_components/available-orders-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/orders/_components/orders-tabs-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/deliver/[id]/_components/delivery-detail-client.tsx`

## [2026-05-09] fix | Upgrade delivery detail status control to searchable localized combobox

- Replaced the `/delivery/deliver/[id]` manual status selector with a searchable command-style combobox.
- Localized manual status and issue status option labels through the delivery dictionaries instead of raw status config names.
- Added missing internal delivery status label entries to `en`, `fr`, and `ar` delivery dictionaries so team-follow-up and repeated-attempt statuses render correctly.
- Canonical code paths:
  - `src/app/[lang]/(delivery-layout)/delivery/deliver/[id]/_components/delivery-detail-client.tsx`
  - `src/data/dictionaries/{en,fr,ar}/delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/delivery-extra.json`

## [2026-05-09] fix | Accept parcel identifiers in delivery pickup scan flow

- Fixed `/delivery/scan` lookup so courier pickup no longer depends only on item-level product barcodes.
- `lookupByBarcode(...)` now accepts:
  - internal parcel `deliveryNumber` from the generated label barcode/QR,
  - internal parcel record `id`,
  - exact order number,
  - legacy product barcode fallback.
- Updated delivery scan copy to explain that manual entry can use a barcode, parcel number, or parcel ID.
- Canonical code paths:
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
  - `src/app/[lang]/(delivery-layout)/delivery/scan/_components/barcode-scanner-client.tsx`
  - `src/data/dictionaries/{en,fr,ar}/delivery-extra.json`

## [2026-05-08] feature | Replace internal delivery request flow with BL-first pickup-by-scan

- Removed the active request/approval loop from the delivery personnel app flow.
- Added shared internal BL generation in `src/lib/internal-delivery-bl.ts` and rewired both:
  - admin manual BL creation, and
  - admin `sendToInternalDelivery(...)`
  to use the same BL-first lifecycle.
- Internal delivery creation now keeps parcels in `NEW_PARCEL` until BL generation/upload succeeds, then moves them into `WAITING_PICKUP`.
- Delivery pickup boards now show only unassigned internal parcels in `WAITING_PICKUP`; raw processing orders no longer leak into the `/delivery` app.
- Barcode scan now atomically claims the parcel for the scanning courier, changes status to `PICKED_UP`, and hides the parcel from other couriers.
- Reduced delivery app waterfalls by server-preloading the home, available, orders, and assigned pages and narrowing delivery query payloads.
- Removed delivery request entries from admin/warehouse dashboard navigation so the retired approval path is no longer surfaced operationally.
- Canonical code paths:
  - `src/lib/internal-delivery-bl.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_lib/internal-bl-actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
  - `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-home.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/available/_components/available-orders-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/orders/_components/orders-tabs-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/scan/_components/barcode-scanner-client.tsx`
  - `src/data/dictionaries/{en,fr,ar}/delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/delivery-extra.json`

## [2026-05-06] fix | Correct delivery login redirects and add delivery i18n infrastructure

- Fixed delivery-user redirect selection after credential login by tightening callback URL validation in `src/components/auth/sign-in-form.tsx`; generic `/${lang}/dashboards` callbacks no longer win over role-specific delivery routing.
- Fixed admin impersonation redirect selection for delivery personnel in `src/app/api/admin/impersonate/route.ts` and `src/app/[lang]/(plain-layout)/impersonate/page.tsx` by including `dashboard:delivery:access` in dashboard claim resolution and defaulting delivery users to `/${lang}/delivery`.
- Added delivery dictionary files for `en`, `fr`, and `ar` plus shared delivery i18n context/helpers under the delivery layout.
- Added `delivery-extra.json` overlays for `en`, `fr`, and `ar` to cover the remaining `/delivery` route copy without destabilizing the original delivery dictionary file.
- Wired the delivery shell and the main nested delivery client components to the new delivery localization layer, including locale-aware relative-time/date formatting and localized user-facing delivery errors/toasts across home, available orders, assigned deliveries, orders tabs, history, profile, scan, and delivery detail.
- Canonical code paths:
  - `src/components/auth/sign-in-form.tsx`
  - `src/app/api/admin/impersonate/route.ts`
  - `src/app/[lang]/(plain-layout)/impersonate/page.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/layout.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-layout-wrapper.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-i18n-provider.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n.ts`
  - `src/data/dictionaries/{en,fr,ar}/delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/delivery-extra.json`

## [2026-05-07] fix | Add return-to-admin control to delivery impersonation shell

- Reused the existing shared impersonation indicator in the delivery layout header so an admin impersonating a delivery personnel account can jump back to admin with one click.
- Updated the typed dictionary contract to include the delivery overlay keys used across the `/delivery` surface.
- Canonical code paths:
  - `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-layout-wrapper.tsx`
  - `src/components/layout/impersonation-banner.tsx`
  - `src/lib/get-dictionary.ts`

## [2026-05-03] feature | Redesign seller overview KPI block and update KPI definitions

- Reworked seller overview KPI presentation to match the v0 reference design from `../b_BO0AkexRGLB` while keeping the existing Maroc Affiliate overview route, server data loading, charts, and surrounding sections.
- Replaced the old compact KPI cards with:
  - four large hero KPI cards,
  - a status-card grid,
  - a withdrawal KPI row,
  - shared KPI semantic color tokens in `src/app/globals.css`.
- Updated seller overview KPI definitions:
  - `Revenue` -> `Turnover (Delivered)`,
  - `Success Rate` -> `Delivery Rate`,
  - removed `Avg Order Value` from the overview KPI block,
  - added `Total Net Benefit`,
  - added `Waiting Pickup`,
  - renamed `In Delivery` label to `In Progress`,
  - replaced withdrawal amount KPIs with withdrawn vs not-withdrawn order counts.
- Added dedicated wiki memory for the seller overview KPI contract and canonical code paths.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/overview/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/_components/dashboard-stats-cards.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/_lib/dashboard-queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/types.ts`
  - `src/app/globals.css`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/seller.json`
- Validation:
  - `pnpm exec eslint "src/app/[lang]/(dashboard-layout)/dashboards/seller/_components/dashboard-stats-cards.tsx" "src/app/[lang]/(dashboard-layout)/dashboards/seller/_lib/dashboard-queries.ts" "src/app/[lang]/(dashboard-layout)/dashboards/seller/overview/page.tsx"` passed.
  - `pnpm exec tsc --noEmit` passed.

## [2026-05-02] feature | Port seller content hub to Lovable design system

- Reworked seller `/dashboards/seller/content` to match the provided `../seller-hub` Lovable layout while keeping the existing Next.js server data flow, admin-authored content, banner carousel data, query-param filters, and read-receipt behavior intact.
- Replaced the previous dark custom seller hub treatment with:
  - editorial workspace header and summary chips,
  - Lovable-style themed banner carousel,
  - sticky compact filter bar,
  - neutral row-based feed cards with generated/tinted covers,
  - shared detail article used by both the in-page sheet and direct detail route.
- Added Fraunces as a display font plus reusable content-hub presentation helpers and cover/tone CSS primitives.
- Updated seller content hub wiki notes to reflect the Lovable-aligned design layer.
- Canonical code paths:
  - `src/app/[lang]/layout.tsx`
  - `src/app/globals.css`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/presentation.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/*`

## [2026-05-01] feature | Add seller-scoped customers CRM page

- Added seller `/dashboards/seller/customers` as a dedicated CRM-style page instead of reusing the shared admin/warehouse customers table.
- Implemented seller-scoped aggregation with authenticated `getEffectiveSellerId(...)` ownership rules and server-side list/detail queries.
- Added URL-backed filters for search, segment, activity, sort, pagination, and lazy detail drawer selection via `customerId`.
- Added responsive card-based UI, KPI strip, and customer detail sheet with recent orders, top products, WhatsApp/copy-phone actions, and blacklist visibility.
- Added dedicated `seller:customers:view` RBAC permission, seller page enforcement, seller navigation permission mapping, seed baseline entry, and a safe sync script to assign it to seller/admin roles.
- Added seller sidebar navigation entry and localized dictionary strings for `en`, `fr`, and `ar`.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_components/*`
  - `src/configs/navigation-permissions.ts`
  - `src/data/navigations.ts`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/seller.json`
  - `scripts/add-seller-customers-view-permission.js`
- Validation:
  - `pnpm exec tsc --noEmit` passed.

## [2026-05-01] fix | Correct local-fee routing classification for seller/admin order preview

- Investigated seller `/orders/new` previews showing `deliveryFeeAmount = 0` when the expected fee was `25`.
- Confirmed production root cause in canonical routing data and code:
  - active `CityPricingPolicy` rows currently use `baseFee = 25` and `localFee = 0`,
  - `Main Warehouse` has `city = "System"` but is linked to many cities through `CityWarehousePolicy`,
  - `resolveOrderRoute` and split planning previously treated "city-linked" as equivalent to "local", so linked catch-all warehouses incorrectly received `localFee`.
- Fixed routing so city-policy `localFee` is applied only when:
  - the warehouse is city-linked and eligible, and
  - `normalizeCityName(Warehouse.city)` matches the destination canonical city.
- Preserved explicit warehouse-local overrides (`overrideLocalFee`) as authoritative local pricing.
- Added regression coverage for both single-route and split-route engines.
- Canonical code paths:
  - `src/lib/fulfillment-routing/route-order.ts`
  - `src/lib/fulfillment-routing/plan-split-order.ts`
  - `tests/unit/fulfillment-routing.test.ts`
  - `tests/unit/fulfillment-split-routing.test.ts`
- Validation:
  - `pnpm vitest run tests/unit/fulfillment-routing.test.ts` passed.
  - `pnpm vitest run tests/unit/fulfillment-split-routing.test.ts` passed.
  - `pnpm exec tsc --noEmit` passed.

## [2026-04-30] feature | Localize admin product variant creation page

- Localized `/dashboards/admin/products-variants/create` through `adminDashboard.productVariants.create` dictionary entries for `en`, `fr`, and `ar`.
- Passed the resolved locale dictionary from the server route into the client create form and localized form labels, tabs, dialogs, placeholders, loading text, buttons, and toast messages.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/create/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/create/_components/product-variant-create-form.tsx`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin.json`
- Validation:
  - `pnpm typecheck` passed.
  - `pnpm lint` passed with existing unrelated warnings.

## [2026-04-30] feature | Localize admin product variants list and add variant-type filter

- Localized `/dashboards/admin/products-variants` list page/table/delete dialog through `adminDashboard.productVariants` dictionary entries for `en`, `fr`, and `ar`.
- Added a server-driven variant type faceted filter (`color-size`, `custom`, `none`) with counts and tolerant URL parsing for comma-separated filter values.
- Normalized product-variant table sort parsing to support the shared `useDataTable` JSON sort shape.
- Canonical code paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_components/product-variants-table.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_components/product-variants-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_lib/validations.ts`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin.json`
- Updated `llm-wiki/admin-data-table-pattern.md` with the product variants table as another DataTable reference.
- Validation:
  - `pnpm typecheck` passed.
  - `pnpm lint` passed with existing unrelated warnings.

## [2026-04-30] fix | Enforce unique phone number for users + Moroccan phone validation

- Added `@unique` constraint on `User.phone` in Prisma schema and created migration `20260430120000_add_unique_phone_constraint`.
- Created reusable Moroccan phone validation utility in `src/lib/phone-validation.ts` (`isValidMoroccanPhone`, `moroccanPhoneSchema`).
- Updated all Zod schemas to use `moroccanPhoneSchema`: `RegisterSchema` (both `register-schema.ts` and `user-schema.ts`), `createUserSchema`, `updateUserSchema`, `updateSettingsSchema`, `updateBasicInfoSchema`, `updateContactInfoSchema`, `updateProfileSchema`.
- Added phone uniqueness checks at application level in:
  - Signup: `src/app/api/register/route.ts` + `src/actions/user/register.ts`
  - Admin user creation: `src/actions/user/user.ts` `createUser`
  - Admin user update: `src/actions/user/user.ts` `updateUser` + `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts` `updateUser`
  - Seller settings: `src/components/dashboards/profile/_lib/actions.ts` `updateSettings`
- Added `getUserByPhone` data accessor in `src/data/user.ts`.
- Removed redundant `firstName` and `lastName` columns from admin users data table (`users-table-columns.tsx`) since they are already shown in the "Name / Phone" column.
- Updated P2002 error handling in register route to distinguish phone vs email unique violations.

## [2026-04-28] fix | Stabilize product media previews (HEIC detection + UploadThing URL/caching hardening)

- Investigated repeated broken-image previews in admin product media uploader despite successful UploadThing callbacks.
- Confirmed root cause with file-signature probing: some files uploaded as `.jpg` / `image/jpeg` actually contain HEIC (`ftypheic`) payloads, which browsers often cannot decode.
- Added in-browser HEIC normalization before compression/upload via `heic2any` in `src/utils/image-compression.ts`:
  - detect HEIC/HEIF by MIME and binary signature,
  - convert to JPEG before `browser-image-compression`,
  - keep graceful fallback to original file if conversion fails.
- Hardened upload preview behavior in `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/new/_components/upload.tsx`:
  - resilient preview-url lifecycle and stale cleanup,
  - multi-source image fallback attempts (`preview`, `ufs/url`, canonical, cache-busted retry),
  - deterministic broken-file UI state with actionable guidance for unsupported browser formats.
- Kept UploadThing response handling aligned to `ufsUrl` in `src/app/api/uploadthing/core.ts` (deprecation-safe path).
- Updated PWA runtime caching in `next.config.mjs` to avoid caching UploadThing image responses (`NetworkOnly` for `utfs.io` and `*.ufs.sh`) and added `*.ufs.sh` image remote pattern.
- Added dedicated wiki note for this domain and linked from index:
  - `llm-wiki/media-upload-reliability-notes.md`.

## [2026-04-26] feature | Unified city selection flow — admin/warehouse same as seller

- Moved city selection from inline `CustomerInfoForm` to a separate step AFTER products/cart (same as seller step 3).
- `CustomerInfoForm` now always uses `hideCitySelector={true}` and `routeItems={[]}` for both contexts.
- Admin/warehouse now uses same product search/browse UI as seller (no more QR Scanner + OrderProductGrid tabs).
- Added `getAdminRoutableProductsForOrder` query — fetches all products across active warehouses without seller-scoping.
- `canShowProducts` simplified: only requires `isBaseCustomerInfoComplete` (no `routedWarehouseId` needed).
- `handleCitySelect` now resolves routing asynchronously for admin (calls `previewOrderRoute` to get warehouse + delivery fee).
- City section shows route info (warehouse name, delivery fee) and loading spinner after selection.
- Removed admin-specific states: `activeTab`, `isAdminProductsVisible`, `adminSelectedProductId`, `isAdminProductDialogOpen`, `hasAutoShownProducts`.
- Removed `handleAddToCartAdmin` — admin uses same cart flow as seller.
- Removed unused imports: `OrderProductDialog`, `OrderProductGrid`, `OrderQRScanner`, `Tabs`, `Scan`, `Grid3X3`, `EyeOff`.
- Key files: `seller-order-creation.tsx`, `admin/orders/new/_lib/queries.ts`.

## [2026-04-25] feature | Unified warehouse order creation/edit — same as admin

- Warehouse creation page (`warehouse/orders/new/page.tsx`) now uses `SellerOrderCreation context="admin"` with admin dictionary (`adminDashboard.orders?.create`) and warehouse redirect URL.
- Warehouse edit page (`warehouse/orders/[id]/edit/page.tsx`) now uses `SellerOrderCreation context="admin"` + `splitOrderEdit` prop (same pattern as admin edit). Keeps warehouse authorization check (order must belong to user's managed warehouse).
- Updated `ensureSingleOrderSplitGroup` to accept warehouse managers (`dashboard:warehouse:access`) alongside admin users.
- Deleted old unused components: `SinglePageOrderCreation`, `SinglePageOrderEdit`, `EditOrderCartTable`, `EditOrderProductGrid`, `EditOrderQRScanner`, `EditOrderProgress`, `index.ts` barrel, and `edit/_lib/actions.ts` (~1600 lines removed).
- Warehouse reuses admin dictionary — no separate warehouse dictionary entries needed.
- Key files: `warehouse/orders/new/page.tsx`, `warehouse/orders/[id]/edit/page.tsx`, `admin/orders/[id]/edit/_lib/queries.ts`.

## [2026-04-25] feature | Unified admin order creation/edit — context-aware SellerOrderCreation

- Added `context: "seller" | "admin"` prop to `SellerOrderCreation` (defaults to `"seller"` for zero behavioral change).
- When `context="admin"`: shows QR Scanner + OrderProductGrid tabs (warehouse-scoped) instead of inline seller product search; uses `routedWarehouseId` from `CustomerInfoForm` for warehouse; disables split order suggestion; shows "Seller Profit" label; uses same `createOrder`/`editOrderGroup` actions.
- Replaced admin creation page (`admin/orders/new/page.tsx`): now renders `SellerOrderCreation` with `context="admin"`, admin dictionary, and admin redirect URL. Full i18n (en/fr/ar) via new `orders.create` section in admin dictionaries.
- Replaced admin edit page (`admin/orders/[id]/edit/page.tsx`): uses `ensureSingleOrderSplitGroup` + `getSplitOrderGroupForEdit` + `splitOrderEdit` prop pattern (same as seller edit). Uses `editOrderGroup` (cancel-and-replace) instead of old `editOrder` (in-place mutation).
- Updated `ensureSingleOrderSplitGroup` to support admin users: added `isAdmin` check via `hasPermission("dashboard:admin:access")` so admin users skip the seller ownership check.
- Added full `orders.create` and `orders.edit` dictionary sections to all three admin dictionaries (en/fr/ar) with admin-appropriate labels.
- Old admin components (`SinglePageOrderCreation`, `SinglePageOrderEdit`, `EditOrderCartTable`, `EditOrderProductGrid`, `EditOrderQRScanner`, `editOrder` action) are NOT deleted yet because the warehouse context still uses them. Cleanup deferred until warehouse is also unified.
- Key files: `seller-order-creation.tsx`, `admin/orders/new/page.tsx`, `admin/orders/[id]/edit/page.tsx`, `admin/orders/[id]/edit/_lib/queries.ts`, `en/fr/ar admin.json`.

## [2026-04-25] feature | Unified seller order creation/edit — i18n, pricing, single-order edit, admin plan

- Fixed infinite re-render loop in `SellerOrderCreation` caused by unstable `initialData` object identity on every render. Stabilized with `useRef`.
- Replaced `SinglePageOrderEdit` for seller: ALL seller order edits (with or without siblings) now use `SellerOrderCreation` via `splitOrderEdit` prop. Added `ensureSingleOrderSplitGroup` action to create virtual split groups for single orders.
- Fixed pricing: `orderGrandTotal` now equals items total only (not items + delivery). Profit = items total - cost - delivery. Labels updated to match order details page (Cost Price / Delivery Fee / Your Profit / Total).
- Full i18n pass: all hardcoded English strings replaced with dictionary lookups across `seller-order-creation.tsx`, `customer-info-form.tsx`, `city-selector.tsx`, `order-cart-table.tsx`. Added ~50 new dictionary keys across en/fr/ar.
- Added `scrollForMoreText` prop to `CitySelector` for i18n'd infinite scroll hint.
- Added `loading` and `via` keys to `customerForm.citySelector` and `customerForm.delivery` dictionaries.
- Created `unified-order-creation-edit-plan.md` — plan to extend the same unified component to admin creation/edit, deleting ~2600 lines of duplicated admin code.
- Key files: `seller-order-creation.tsx`, `customer-info-form.tsx`, `city-selector.tsx`, `seller-split-order-edit.tsx`, `seller/orders/[id]/edit/page.tsx`, `admin/orders/[id]/edit/_lib/queries.ts`, `en/fr/ar seller.json`.

## [2026-04-23] feature | Seller split-order group edit flow

- Added seller split-group edit mode that reuses the warehouse-agnostic seller order creation UI when editing split children.
- Added `getSplitOrderGroupForEdit` query, `editOrderGroupSchema`, and shared `editOrderGroup` transactional action.
- Implemented safe replacement strategy: reverse stock, create fresh routed replacement order(s), then mark old children `CANCELLED` with replacement notes instead of hard-deleting them.
- Updated `seller-order-creation-flow.md` and `split-order-group-edit-plan.md` to match the implemented behavior.
- Key files: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-split-order-edit.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`.

## [2026-04-22] feature | Split Order Group UI (Option A — Visual Link)

- Added split group badge + sibling notice to all order tables and detail/edit pages across admin, seller, and warehouse dashboards.
- Fixed `customerId: 0` Zod validation bug in split order creation.
- Updated `seller-order-creation-flow.md` with split group UI section.
- Key files: `split-group-badge.tsx`, `orders-table-columns.tsx`, `new-orders-table-columns.tsx`, `processing-orders-table-columns.tsx`, `in-delivery-orders-table-columns.tsx`, `warehouse-in-delivery-orders-table-columns.tsx`, `single-page-order-edit.tsx`, `unified-order-details.tsx`, `customer-info-form.tsx`, `seller-order-creation.tsx`, `queries.ts` (admin orders + edit).

## [2026-04-23] plan | Split Order Group Edit Plan

- Created `split-order-group-edit-plan.md` — full re-planning edit flow for split order groups.
- Covers: `SellerSplitOrderEdit` component (reuses creation UX), `editOrderGroup` server action (atomic replace), 15 edge cases, 3-layer test matrix (unit + integration + E2E).
- Linked from wiki index.

## [2026-04-12] ingest | Initialize LLM wiki and agent setup cleanup

- Added `AGENTS.md` with first-read order and wiki workflow.
- Added `llm-wiki/` seed pages (`index`, `project-overview`, `architecture`, `workflows`, `log`).
- Added `docs/AGENT_SETUP.md` for local agent folder reinstallation.
- Removed committed per-agent local folders while keeping shared skills in `.agents/skills`.

## [2026-04-12] ingest | Archive stale docs and make wiki primary

- Moved legacy files from `docs/` to `docs/archive/legacy-2026-04/`.
- Added `docs/docs-guide.md` to define active vs archived docs policy.
- Added `llm-wiki/docs-status.md` and linked it from `llm-wiki/index.md`.

## [2026-04-12] ingest | Rename repeated README files for clearer graph

- Renamed non-root `README.md` files to unique, descriptive names.
- Preserved root `README.md` as project entrypoint.
- Reduced Obsidian graph collisions caused by identical note titles.

## [2026-04-12] ingest | Add explicit agent definition-of-done checklist

- Extended `AGENTS.md` with a definition-of-done checklist for meaningful tasks.
- Clarified when wiki updates are required vs optional for trivial edits.

## [2026-04-12] ingest | Document warehouse fulfillment and seller order creation

- Read and mapped warehouse/main-stock/order/delivery coupling across `prisma/schema.prisma` and dashboard order/stock modules.
- Added `llm-wiki/warehouse-fulfillment-system.md` for current warehouse-centric fulfillment behavior.
- Added `llm-wiki/seller-order-creation-flow.md` for seller order flow and shared admin stack dependencies.
- Added `llm-wiki/fulfillment-routing-evolution-notes.md` with impact map and phased architecture options for smart routing/main-stock support.
- Linked new pages from `llm-wiki/index.md`.

## [2026-04-12] ingest | Select main warehouse strategy for fulfillment routing

- Evaluated user-requested direction to treat main stock as a fulfillment warehouse (instead of pre-transfer).
- Added `llm-wiki/main-warehouse-strategy.md` with phased rollout, guardrails, and commit-time routing rules.
- Updated `llm-wiki/fulfillment-routing-evolution-notes.md` with selected Option A.1 and rationale.
- Linked strategy page from `llm-wiki/index.md`.

## [2026-04-12] ingest | Commit to hard cutover and seller aggregate stock UX

- Updated `llm-wiki/main-warehouse-strategy.md` to hard-cut Option A (no dual write) in pre-production context.
- Added seller UX rule: display aggregated stock only (Main Warehouse + other warehouses), rely on backend auto-routing.
- Added `llm-wiki/main-warehouse-cutover-plan.md` with phased implementation, risks, and test matrix.
- Updated `llm-wiki/fulfillment-routing-evolution-notes.md` and `llm-wiki/index.md` accordingly.

## [2026-04-12] ingest | Clarify QR/barcode implications for hard cutover

- Expanded `llm-wiki/main-warehouse-strategy.md` with explicit QR/barcode policy and authority rules.
- Added dedicated QR/barcode workstream to `llm-wiki/main-warehouse-cutover-plan.md` with tasks, target files, and exit criteria.
- Captured parser consistency requirement (right-to-left QR parsing for hyphenated product codes).

## [2026-04-12] lint | Improve wiki graph connectivity for fulfillment docs

- Added "Related Notes" cross-links between:
  - `warehouse-fulfillment-system.md`
  - `seller-order-creation-flow.md`
  - `fulfillment-routing-evolution-notes.md`
  - `main-warehouse-strategy.md`
  - `main-warehouse-cutover-plan.md`
- Added supporting navigation links from `architecture.md`, `workflows.md`, and `project-overview.md` to reduce orphan traversal in Obsidian graph.

## [2026-04-12] ingest | Harden cutover plan for long-term single-source architecture

- Refined `llm-wiki/main-warehouse-cutover-plan.md` into a two-wave execution model:
  - Wave A for full stock cutover/stabilization,
  - Wave B for auto-routing and seller warehouse-agnostic UX.
- Added non-negotiable invariants, expanded module coverage checklist, and stricter rollback posture (no permanent dual model).
- Added missing touchpoints discovered in code audit (warehouse stock-request actions and reminder/messaging stock consumers).
- Synced `llm-wiki/main-warehouse-strategy.md` and `llm-wiki/fulfillment-routing-evolution-notes.md` with the finalized sequencing.

## [2026-04-12] build | Implement Wave A foundation and operational runbook

- Added schema changes for system warehouse metadata in `prisma/schema.prisma` and migration `prisma/migrations/20260412180000_add_system_main_warehouse/migration.sql`.
- Added shared main warehouse resolver/invariant helper: `src/lib/main-warehouse.ts`.
- Protected system warehouses from admin warehouse mutations in `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`.
- Excluded system warehouses from manual warehouse selectors in key queries:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_lib/queries.ts`
- Updated stock request source listing to derive MAIN source from system main warehouse stock in `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries.ts`.
- Added Wave A operational scripts:
  - `scripts/bootstrap-main-warehouse.ts`
  - `scripts/assert-main-warehouse-invariant.ts`
  - `scripts/migrate-main-stock-to-main-warehouse.ts`
  - `scripts/verify-main-stock-parity.ts`
  - `scripts/check-main-stock-usage.ts`
- Added execution runbook for test/prod replay: `llm-wiki/main-warehouse-runbook.md` and linked it from index/strategy/plan pages.

## [2026-04-12] build | Execute test DB cutover foundation commands

- Executed and documented cutover commands in test DB.
- Applied migration via `pnpm exec prisma migrate deploy` (after `migrate dev` shadow DB failure on historical migration).
- Bootstrapped system main warehouse and validated invariant.
- Ran central stock migration and parity verification successfully (2043 rows, total quantity parity 726289, reserved parity 0).
- Updated runbook with exact command outcomes and operational notes for production replay.

## [2026-04-12] build | Wave A write-path cutover (main warehouse stock authority)

- Replaced direct `MainStock` read/write usage with `WarehouseStock(mainWarehouseId)` in:
  - purchases flow (`src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/actions.ts`)
  - returns flow (`src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/queries.ts`)
  - transfer flow (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/queries.ts`)
  - stock-request creation/validation and fulfillment paths:
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries.ts`
    - `src/components/dashboards/stock-requests/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts`
- Removed legacy `mainStock` reservation mutations from order edit actions in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`.
- Re-ran validation and operational commands:
  - `pnpm exec prisma validate`
  - `pnpm exec tsx scripts/check-main-stock-usage.ts`
  - bootstrap/invariant/migrate/parity sequence (all green).

## [2026-04-12] build | Wave A read-path cutover for stock dashboards/products/reminders

- Replaced remaining Wave A read-time `MainStock` dependencies with `WarehouseStock(mainWarehouseId)` in:
  - admin main stock dashboard queries and detail payload (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries.ts`)
  - main stock detail dialog contract/labels (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/product-stock-dialog.tsx`)
  - admin stock type definitions (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/types.ts`)
  - product stock summary/detail aggregator (`src/lib/products/stock-summary.ts`)
  - admin product detail stock readers/types/components:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/types.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_components/product-variants-table.tsx`
  - admin product edit relation safety checks/types/components:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/types.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_components/variant-management-section.tsx`
  - WhatsApp reminder and messaging stock readers:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-actions.ts`
- Validation/ops replay after read-path cutover:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec tsx scripts/check-main-stock-usage.ts` ✅ (no scanned `mainStock` usage)
  - `pnpm exec tsx scripts/bootstrap-main-warehouse.ts` ✅
  - `pnpm exec tsx scripts/assert-main-warehouse-invariant.ts` ✅
  - `pnpm exec tsx scripts/migrate-main-stock-to-main-warehouse.ts` ✅ (`created=0`, `updated=2043`)
  - `pnpm exec tsx scripts/verify-main-stock-parity.ts` ✅ (`rows=2043`, `quantity=726289`, `reserved=0` parity)

## [2026-04-12] build | Establish quality gate foundation (typecheck + vitest + baseline tests)

- Added formal test tooling and commands:
  - `vitest`, `@vitest/coverage-v8` in `package.json`
  - scripts: `typecheck`, `test`, `test:unit`, `test:integration`, `test:watch`, `test:coverage`
  - config/setup: `vitest.config.ts`, `tests/setup.ts`
- Stabilized strict TypeScript checks for main warehouse cutover scripts:
  - extracted typed parity logic into `src/lib/main-stock-parity.ts`
  - updated `scripts/verify-main-stock-parity.ts` to consume typed shared parity function
  - tightened typing in `scripts/migrate-main-stock-to-main-warehouse.ts`
- Migrated ad-hoc script-style tests into structured Vitest suites:
  - unit: `tests/unit/main-stock-parity.test.ts`
  - unit: `tests/unit/product-stock-summary.test.ts`
  - unit: `tests/unit/seller-visibility.test.ts`
  - unit: `tests/unit/order-risk-status.test.ts`
  - unit: `tests/unit/pos-cart-hold.test.ts`
  - unit: `tests/unit/liability-withdrawal-net.test.ts`
  - integration: `tests/integration/order-risk-returned-statuses.test.ts`
- Removed replaced legacy root-level ad-hoc tests under `tests/*.test.ts`.
- Quality gate execution results:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (7 files, 19 tests)
  - `pnpm lint` ✅ with pre-existing non-blocking warnings in unrelated files.
- Added durable testing documentation:
  - `llm-wiki/testing-strategy.md`
  - linked from `llm-wiki/index.md`, `llm-wiki/project-overview.md`, `llm-wiki/architecture.md`, and `llm-wiki/main-warehouse-runbook.md`.

## [2026-04-12] ingest | Clarify city-domain strategy prerequisite before Wave B routing

- Deep-reviewed current seller order creation fee path and confirmed warehouse-first coupling:
  - seller page and warehouse selection (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/page.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`)
  - city lookup (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`)
  - fee computation (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/delivery-utils.ts`)
  - order persistence contract (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/validations.ts`)
  - delivery integration city reference usage (`src/lib/delivery-client/index.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts`).
- Captured confirmed product decisions for next phase:
  - exact delivery fee is shown only after route selection,
  - warehouse-city visibility remains manually configurable per warehouse.
- Added canonical planning note:
  - `llm-wiki/city-domain-and-routing-principles.md`.
- Expanded seller flow documentation with explicit fee-path deep dive and known gaps:
  - `llm-wiki/seller-order-creation-flow.md`.
- Linked new planning note from:
  - `llm-wiki/index.md`
  - `llm-wiki/main-warehouse-strategy.md`
  - `llm-wiki/main-warehouse-cutover-plan.md`.

## [2026-04-12] build | Create implementation blueprint for city remodel and Wave B routing

- Added build-ready blueprint document:
  - `llm-wiki/wave-b-city-routing-blueprint.md`
- Blueprint defines:
  - canonical city domain (`City`),
  - provider mapping table (`DeliveryCompanyCity`),
  - fee-model evolution (`DeliveryFee.cityId`),
  - order snapshot additions (`destinationCityId`, `destinationCityName`),
  - phased migration and runtime switch strategy,
  - service layer plan (`city-domain`, `fulfillment-routing`),
  - file-level implementation targets,
  - performance indexes and test plan.
- Captured and enforced product decisions in blueprint:
  - exact fee shown only after route selection,
  - manual warehouse-city visibility retained.
- Linked blueprint from:
  - `llm-wiki/index.md`
  - `llm-wiki/city-domain-and-routing-principles.md`
  - `llm-wiki/main-warehouse-strategy.md`
  - `llm-wiki/main-warehouse-cutover-plan.md`.

## [2026-04-12] build | Implement Wave B phase-1 canonical city foundation

- Added schema foundation for canonical city routing:
  - `City` model,
  - `DeliveryCompanyCity` mapping model,
  - `DeliveryFee.cityId`,
  - `Order.destinationCityId`,
  - `Order.destinationCityName`.
- Added migration and backfill SQL:
  - `prisma/migrations/20260412213000_add_canonical_city_domain/migration.sql`.
- Added shared normalization helper:
  - `src/lib/city-domain/index.ts`.
- Updated order write/edit flows to persist destination city snapshot:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions.ts`.
- Updated delivery city ingestion paths to maintain canonical city linkage:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts` (G-LOG sync)
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/utils.ts`
  - `scripts/import-ozone-cities.js` (Ozone city bootstrap/import with canonical mappings).
- Added canonical city query for upcoming UI switch:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts#getCanonicalCitiesForOrder`.
- Executed DB/test commands:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm exec prisma migrate deploy` (initial fail on SQL dedup, fixed)
  - `pnpm exec prisma migrate resolve --rolled-back 20260412213000_add_canonical_city_domain` ✅
  - `pnpm exec prisma migrate deploy` ✅
  - `set -a && source .env && set +a && node scripts/import-ozone-cities.js` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅
  - `pnpm lint` ✅ (baseline warnings only).

## [2026-04-12] build | Stabilize Wave B phase-2 routing contract and quality gates

- Continued Wave B from in-progress state and stabilized compile/runtime contracts for routing-enabled order creation:
  - enforced typed resolved order items in `createOrder` to guarantee non-null `warehouseStockId` before stock validation/persistence,
  - aligned city selector callback consumer in processing table to the new canonical payload shape,
  - fixed routing tie-break behavior to prefer `preferredWarehouseId` when fee/local rank is identical,
  - removed unused selector imports/state and simplified customer city-selection route preview propagation,
  - wired route preview to live cart item payload updates for admin/seller/create and edit forms.
- Updated implementation tracking docs:
  - `llm-wiki/wave-b-city-routing-blueprint.md` (phase-2 completed slice + next pending items)
  - `llm-wiki/main-warehouse-runbook.md` (phase-2 stabilization execution notes)
- Executed quality gates after stabilization:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (9 files, 24 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] ingest | Update Wave B direction to city-owned pricing and warehouse links

- Captured product direction change: pricing fee rules and warehouse-city link ownership move from delivery-company fee/link logic into canonical city-domain policy.
- Documented that delivery-company data remains integration mapping layer (external city references), not pricing authority.
- Updated wiki pages to reflect new authority model and migration posture:
  - `llm-wiki/city-domain-and-routing-principles.md`
  - `llm-wiki/wave-b-city-routing-blueprint.md`
  - `llm-wiki/seller-order-creation-flow.md`
  - `llm-wiki/main-warehouse-strategy.md`.

## [2026-04-13] build | Add concrete schema/migration plan for city-owned routing policy

- Added implementation-ready schema plan:
  - `llm-wiki/city-owned-routing-schema-plan.md`
- Plan defines target ownership split:
  - city-domain tables own pricing and warehouse-city eligibility/visibility,
  - delivery-company tables remain integration mapping only.
- Documented proposed models, migration phases (S1-S5), service-layer changes, admin UX implications, and test additions.
- Added wiki graph links to the new plan from:
  - `llm-wiki/index.md`
  - `llm-wiki/architecture.md`
  - `llm-wiki/project-overview.md`
  - `llm-wiki/city-domain-and-routing-principles.md`
  - `llm-wiki/wave-b-city-routing-blueprint.md`
  - `llm-wiki/main-warehouse-cutover-plan.md`.

## [2026-04-13] build | Implement Wave B phase-S1 city-owned policy schema and routing scaffolding

- Implemented additive S1 schema in `prisma/schema.prisma`:
  - `CityWarehousePolicy`
  - `CityPricingPolicy`
  - `CityWarehousePricingOverride`
  - enums `CityPricingModel`, `OrderPricingSource`
  - `Order` provenance fields: `pricingPolicyId`, `pricingSource`, `routingDecision`.
- Added migration:
  - `prisma/migrations/20260413231500_add_city_owned_routing_policy/migration.sql`.
- Added routing-policy service scaffolding:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts`
  - `src/lib/city-routing-policy/get-city-warehouse-policy.ts`
  - `src/lib/city-routing-policy/index.ts`.
- Updated route engine to consume city-owned policy precedence and carry pricing provenance in route result:
  - `src/lib/fulfillment-routing/route-order.ts`.
- Expanded unit coverage for city-owned pricing precedence and override behavior:
  - `tests/unit/fulfillment-routing.test.ts`.
- Executed validation gates:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (9 files, 26 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Enforce long-term server-authoritative routing (ignore legacy client authority)

- Applied long-term posture for pre-production context (no legacy client-authority preservation):
  - `createOrder` now always resolves route server-side from canonical city + requested items.
  - client-provided warehouse/fee/stock authority paths are no longer used for final commit.
- Fee authority remains city-owned policy (`CityPricingPolicy` / `CityWarehousePricingOverride`), while `deliveryFeeId` is retained as provider-reference anchor for existing delivery handoff compatibility.
- Persisted order pricing provenance and route snapshot in create-order flow:
  - `pricingPolicyId`, `pricingSource`, `routingDecision`.
- Updated route/customer typing propagation for provenance fields through order-create UI payloads.
- Updated routing tests to reflect city-owned visibility policy semantics.
- Executed quality gates:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (9 files, 26 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Cut over processing/edit and delivery handoff to canonical city authority

- Removed delivery-fee city-name calculator dependency from processing inline city update:
  - `updateOrderDeliveryCity` now accepts `destinationCityId` and resolves route server-side from canonical city + order items.
- Updated processing UI city change payload to canonical city ID contract:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table-columns.tsx`.
- Updated single-page order edit save flow to use route preview (canonical city + full cart) instead of local delivery-fee calculator.
- Updated edit-order server action to resolve delivery routing from canonical city and persist policy provenance (`pricingPolicyId`, `pricingSource`, `routingDecision`).
- Updated delivery handoff city resolution to use `DeliveryCompanyCity` mapping (`companyId + destinationCityId`) and canonical city snapshot; no direct delivery-fee city mapping dependency in handoff path.
- Added/updated tests for changed behavior:
  - `tests/unit/delivery-city-ref-resolution.test.ts` (new)
  - `tests/unit/update-order-delivery-city-validation.test.ts` (new)
  - `tests/unit/fulfillment-routing.test.ts` (extended)
  - `tests/unit/order-create-routing-resolution.test.ts` (extended)
- Executed quality gates:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (11 files, 32 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Remove legacy multi-step edit modules and add routing-field tests

- Removed unused legacy edit components still coupled to delivery-fee selection:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/edit-customer-info-step.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/edit-order-summary-step.tsx`
  - updated edit components export index and removed stale edit query/types references.
- Added tests for canonical routing contracts and validation:
  - `tests/unit/edit-order-schema-routing-fields.test.ts` (new)
  - `tests/unit/update-order-delivery-city-validation.test.ts` (extended)
- Re-ran gates after cleanup:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (12 files, 35 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Finish city snapshot UI/read cleanup for remaining order surfaces

- Removed remaining admin edit read dependency on `order.deliveryFee` relation for city display and initial customer form state:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/single-page-order-edit.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/types.ts`
- Updated order city table rendering to canonical snapshot (`destinationCityName`) in shipped and warehouse in-delivery dashboards:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/shipped-orders/_components/shipped-orders-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/orders/in_delivery/_components/warehouse-in-delivery-orders-table-columns.tsx`
- Updated unified order details to render destination city snapshot instead of `deliveryFee.city`:
  - `src/components/orders/unified-order-details.tsx`
- Added regression tests for city pricing source precedence and legacy provider-reference resolver behavior:
  - `tests/unit/city-pricing-source.test.ts`
- Re-ran gates after cleanup:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (13 files, 38 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Remove delivery portal/admin internal-delivery dependence on delivery-fee city ownership

- Updated delivery portal request flow to use canonical route snapshot and destination city snapshot:
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
  - local eligibility now checks `routingDecision.deliveryType === "LOCAL"` and order warehouse ownership instead of fee-link joins
  - internal delivery creation now writes `recipientCity` from `order.destinationCityName`
- Updated admin internal-delivery creation validation similarly:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`
  - replaced fee-link locality check with route snapshot locality check
  - internal delivery creation now writes `recipientCity` from `order.destinationCityName`
- Removed unneeded `deliveryFee` relation includes in delivery portal request/query paths impacted by this cutover.
- Re-ran gates after changes:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (13 files, 38 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-13] build | Move warehouse city visibility to canonical city policy and add S2 backfill

- Refactored warehouse city-visibility management from legacy `DeliveryFeeWarehouse` ownership to canonical city policy ownership:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - `getWarehouseCityVisibility` now reads active company city mappings (`DeliveryCompanyCity`) + `CityWarehousePolicy`
    - `toggleWarehouseCityVisibility` and `bulkSetWarehouseCityVisibility` now write `CityWarehousePolicy` keyed by `{ cityId, warehouseId }`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
    - UI payload key switched from `deliveryFeeId` to canonical `cityId`
    - removed legacy fee amount/type display coupling
- Tightened order city search to canonical policy gating:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts#searchDeliveryCities`
  - now requires active company-city mapping and city policy visibility/eligibility (default allow when no policy row exists)
- Added S2 migration SQL backfill from legacy fee/link rows:
  - `prisma/migrations/20260413235900_backfill_city_owned_routing_policy/migration.sql`
  - backfills both `CityWarehousePolicy` and `CityPricingPolicy` with deterministic precedence rules
- Removed dead legacy delivery-fee helper modules not used by active flows:
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/delivery-utils.ts`
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/delivery-utils.ts`
  - removed `src/lib/delivery-fee-calculator.ts`
  - removed unreferenced legacy delivery-fee query exports in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
- Updated related wiki pages for current architecture reality:
  - `llm-wiki/wave-b-city-routing-blueprint.md`
  - `llm-wiki/city-owned-routing-schema-plan.md`
  - `llm-wiki/seller-order-creation-flow.md`
  - `llm-wiki/warehouse-fulfillment-system.md`
  - `llm-wiki/fulfillment-routing-evolution-notes.md`
  - `llm-wiki/main-warehouse-strategy.md`
- Executed quality gates after refactor and cleanup:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (13 files, 38 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-14] build | Add integration test for warehouse-agnostic create-order with city-owned policy

- Added end-to-end integration test that validates the full create-order routing flow against city-owned policy tables:
  - `tests/integration/order-create-city-policy-routing.test.ts`
  - tests `searchDeliveryCities` canonical city filtering (company mapping + city warehouse policy visibility)
  - tests `previewOrderRoute` city-policy-based warehouse selection (blocks ineligible warehouse, picks correct one)
  - tests `createOrder` server-side routing override of client-provided warehouse/fee hints
  - verifies order is persisted with correct city policy provenance (`pricingPolicyId`, `pricingSource`, `destinationCityId`)
  - verifies stock reservation lands on the routed warehouse (not the client-hinted one)
- Verified `DeliveryFeeWarehouse.isVisible` is no longer consumed by any routing or visibility logic:
  - city visibility/eligibility authority is fully in `CityWarehousePolicy`
  - remaining `DeliveryFeeWarehouse` usage is limited to delivery-fee admin UI local-fee linking and display — acceptable as delivery-company integration concern
- Executed quality gates:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-14] fix | Restore sidebar dictionary keys and complete Main Warehouse label cleanup

- Fixed runtime dictionary key regressions triggered by navigation labels:
  - added missing `navigation.mainWarehouse` key in all locale common dictionaries:
    - `src/data/dictionaries/en/common.json`
    - `src/data/dictionaries/fr/common.json`
    - `src/data/dictionaries/ar/common.json`
  - added missing `navigation.cities` key in all locale common dictionaries:
    - `src/data/dictionaries/en/common.json`
    - `src/data/dictionaries/fr/common.json`
    - `src/data/dictionaries/ar/common.json`
- Continued user-facing "main stock" -> "main warehouse" wording pass in remaining UI/error/metadata strings:
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/incoming/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock-requests/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_components/transfer-barcode-scanner.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/actions.ts`
  - `src/configs/navigation-permissions.ts`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] build | Add pricing and local-link visibility to admin Cities table

- Extended admin Cities list query to include live routing policy context per city:
  - active `CityPricingPolicy` (effective now)
  - active `CityWarehousePricingOverride` rows with warehouse names
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/queries.ts`
- Expanded Cities table model/types to carry policy + override data:
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/types.ts`
- Added two new columns to the Cities page for expected operational visibility:
  - `Active Pricing` (base + local fee from active city policy)
  - `Local Links` (warehouses with active local-fee override links)
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table-columns.tsx`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] build | Add bulk city pricing updates (selected cities or all cities)

- Added bulk pricing validation schema for city-policy updates:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/validations.ts`
- Implemented server action to update pricing at scale:
  - `bulkUpdateCityPricing` supports:
    - selected-city updates (multi-select action)
    - full-city update (`applyToAll`)
  - behavior:
    - deactivates current active `CityPricingPolicy` rows for target cities,
    - creates new active `CityPricingPolicy` rows with provided pricing,
    - updates active `CityWarehousePricingOverride` rows to keep local-link pricing aligned,
    - updates legacy `DeliveryFee` amounts for compatibility views.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- Added bulk pricing dialog UI and wired it to the cities table action bar:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/bulk-pricing-update-dialog.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table-action-bar.tsx`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] fix | Expand city forms and remove delivery-company legacy fee UX coupling

- Expanded Cities create/update forms to include routing-pricing/link fields (not only name/active):
  - added fields: `baseFee`, `localFee`, `returnFee`, `currency`, `linkedWarehouseIds`
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/validations.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/create-city-sheet.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/update-city-sheet.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/page.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/types.ts`
- Updated city create/update server actions so pricing and local links are persisted from the city forms:
  - create flow now creates active `CityPricingPolicy` + optional `CityWarehousePricingOverride` links
  - update flow now rotates active pricing policy, upserts selected overrides, and deactivates unselected links
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- Fixed delivery-company detail mismatch and removed legacy fee-row messaging from that surface:
  - removed "Legacy Fee Rows" stat card and fee fallback counts from company header/list/card/dialog components
  - removed fee-coverage badge from mapping table (coverage now policy + overrides only)
  - file updates:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-header.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delivery-company-card.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delivery-companies-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delete-delivery-company-dialog.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/types.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/queries.ts`
- Pruned dead/unused delivery-company detail fee-query exports from `[id]/_lib/queries.ts` and hardened sort parsing for mapping table server query.
- Updated delivery-company city sync to stop creating/updating legacy delivery-fee rows; sync now ensures canonical city + company mapping, and seeds policy only when missing.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no new blocking errors)

## [2026-04-14] fix | Resolve empty city/mapping tables and add missing city return-fee column

- Fixed admin Cities table empty-state regression when status filter/sort query params are strings:
  - `parseFilterValues` now supports both `string` and `string[]`
  - server sort sanitization now ignores non-db/computed column ids (`search`, `references`, `activePricing`, `localLinks`, `returnFee`, etc.)
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/queries.ts`
- Added missing fee visibility in Cities table:
  - added `Return Fee` column from active city pricing policy
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table-columns.tsx`
  - updated loading skeleton column shape in `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/page.tsx`
- Fixed delivery-company city-mapping table empty-state mismatch (stats > rows) caused by invalid sort ids reaching DB orderBy:
  - hardened sort sanitization in `getCompanyCityMappings` to allow only persisted fields and skip computed/action columns
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
  - added search-param keyed suspense remount in company detail page to prevent stale table render edge cases:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`
- Imported Ozone city data into current DB snapshot and verified mapping counts:
  - command: `set -a && source .env && set +a && node scripts/import-ozone-cities.js`
  - import result: 674 fetched, 0 newly inserted (already present)
  - verified DB state:
    - canonical `City`: `920` (all active)
    - Ozone (`OZN`) mappings: `699`
    - total `DeliveryCompanyCity`: `1058`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] fix | Unblock city-domain tables by applying pending migrations and document DataTable contract

- Root cause of empty cities/company mapping tables confirmed as schema mismatch in target DB:
  - `City` and `DeliveryCompanyCity` existed,
  - but `CityWarehousePolicy`, `CityPricingPolicy`, `CityWarehousePricingOverride` were missing.
- Resolved migration blockers and applied pending city-owned policy migrations:
  - patched `20260413125500_remove_legacy_order_pricing_source/migration.sql` to be idempotent/guarded,
  - restored missing migration file for `20260413193000_backfill_city_owned_routing_policy` as explicit no-op,
  - patched `20260413231500_add_city_owned_routing_policy/migration.sql` to guard enum creation,
  - used `prisma migrate resolve` to mark failed migration attempts rolled back, then deployed successfully.
- Post-migration DB verification (via `scripts/utils/create-prisma-client.js`):
  - `City`: 920
  - `DeliveryCompanyCity`: 1058
  - `CityWarehousePolicy`: 3156
  - `CityPricingPolicy`: 906
  - `CityWarehousePricingOverride`: 0
  - `DeliveryFee`: 1046
- Verified app query parity after migrations:
  - cities query returns rows with pricing policy data,
  - OZN company mappings query returns rows (`total=699`, `rows=10` for first page test).
- Added DataTable usage documentation page based on products list reference:
  - `llm-wiki/admin-data-table-pattern.md`
  - linked from `llm-wiki/index.md`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] build | Inline city remap combobox in company mapping table + clarify Usage meaning

- Added inline canonical-city remapping UX directly in delivery-company city mapping datatable:
  - city cell now renders a combobox popover,
  - combobox supports search + on-scroll incremental pagination for large city lists,
  - selecting a city updates mapping immediately via server action and refreshes table.
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/inline-city-mapping-combobox.tsx` (new)
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`
- Extended `updateCompanyCityMapping` action to support canonical city reassignment with integrity checks:
  - validates target city exists,
  - prevents duplicate `(companyId, cityId)` mappings.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts`
- Clarified datatable "References" semantics by exposing per-row usage breakdown and renaming header to `Usage`:
  - `total = pricing policies + warehouse overrides + orders`.
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
- Kept edit sheet for external fields; city reassignment guidance now points to inline table combobox.
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)

## [2026-04-14] perf | Remove heavy usage/routing columns from company city mapping table

- Removed `Usage`/references aggregation from delivery-company city mapping list to avoid order-count pressure on large datasets.
- Removed `Routing Coverage` column from delivery-company city mapping list to reduce per-row relation lookups and keep table response lean.
- Optimized mapping query payload:
  - dropped city `_count.orders` and related per-row aggregation,
  - switched to core mapping fields only for list rows.
- Inline city remap combobox keeps on-scroll pagination + search, now backed by paginated server search action (`searchCitiesForCompanyMapping`) instead of preloading all canonical cities.
- Files:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/inline-city-mapping-combobox.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table.tsx`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)

## [2026-04-14] fix | Resolve inline city combobox runtime crash + stale chunk mismatch

- Fixed runtime crash in delivery-company city mapping table (`Cannot read properties of undefined (reading 'slice')`):
  - root cause: stale client chunk referenced pre-refactor combobox state (`visibleCities`) while source moved to server-paginated `cities` list.
  - action: cleaned `.next` and rebuilt app to regenerate client chunks.
- Final inline combobox implementation now:
  - uses server-paginated search (`searchCitiesForCompanyMapping`) with on-scroll loading,
  - avoids loading full canonical city list on page load,
  - keeps row-level inline remap UX.
- Confirmed table optimization remains:
  - `Usage` and `Routing Coverage` columns removed from company city mapping list.
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm build` ✅

## [2026-04-14] build | Seller new-order page aligned to warehouse-agnostic auto-routing UX

- Removed manual warehouse selection UI from seller new-order flow and kept server-authoritative routing path.
  - seller now starts with customer + city; routed warehouse is displayed after route preview.
  - products unlock only when `routedWarehouseId` is available from preview.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Removed seller page dependency on preloading visible warehouses and no-warehouses empty-state gate for this UI.
  - added explicit auto-routing info card on page.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/page.tsx`
- Updated seller order creation dictionary copy (en/fr/ar) to remove warehouse-step wording and reflect auto-resolved routed warehouse behavior.
  - files:
    - `src/data/dictionaries/en/dashboards/seller.json`
    - `src/data/dictionaries/fr/dashboards/seller.json`
    - `src/data/dictionaries/ar/dashboards/seller.json`
- Added focused wiki page for this route-level UX contract:
  - `llm-wiki/seller-order-new-page-auto-routing-ui.md`
  - linked from `llm-wiki/index.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)

## [2026-04-14] chore | Finish Wave B cleanup pass (i18n labels + dead fee-table components)

- Completed remaining user-facing terminology alignment for dictionary keys still rendering "main stock":
  - `src/data/dictionaries/en/common.json`
  - `src/data/dictionaries/en/dashboards/admin.json`
  - `src/data/dictionaries/fr/common.json`
  - `src/data/dictionaries/fr/dashboards/admin.json`
  - `src/data/dictionaries/ar/common.json`
  - `src/data/dictionaries/ar/dashboards/admin.json`
- Removed now-unused delivery-company fee-table UI components after city-mapping table cutover:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-delivery-fees-table.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-delivery-fees-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-delivery-fees-table-action-bar.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/bulk-pricing-update-dialog.tsx`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] build | Decommission DeliveryFeeWarehouse and add browser e2e scaffold

- Fully removed app runtime dependency on `DeliveryFeeWarehouse` / `isLocalFeeLink`:
  - refactored delivery-fee admin and company fee views to use city-owned `CityWarehousePricingOverride` as warehouse-link source
  - migrated response shape from `warehouses` relation to derived `linkedWarehouses` projections in:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
    - related table/form components under delivery-fee and company-fee UIs
- Updated warehouse POS fee lookups to use company/city-policy sources, removing legacy `deliveryFee.warehouses` reads:
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/queries.ts`
- Removed dead legacy utility:
  - deleted `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/utils.ts`
- Removed `DeliveryFeeWarehouse` from Prisma schema and added DB cleanup migration:
  - `prisma/schema.prisma`
  - `prisma/migrations/20260414002000_drop_delivery_fee_warehouse/migration.sql`
- Updated legacy maintenance scripts/seeding to city-owned override model:
  - `prisma/seed.js`
  - `scripts/remove-zouagha-city-links.js`
- Added browser-level e2e scaffold for seller order flow and stable selectors:
  - `playwright.config.ts`
  - `tests/e2e/seller-order-create-flow.spec.ts`
  - `package.json` script `test:e2e`
  - added `data-testid` hooks in sign-in, city selector, product grid/dialog, seller order create button
- Executed quality gates:
  - `pnpm exec prisma validate` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)
  - `pnpm test:e2e` ❌ blocked by missing Playwright browser binaries (`pnpm exec playwright install` required).

## [2026-04-14] build | Add cities admin CRUD, company city mapping UI, and routing UX cleanup

- Added planning and linked it from wiki index:
  - `llm-wiki/cities-admin-and-routing-ui-cleanup-plan.md`
  - `llm-wiki/index.md`
- Implemented new admin Cities management module (CRUD + table/search/actions):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/types.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/validations.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/*`
- Refactored delivery-company detail page from fee-centric table to city-mapping-centric table:
  - page wiring updated in `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`
  - new mapping UI and actions:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-action-bar.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/update-company-city-mapping-sheet.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts`
- Updated delivery-company aggregate counters to use canonical city mappings (`DeliveryCompany.cities`) for city counts while preserving legacy fee fallback where needed:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/types.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/*`
  - downstream selectors/forms now consume `_count.cities`:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/create-warehouse-form.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-form.tsx`
    - `src/components/delivery-company-selector.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/operational-settings/page.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/operational-settings/_components/delivery-company-settings.tsx`
- Removed manual warehouse selection from admin create-order UI, preserving server-authoritative routing:
  - removed warehouse selector step and fallback logic in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation.tsx`
  - updated page usage in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/page.tsx`
  - broadened city search action to support warehouse-agnostic flow while retaining policy constraints in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - city selector no longer blocks when `warehouseId` is absent in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`
- Applied requested terminology rename from "Main Stock" to "Main Warehouse" in navigation and key UI labels:
  - `src/data/navigations.ts`
  - `src/components/dashboards/stock-requests/_components/stock-requests-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/incoming/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_components/stock-requests-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/stock-history-dialog.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock-requests/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_components/product-stock-overview.tsx`
- Executed quality gates:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors).

## [2026-04-14] build | Finish seller warehouse-agnostic order flow and inventory aggregate scope

- Seller new order flow (`/dashboards/seller/orders/new`) now follows customer -> products -> city/routing -> confirmation:
  - replaced warehouse-bound product selection with aggregated routable product list (seller-visible warehouses + system main warehouse)
  - moved city selection into a dedicated finalization step after cart composition
  - delivery fee remains hidden until route preview succeeds with current cart items
  - added pre-create confirmation dialog with route, fee, totals, item summary, and metrics preview
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Added seller-routable aggregated product query for create-order UX:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts` (`getSellerRoutableProductsForOrder`)
- Extended shared customer form with optional city/delivery section toggles to support seller step orchestration:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`
- Seller inventory list/detail now include system main warehouse in aggregate seller-visible scope:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/actions.ts`
- Removed seller detail per-warehouse selection affordances to keep warehouse concept hidden in seller inventory detail:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_components/product-header.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_components/product-variants.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/types.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_components/product-stock.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/page.tsx`
- Updated wiki docs for new seller flow contract:
  - `llm-wiki/seller-order-new-page-auto-routing-ui.md`
  - `llm-wiki/seller-order-creation-flow.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] build | Include system warehouses in admin warehouse list for delivery-company management

- Updated admin warehouses listing query to include system warehouses (previously filtered out with `isSystem: false`):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries.ts`
- Updated status counts query on warehouses page to include system warehouses so table totals/filters stay aligned:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries.ts`
- Added explicit `Type` column on warehouses table to distinguish system vs regular rows:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-columns.tsx`
- Preserved safety constraints while exposing system warehouses in the table:
  - row-level delete action disabled for system warehouses,
  - bulk delete action only sends non-system selected rows.
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-action-bar.tsx`
- Existing server guard remains unchanged: system warehouses still cannot be deleted/deactivated and cannot use city-visibility management, but now can be listed and opened for delivery-company edits.
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] fix | Allow delivery-company edits on system warehouses while keeping guardrails

- Updated admin warehouse update action to allow system-warehouse edits only for `deliveryCompanyId`, while blocking managers/name/address/city/active/seller-visibility mutations:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Removed system-warehouse block from dedicated delivery-company action so operational settings and admin contexts can assign/change the company for system warehouses:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Centralized delivery-company validation (`exists + active`) in shared action helper and reused it across both update paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Updated admin edit sheet UI for system warehouses to prevent manager-schema validation friction and reflect restricted editable fields:
  - skip `managerIds` defaults for system rows,
  - hide managers field,
  - disable non-editable inputs (name/address/city, active, seller visibility),
  - hide city-visibility section for system rows.
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-sheet.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-form.tsx`
- Updated strategy note to reflect current guardrail contract (system warehouse is non-deletable/non-deactivatable with delivery-company-only updates):
  - `llm-wiki/main-warehouse-strategy.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] fix | Respect main-warehouse seller visibility toggle and restore seller product dialog pattern

- Updated system-warehouse guardrail contract so admin can toggle seller-visibility stock inclusion (`isVisibleToSeller`) in addition to delivery-company assignment:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
  - still blocks managers/name/address/city/active updates for system warehouses.
- Added seller-stock/routing cache invalidation when warehouse visibility changes:
  - revalidates `seller-inventory`, `warehouse-stock`, and `warehouse-{id}` tags in warehouse update action.
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Clarified system-row checkbox copy in admin update sheet so it reflects behavior (“Include stock in seller aggregate availability”):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-sheet.tsx`
- Switched seller-facing stock and routing inclusion from `(isVisibleToSeller OR isSystem)` to strict `isVisibleToSeller` so main warehouse stock appears only when explicitly enabled:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts` (`getSellerRoutableProductsForOrder`)
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/actions.ts`
  - `src/lib/fulfillment-routing/route-order.ts` (seller-scoped candidate warehouses)
- Restored seller order product-selection UX closer to prior pattern:
  - grid cards now use “View Details” action,
  - per-product variant/metrics shown inside a dedicated dialog before adding items,
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Updated strategy note to reflect current system-main edit policy:
  - `llm-wiki/main-warehouse-strategy.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] fix | Simplify seller create-order header and restore matrix-style variant dialog

- Removed all temporary explanatory/routing banners from seller create-order top area as requested:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Kept product selection as product cards only, preserving 2-column mobile grid behavior.
- Restored variant-detail interaction to a matrix-style dialog (color/size table with per-cell stock and add/max actions), closer to prior UX:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
  - reused shared variant matrix utilities (`buildVariantMatrix`, `resolveVariantColorHex`) to align with inventory-style fetch/render logic.
- Confirmed seller auto-routing main-warehouse inclusion behavior now depends on `isVisibleToSeller` (not implicit `isSystem`):
  - routing candidate filter: `src/lib/fulfillment-routing/route-order.ts`
  - seller order aggregated product fetch: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] fix | Seller order flow uses create-time routing and real-time stock checks

- Seller create-order now validates variant stock against live DB on every variant add and before create (to protect integrity under concurrent sellers):
  - uses `getProductVariantStock` server query for realtime aggregate availability checks.
  - shows cart-level stock errors when items become unavailable/insufficient.
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/queries.ts` (reused query)
- Product list limited to 4 cards per page; discovery beyond that is via search/filter and pagination as requested:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Variant matrix size order now respects DB sort order by passing size sort metadata from seller-routable product query to UI and using ordered-size resolution:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Auto-routing behavior changed to create-time resolution:
  - selecting city no longer triggers immediate route/fee resolution,
  - cart edits invalidate prior route context,
  - clicking create first runs stock validation + route preview,
  - confirmation dialog then shows delivery fee/profit/grand total based on fresh route,
  - confirm action then creates actual order.
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Seller-scoped routing/main-warehouse inclusion remains governed by `isVisibleToSeller` (not implicit `isSystem`) in route resolution and seller product aggregation.
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 39 tests)
  - `pnpm lint` ✅ (warnings-only baseline, no blocking errors)

## [2026-04-14] fix | Finalize seller route-pricing behavior and variant add loading stability

- Confirmed city-policy local fee handling boundary:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts` returns base/inter-city for `CITY_POLICY`.
  - `src/lib/fulfillment-routing/route-order.ts` conditionally applies city local fee only when the routed warehouse is city-linked and an active local fee exists.
- Hardened seller variant matrix add flow so per-cell loading state always clears on failure via `try/catch/finally` and shows destructive toast on fetch failure:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Removed remaining seller create page helper text under city selector to keep UI minimal as requested:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Aligned test doubles/expectations with finalized pricing boundary and route-layer local-fee decision:
  - `tests/unit/city-pricing-source.test.ts`
  - `tests/unit/fulfillment-routing.test.ts`
- Validation:
  - `pnpm vitest tests/unit/city-pricing-source.test.ts tests/unit/fulfillment-routing.test.ts tests/unit/order-create-routing-resolution.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅ (4 files, 16 tests)

## [2026-04-14] test | Add aggressive multi-item routing coverage (unit + integration)

- Expanded fulfillment route unit coverage for heavier cart behavior:
  - added multi-product/multi-variant route test asserting a warehouse must fulfill _all_ requested items,
  - added duplicate-line aggregation test asserting repeated `variantAssignmentId` quantities are summed before stock checks.
  - file: `tests/unit/fulfillment-routing.test.ts`
- Expanded create-order integration coverage with larger mixed-product payloads:
  - added large `NOT_CONFIRMED` order (6 variants across different products) asserting server-routed warehouse authority, order-item stock binding, and reservation updates,
  - added large `CONFIRMED` order asserting direct quantity decrements and SALE stock movements per item,
  - added large failure case where one variant is insufficient, asserting transactional rejection and no partial writes.
  - file: `tests/integration/order-create-city-policy-routing.test.ts`
- Validation:
  - `pnpm vitest tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm test` ✅ (14 files, 48 tests)

## [2026-04-14] ingest | Document city-priority routing algorithm plan and eligibility semantics

- Added deep planning note for upcoming routing algorithm update where ranking becomes:
  - local-fee first,
  - city warehouse priority second,
  - global warehouse priority third,
  - fee/id tie-breakers last.
  - file: `llm-wiki/city-warehouse-priority-routing-plan.md`
- Captured current-state behavior and gap analysis against existing implementation in:
  - `src/lib/fulfillment-routing/route-order.ts`
  - `src/lib/city-routing-policy/get-city-warehouse-policy.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- Added explicit eligibility notes (`isEligible` vs `isVisible`) and operational use-cases for incident control and rollout safety.
- Linked new routing plan page from wiki index:
  - `llm-wiki/index.md`

## [2026-04-14] build | Implement city-priority routing ranking and expose eligibility controls

- Implemented routing algorithm update in `src/lib/fulfillment-routing/route-order.ts`:
  - precedence now: local first, then city policy priority, then global warehouse routing priority, then fee, then preferred warehouse tie-break, then warehouse id.
  - fallback behavior when no city policy rows exist: all warehouses remain candidates (lowest-priority path).
  - hard eligibility behavior when policy rows exist: only `isVisible && isEligible` rows can route.
- Added policy-map helper in `src/lib/city-routing-policy/get-city-warehouse-policy.ts` to expose per-warehouse city policy snapshot (visibility, eligibility, priority) for ranking.
- Added global warehouse fallback priority field:
  - schema: `Warehouse.routingPriority` in `prisma/schema.prisma`
  - migration: `prisma/migrations/20260414193000_add_warehouse_routing_priority/migration.sql`
  - regenerated Prisma client via `pnpm exec prisma generate`.
- Exposed warehouse routing priority in admin warehouses create/update and table surfaces:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/validations.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/create-warehouse-sheet.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/create-warehouse-form.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-sheet.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-form.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries.ts`
- Made eligibility visible/configurable in warehouse city policy panel and added city-priority inline editing:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - new actions: `toggleWarehouseCityEligibility`, `updateWarehouseCityPriority`
- Expanded tests for the new ranking decisions:
  - `tests/unit/fulfillment-routing.test.ts`
    - local precedence over non-local
    - city priority beats fee
    - global priority only on city-priority tie
    - no-policy fallback allow-all
    - none-eligible => no route
  - `tests/integration/order-create-city-policy-routing.test.ts`
    - city-priority-over-fee behavior
    - global-priority tie behavior
    - no-policy fallback behavior
- Validation:
  - `pnpm vitest tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅
  - `pnpm test` ✅ (14 files, 56 tests)

## [2026-04-14] build | Add city-centric routing priority dialog (bulk per-city policy editor)

- Added a city-level routing policy management surface in cities table row actions:
  - new action: "Routing priorities"
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table-columns.tsx`
- Added city routing dialog to edit per-warehouse:
  - visibility
  - eligibility
  - priority
  - includes auto-sequence helper for quick deterministic ordering
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/city-routing-priority-dialog.tsx`
- Wired dialog into cities table state and row-action flow:
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table.tsx`
  - extended row-action variant contract with `routing`
  - file: `src/types/data-table.ts`
- Added city routing policy server actions:
  - `getCityWarehouseRoutingPolicies(cityId)`
  - `saveCityWarehouseRoutingPolicies({ cityId, policies })`
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm vitest tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅

## [2026-04-14] test+docs | Add admin city-policy action integration tests and docs page

- Added integration tests for city routing policy admin actions:
  - `getCityWarehouseRoutingPolicies(cityId)`
  - `saveCityWarehouseRoutingPolicies({ cityId, policies })`
  - coverage includes:
    - mapped-warehouse read merge,
    - priority sanitization to non-negative integer,
    - dropping non-mapped warehouses,
    - explicit error path when no valid mapped warehouses remain.
  - file: `tests/integration/city-routing-policy-admin.test.ts`
- Added user-facing docs page for this admin capability and precedence rules:
  - `docs/city-routing-priority-admin.md`
- Linked docs page in docs guide:
  - `docs/docs-guide.md`
- Validation:
  - `pnpm vitest tests/integration/city-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-04-14] fix+docs | Recover warehouses pages under partial DB rollout and document permissions-first RBAC

- Fixed admin warehouses table resilience when Prisma client expects `Warehouse.routingPriority` but some runtime DBs are missing the column during rollout:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/queries.ts`
  - behavior:
    - primary query selects `routingPriority`,
    - on Prisma `P2022` missing-column error, fallback query excludes the column and injects `routingPriority: 0` in response.
- Hardened stock warehouses query to use explicit `select` (avoid unnecessary column coupling):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_lib/queries.ts`
- Clarified non-RBAC naming in stock value context:
  - added `StockValueView` alias and notes in `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/_lib/price-utils.ts`
- Added explicit docs note that authorization is permission-based (not role-name based):
  - `docs/rbac-permissions-first.md`
  - linked in `docs/docs-guide.md`
- DB status check and rollout action:
  - confirmed pending migration and applied safely with `pnpm prisma migrate deploy`.

## [2026-04-14] build | Move routing policy UX to warehouse-first flow

- Removed city-table routing editor path and made warehouse page the primary configuration entry:
  - removed Cities row action for routing priorities
  - removed city routing dialog component
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/cities-table.tsx`
    - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/city-routing-priority-dialog.tsx`
- Refactored warehouse city policy panel to support batch save with explicit mapping semantics:
  - added `Mapped` toggle per city row,
  - save-all workflow (`Save routing`) with reset and auto-sequence,
  - mapped=false now persists as non-routable (`isVisible=false`, `isEligible=false`).
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
      - new action: `saveWarehouseCityRoutingPolicies({ warehouseId, policies })`
      - `getWarehouseCityVisibility` now returns explicit `mapped` state and defaults unmapped rows to false visibility/eligibility.
- Removed now-unused city-level routing actions from cities actions module:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- Replaced city-centric docs with warehouse-first docs:
  - removed `docs/city-routing-priority-admin.md`
  - added `docs/warehouse-routing-priority-admin.md`
  - updated `docs/docs-guide.md`
- Added integration coverage for warehouse-first policy action behavior:
  - `tests/integration/warehouse-routing-policy-admin.test.ts`
  - validates default unmapped row state and mixed mapped/unmapped save payload semantics.
- Validation:
  - `pnpm vitest tests/integration/warehouse-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-04-14] ux | Improve warehouse identity disambiguation and duplicate-name guidance

- Added overlap visibility in warehouse routing panel so operators can spot cities already eligible in other warehouses:
  - backend overlap counts in `getWarehouseCityVisibility`
  - UI badges (`overlap`, `+N overlap`) in warehouse city list
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
- Improved warehouse identity display in tables and selectors to reduce confusion when names are reused:
  - added warehouse `#id` hint in warehouses table primary name renderers
  - expanded city linked-warehouse selectors to include system/type and id hints
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/queries.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/create-city-sheet.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/update-city-sheet.tsx`
- Added non-blocking duplicate warehouse-name warnings in create/update forms:
  - new server action `findWarehouseNameConflicts({ name, excludeId? })`
  - warnings show conflicting city/system hints
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/create-warehouse-form.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-form.tsx`
- Docs refresh:
  - `docs/warehouse-routing-priority-admin.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm vitest tests/integration/warehouse-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅

## [2026-04-14] ux | Add explicit type badge rendering in linked-warehouse selectors

- Extended shared multi-select option model with optional `badge` field and rendered compact badge in option rows:
  - `src/components/ui/multi-select.tsx`
- Updated city create/update linked-warehouse options to use structured identity metadata:
  - label: warehouse name + city
  - description: `#id`
  - badge: `SYSTEM` / `REGULAR`
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/create-city-sheet.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_components/update-city-sheet.tsx`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] ux | Split warehouse visibility vs routing mapping into separate surfaces

- Reverted `City Visibility` component back to visibility-only behavior (single-purpose UX):
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
- Added a new dedicated sheet for routing mapping configuration:
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`
  - includes: `Mapped`, `Eligible`, `Priority`, `Visible`, overlap indicators, batch actions, save/reset.
- Wired the new sheet from warehouse update sheet via `Routing priorities` button:
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/update-warehouse-sheet.tsx`
- Docs updated to reflect split UX surfaces:
  - `docs/warehouse-routing-priority-admin.md`
- Validation:
  - `pnpm vitest tests/integration/warehouse-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-04-14] ux | Move routing mapping entry to warehouses action menu and widen sheet

- Removed routing-entry button from update warehouse sheet to avoid nested sheet-in-sheet interaction.
- Added `Routing priorities` action in warehouses row action menu to open routing mapping sheet directly.
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table.tsx`
    - `src/types/data-table.ts`
- Widened routing mapping sheet to avoid horizontal scrolling for mapping controls:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`
  - new width: `w-[min(1200px,98vw)] max-w-none`
- Updated docs location notes:
  - `docs/warehouse-routing-priority-admin.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm vitest tests/integration/warehouse-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅

## [2026-04-14] ux | Pin key columns in warehouse routing mapping sheet

- Updated routing mapping sheet table layout to keep primary controls visible on smaller widths:
  - pinned sticky columns: `City`, `Mapped`, `Priority`
  - widened sheet further to `w-[min(1320px,99vw)]`
  - table now uses structured header/rows with stable min widths
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`
- Docs note added:
  - `docs/warehouse-routing-priority-admin.md`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] fix | Ensure routing sheet can exceed default shadcn breakpoint cap

- Root cause: base sheet variant applies `sm:max-w-sm` on right-side sheets, which caps width regardless of custom `w-[...]` values.
- Fix applied in routing sheet by explicitly overriding max-width at breakpoint:
  - class now includes `sm:max-w-none` with `w-[min(1400px,92vw)]`.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-14] perf+ux | Paginate warehouse routing mapping and add row multi-select batch operations

- Added paginated server action for routing mapping rows:
  - `getWarehouseRoutingMappingPage({ warehouseId, page, pageSize, search? })`
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Routing sheet now loads cities in pages and appends via infinite scroll in the table container (avoids loading all cities at once):
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-routing-mapping-sheet.tsx`
  - page size set to 80 by default.
- Added row multi-select in routing sheet:
  - select-all checkbox for loaded rows,
  - per-row checkbox,
  - batch actions on selection:
    - map selected,
    - unmap selected,
    - auto-sequence selected.
- Adjusted large-screen width slightly down from previous widest setting to balance coverage and readability:
  - `w-[min(1280px,88vw)]` in routing sheet content.
- Docs update:
  - `docs/warehouse-routing-priority-admin.md`
- Validation:
  - `pnpm typecheck` ✅
  - `pnpm vitest tests/integration/warehouse-routing-policy-admin.test.ts tests/unit/fulfillment-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅

## [2026-04-14] docs | Expand routing mapping documentation with column semantics and engine behavior

- Rewrote `docs/warehouse-routing-priority-admin.md` with explicit explanation of:
  - each routing-sheet column (`City`, `Mapped`, `Priority`, `Eligible`, `Visible`, `Overlap`),
  - how columns combine into routable/non-routable states,
  - exact routing engine evaluation steps and rank tuple,
  - difference between global warehouse priority (`Warehouse.routingPriority`) and city-level policy priority (`CityWarehousePolicy.priority`),
  - policy-mode vs no-policy fallback behavior,
  - operational examples for common scenarios.
- Added FAQ subsection for common confusion points (`Eligible` vs `Visible`, overlap meaning, and which priority to edit).

## [2026-04-18] test+docs | Harden preview/create drift routing coverage for seller-shared order flow

- Expanded integration coverage in `tests/integration/order-create-city-policy-routing.test.ts` for drift and eligibility edge cases:
  - policy drift after preview: create-time route re-resolution to newly eligible warehouse,
  - policy drift to fully ineligible set: transactional create rejects with no writes,
  - stock drift after preview: reroute to fallback warehouse when possible,
  - stock drift with no fulfillable warehouse: transactional create rejects with no writes,
  - city-search gating semantics: warehouse policy ineligible exclusion and no-policy fallback inclusion.
- Updated seller flow wiki note to remove stale "known gap" and reflect current routing hardening coverage:
  - `llm-wiki/seller-order-creation-flow.md`.
- Validation:
  - `pnpm vitest run tests/integration/order-create-city-policy-routing.test.ts` ✅ (13 tests)

## [2026-04-18] ingest | Add split-order suggestion blueprint for multi-warehouse fulfillment fallback

- Added a focused planning page for split-order fallback when single-warehouse routing cannot fulfill a cart:
  - `llm-wiki/split-order-suggestion-plan.md`
- Plan covers:
  - product/UX trigger behavior (single-route fail -> split suggestion preview),
  - backend planner and shared action contract (`previewSplitOrderPlan`, `createSplitOrders`),
  - deterministic MVP algorithm, transactional safety rules, and phased rollout,
  - recommended optional `OrderSplitGroup` model for traceability,
  - unit/integration/e2e test matrix and open product decisions.
- Added wiki graph links:
  - `llm-wiki/index.md`
  - `llm-wiki/seller-order-creation-flow.md`

## [2026-04-18] build | Implement seller split-order fallback with server-authoritative split create

- Implemented split planning engine:
  - `src/lib/fulfillment-routing/plan-split-order.ts`
  - performance posture:
    - single batched warehouse stock query for candidate warehouses and requested variants,
    - batched policy/fee/policy-override reads,
    - deterministic greedy assignment with split cap to prevent combinatorial explosion.
- Added shared order actions for split flow:
  - `previewSplitOrderPlan(...)`
  - `createSplitOrders(...)`
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - create path is transactional and re-plans/revalidates stock at commit-time.
- Integrated seller create-order UI fallback:
  - on single-route preview failure, seller flow attempts split preview and offers review/confirm dialog,
  - confirmation calls `createSplitOrders(...)`.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Added tests:
  - unit: `tests/unit/fulfillment-split-routing.test.ts`
  - integration: extended `tests/integration/order-create-city-policy-routing.test.ts` with split preview/create success and drift failure cases.
- Updated seller flow wiki note:
  - `llm-wiki/seller-order-creation-flow.md`
- Validation:
  - `pnpm vitest run tests/unit/fulfillment-split-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm vitest run tests/unit/fulfillment-routing.test.ts tests/unit/order-create-routing-resolution.test.ts tests/unit/fulfillment-split-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-04-18] build | Add split feature flag and split-group persistence model

- Added feature-flag helper:
  - `src/lib/feature-flags.ts`
  - split flow gate: `isSplitOrderSuggestionEnabled()` reads `NEXT_PUBLIC_ENABLE_SPLIT_ORDER_SUGGESTION`.
- Gated split actions and seller split fallback UI by feature flag:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Added split grouping persistence in schema:
  - `OrderSplitGroup` model,
  - `Order.splitGroupId` relation,
  - migration: `prisma/migrations/20260418193000_add_order_split_group/migration.sql`.
  - schema file: `prisma/schema.prisma`
- Wired split create flow to persist a single `OrderSplitGroup` and attach all split child orders to it.
- Extended order creation result type for split metadata:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types.ts`
  - fields: `splitGroupId`, `splitCount`, `orderIds`, `orderNumbers`.
- Extended integration tests:
  - split group persistence assertions,
  - feature disabled behavior for split preview/create.
  - file: `tests/integration/order-create-city-policy-routing.test.ts`
- Updated env template:
  - `NEXT_PUBLIC_ENABLE_SPLIT_ORDER_SUGGESTION` in `.env.example`.
- Validation:
  - `pnpm exec prisma generate` ✅
  - `pnpm vitest run tests/integration/order-create-city-policy-routing.test.ts tests/unit/fulfillment-split-routing.test.ts` ✅
  - `pnpm vitest run tests/unit/fulfillment-routing.test.ts tests/unit/order-create-routing-resolution.test.ts tests/unit/fulfillment-split-routing.test.ts tests/integration/order-create-city-policy-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-04-19] build+docs | Enforce archive-first warehouse lifecycle and destructive-operation safeguards

- Warehouse lifecycle safety hardening:
  - Added `archiveWarehouses({ ids })` as safe default (deactivate + hide from seller dashboard).
  - Added `getWarehouseDeletionImpact({ ids })` to preflight dependency checks and surface explicit blockers.
  - Updated `deleteWarehouses({ ids })` to allow hard delete only when dependency impact is empty.
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Warehouse delete dialog UX hardening:
  - Shows dependency impact summary before destructive action.
  - Offers **Archive Instead** primary-safe action.
  - Disables **Hard Delete** when blockers exist.
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/delete-warehouse-dialog.tsx`
- Bulk action bar now archives instead of direct delete:
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouses-table-action-bar.tsx`
- Documentation for similar issues (generalized guardrail):
  - `docs/safe-destructive-operations.md`
  - linked from `docs/docs-guide.md`
- Wiki memory updates:
  - Added `llm-wiki/warehouse-deletion-safety-notes.md`
  - linked from `llm-wiki/index.md`

## [2026-04-19] build+docs+test | Apply archive-first destructive safeguards to delivery companies

- Delivery company lifecycle safety hardening:
  - Added dependency impact preflight: `getDeliveryCompanyDeletionImpact({ ids })`.
  - Added archive actions: `archiveDeliveryCompany({ id })`, `archiveDeliveryCompanies(ids)`.
  - Hardened hard-delete actions to block non-empty entities:
    - `deleteDeliveryCompany({ id })`
    - `deleteDeliveryCompanies(ids)`
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions.ts`
- Delete dialog UX updates:
  - fetches and displays impact summary,
  - adds explicit **Archive Instead** path,
  - disables hard delete when blockers exist.
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delete-delivery-company-dialog.tsx`
- UI language/icon updates to favor archive semantics:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delivery-companies-table-toolbar.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delivery-companies-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delivery-company-card.tsx`
- Added integration test coverage:
  - `tests/integration/delivery-company-lifecycle-safety.test.ts`
  - cases: hard-delete blocked for non-empty company, archive success, hard-delete allowed for empty company.
- Documentation updates for similar issues:
  - `docs/safe-destructive-operations.md` (delivery company example)
  - `llm-wiki/delivery-company-lifecycle-safety-notes.md`
  - `llm-wiki/index.md` link

## [2026-04-19] build+docs+test | Apply archive-first destructive safeguards to products

- Product lifecycle safety hardening:
  - Added dependency impact preflight: `getProductDeletionImpact({ ids })`.
  - Added archive action: `archiveProducts({ ids })`.
  - Hardened hard-delete action: `deleteProducts({ ids })` now blocks non-empty products and only allows empty ones.
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions.ts`
- Product delete dialog UX updates:
  - fetches and renders dependency impact,
  - adds explicit Archive action,
  - disables hard delete when dependency blockers exist.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/delete-products-dialog.tsx`
- Bulk/action affordance updates to align archive-first behavior:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/products-table-action-bar.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/products-table-columns.tsx`
- Added integration test suite:
  - `tests/integration/product-lifecycle-safety.test.ts`
  - covers blocked hard delete for non-empty product, archive behavior, and hard delete for empty product.
- Documentation updates for similar issues:
  - `docs/safe-destructive-operations.md` (product example)
  - `llm-wiki/product-lifecycle-safety-notes.md`
  - `llm-wiki/index.md` link

## [2026-04-19] build+docs+test | Apply archive-first destructive safeguards to users/sellers

- User/seller lifecycle safety hardening:
  - Added dependency impact preflight: `getUserDeletionImpact({ ids })`.
  - Added archive action: `archiveUsers({ ids })`.
  - Hardened hard-delete action: `deleteUsers({ ids })` now blocks non-empty users and allows hard delete only for empty users.
  - Added self-protection: current session user cannot archive/delete own account.
  - File: `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`
- User delete dialog UX updates:
  - fetches and displays dependency impact,
  - adds explicit **Archive Instead** action,
  - disables hard delete when blockers exist.
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/delete-user-dialog.tsx`
- Updated users table action semantics to archive-first:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/users-table-action-bar.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/users-table-columns.tsx`
- Added integration tests:
  - `tests/integration/user-lifecycle-safety.test.ts`
  - covers blocked hard delete for non-empty user, archive behavior, and hard delete for empty user.
- Documentation updates for similar issues:
  - `docs/safe-destructive-operations.md` (user/seller example)
  - `llm-wiki/user-lifecycle-safety-notes.md`
  - `llm-wiki/index.md` link

## [2026-04-19] ops | Execute G-LOG city import after token setup and verify canonical mapping counts

- Re-ran G-LOG city import after token became available:
  - `set -a && source .env && set +a && pnpm exec tsx scripts/import-glog-cities.ts --dry-run`
  - fetched `359`, exact `146`, fuzzy `13`, ambiguous `0`, unmatched `200`
  - planned mutations: `DeliveryCompanyCity created=158 updated=0 skipped=1`; `DeliveryFee created=158 updated=1 skipped=0`
- Applied import:
  - `set -a && source .env && set +a && pnpm exec tsx scripts/import-glog-cities.ts --apply`
  - applied mutations matched dry-run plan (`DeliveryCompanyCity 158/0/1`, `DeliveryFee 158/1/0`)
- Verified post-apply counts for company code `GLOG`:
  - `DeliveryCompanyCity`: `158`
  - `DeliveryFee`: `158`
  - mapped `cityId` (`NOT NULL`): `158`
  - null `cityId`: `0`
- Script emitted full unmatched manual-review list (200 external city names) and no ambiguous bucket entries in this run.

## [2026-04-19] build+ops | Enable manual mapping workflow for unmatched delivery-company cities (GLOG)

- Root-cause fix for admin city-mapping UX gap:
  - `DeliveryCompanyCity.cityId` is now nullable in schema to allow storing provider cities that are not yet canonically mapped.
  - files:
    - `prisma/schema.prisma`
    - migration: `prisma/migrations/20260419133000_allow_unmapped_delivery_company_city/migration.sql`
- Delivery-company mappings page now models mapping status as **canonical mapping** (`cityId != null`) instead of provider field presence:
  - query/types/filter/count updates in:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
  - table/column updates for null-safe city rendering and mapping badge semantics:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table-columns.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-city-mappings-table.tsx`
  - inline city remap combobox now supports rows with `currentCityId=null`:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/inline-city-mapping-combobox.tsx`
- Server action updates:
  - `updateCompanyCityMapping(...)` now supports previously-unmapped rows and syncs `DeliveryFee.cityId` by `externalCityId` when canonical city is selected.
  - `syncCitiesFromApi(...)` for GLOG now creates/maintains external-city rows with `cityId=null` instead of auto-creating canonical cities.
  - file:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts`
- GLOG import script (`scripts/import-glog-cities.ts`) now persists unmatched/ambiguous external cities into `DeliveryCompanyCity` with `cityId=null` during apply, while still only mutating `DeliveryFee` for mapped matches.
- Compatibility hardening for warehouse actions after nullable `cityId`:
  - filtered out null city mappings before policy queries/update sets.
  - file:
    - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- Wiki memory refresh:
  - updated `llm-wiki/glog-city-import-mapping.md` to document `cityId=null` unresolved rows.
- Commands and outcomes:
  - `pnpm exec prisma generate` ✅
  - `set -a && source .env && set +a && pnpm prisma migrate deploy` ✅ (applied `20260419133000_allow_unmapped_delivery_company_city`)
  - `set -a && source .env && set +a && pnpm exec tsx scripts/import-glog-cities.ts --apply` ✅
    - after rerun: loaded `358` existing GLOG mapping rows (`158` mapped + `200` unmapped), summary stable and idempotent.
  - verification query (GLOG):
    - `totalRows=358`
    - `mappedRows=158`
    - `unmappedRows=200`
    - `DeliveryFee mapped cityId=158`, `DeliveryFee null cityId=0`
  - `pnpm typecheck` ✅

## [2026-04-19] build+ops | Enhance G-LOG city import with canonical mapping, safe apply modes, and override support

- Rebuilt `scripts/import-glog-cities.ts` to align with canonical city/domain architecture and Ozone parity:
  - deterministic matching pipeline: override -> exact normalized -> high-confidence fuzzy -> ambiguous/unmatched buckets,
  - normalization includes trimming, lowercase, diacritic removal, punctuation stripping, and whitespace collapse,
  - fuzzy scoring uses deterministic edit + token similarity with configurable threshold (`--min-score`, default `0.92`),
  - added run modes (`--dry-run` default, `--apply`) and `--overrides` path support,
  - added safe-mutation behavior for `DeliveryCompanyCity` and `DeliveryFee` with skip-on-conflict semantics to avoid clobbering likely manual mappings,
  - added structured summary output including matching buckets, mutation counters, skip reasons, and manual-review city lists.
- Added override scaffold file:
  - `scripts/data/glog-city-overrides.json`
- Added wiki memory page documenting script contract and commands:
  - `llm-wiki/glog-city-import-mapping.md`
  - linked from `llm-wiki/index.md`
- Execution results on current environment:
  - `set -a && source .env && set +a && pnpm exec tsx scripts/import-glog-cities.ts --dry-run` -> failed early: missing G-LOG token (`DeliveryCompany.apiKeyEncrypted.specialToken` and `GLOG_SPECIAL_TOKEN` absent).
  - `set -a && source .env && set +a && pnpm exec tsx scripts/import-glog-cities.ts --apply` -> failed early with same missing token.
- Token-source verification query confirmed:
  - GLOG company exists (`id=2`),
  - `apiKeyEncrypted` is null,
  - `GLOG_SPECIAL_TOKEN` env var not set.
- Post-run DB verification query:
  - `DeliveryCompanyCity` for `GLOG`: `0`
  - `DeliveryFee` for `GLOG`: `0`
  - mapped (`cityId IS NOT NULL`): `0`
  - null `cityId`: `0`

## [2026-04-21] fix | Prevent stock-request interactive transaction expiry on warehouse stock mutations

- Investigated recurring Prisma transaction expiry errors on `warehouseStock.update/upsert` with `5000 ms` interactive timeout in stock-request completion paths.
- Root cause: stock-request fulfillment/complete flows execute per-item update/upsert + movement writes inside interactive transactions that can exceed Prisma's default timeout under larger requests.
- Applied explicit interactive transaction options to stock-request write paths:
  - `timeout: 60000`
  - `maxWait: 10000`
  - files:
    - `src/components/dashboards/stock-requests/_lib/actions.ts`
    - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts`
- Updated fulfillment system wiki note to record the transaction budget guardrail:
  - `llm-wiki/warehouse-fulfillment-system.md`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-21] fix | Harden admin stock transfer transaction timeout budget

- Confirmed user-reported timeout surfaced on admin transfer route (`/dashboards/admin/stock/transfer`) in `executeTransfer` flow.
- Updated transfer commit from array transaction to interactive transaction with explicit options so Prisma does not use default 5s interactive timeout under heavier transfer batches:
  - `timeout: 60000`
  - `maxWait: 10000`
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`
- Preserved existing pre-transaction stock validation and movement writes while moving stock mutation sequence under one explicit transaction callback.
- Updated wiki flow note:
  - `llm-wiki/warehouse-fulfillment-system.md`
- Validation:
  - `pnpm typecheck` ✅

## [2026-04-23] feat | Add responsive seller content banner carousel with global Banner fields

- Extended global `Banner` schema for seller hub carousel presentation:
  - added optional `imageUrl`, `textColor`, `ctaLabel`, `ctaLink`, and numeric `priority` (`default 0`),
  - added index `@@index([isActive, priority, createdAt])`,
  - files:
    - `prisma/schema.prisma`
    - `prisma/migrations/20260423094500_extend_banner_fields_for_seller_hub_carousel/migration.sql`
- Updated seller content banner query contract to support carousel data and ordering:
  - maps `description -> message`,
  - selects `imageUrl/backgroundColor/textColor/ctaLabel/ctaLink/priority`,
  - limits active banners to max 3,
  - orders by `priority desc`, then `createdAt desc`,
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/queries.ts`
- Rebuilt seller content top banners as a responsive auto-playing carousel:
  - full-width container within content hub,
  - fixed compact height (`152px` mobile / `168px` desktop),
  - auto-slide every 5s, pause on hover,
  - manual previous/next arrows + dot navigation,
  - hidden when no active banners,
  - sliding controls disabled when only one visible banner,
  - optional CTA button,
  - optional image background with dark overlay for readability,
  - optional dismiss button that persists hidden banner IDs in localStorage (`seller-content-hub-dismissed-banners-v1`),
  - files:
    - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-banners.tsx`
    - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-feed.tsx`
- Updated seller banner type contract:
  - `message`, `imageUrl`, `textColor`, `ctaLabel`, `ctaLink`, `priority`,
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/types.ts`
- Updated wiki memory and index links:
  - `llm-wiki/seller-content-hub-routing-and-banners.md`
  - `llm-wiki/index.md`
- Validation:
  - `pnpm exec prisma generate` ✅
  - `pnpm exec tsc --noEmit` ✅
  - `pnpm lint` ✅ (warnings-only baseline)

## [2026-04-30] i18n | Localize admin purchase list, creation, and detail pages

- Added `adminDashboard.purchases` dictionary coverage for English, French, and Arabic:
  - layout metadata,
  - purchase batches table labels/actions,
  - new purchase scanner/manual/cart/history UI and toasts,
  - purchase batch detail summary and item table labels.
- Converted the new purchase route to a server dictionary wrapper with a client content component:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_components/new-purchase-page-content.tsx`
- Threaded dictionary slices through purchase list/detail/new child components instead of hard-coded page strings.
- Added wiki memory:
  - `llm-wiki/admin-purchases-localization.md`
- Validation:
  - `node -e` JSON parse check for admin dictionaries ✅
  - `pnpm exec tsc --noEmit` ✅
  - `pnpm lint` ✅ with pre-existing warnings outside purchase files

## [2026-04-30] feature | Add purchase-history transfer-to-warehouse action

- Added a purchase batch action-menu flow to transfer stock directly from purchase history:
  - action button on purchase batch rows,
  - confirmation dialog with target warehouse selection and note,
  - transferred indicator in purchase history and batch detail.
- Reused the existing admin stock transfer action path instead of duplicating stock movement logic:
  - extended `executeTransfer(...)` to optionally accept purchase-linked transfer metadata,
  - purchase-origin transfers now create `TRANSFER` stock movements with `purchaseId` populated.
- Added purchase transfer server orchestration:
  - validates batch existence and prevents duplicate transfers for already-transferred batches,
  - aggregates batch quantities by variant assignment and delegates the actual stock move to the shared transfer action.
- Updated purchase data loading so transfer state can be derived from linked transfer movements.
- Also corrected new purchase creation so future purchases initialize `remainingQuantity` to the purchased quantity.
- Validation:
  - `timeout 60s pnpm exec tsc --noEmit` ✅
  - `pnpm lint` ✅ with pre-existing warnings outside touched purchase/transfer files

## [2026-04-30] fix | Document Radix dropdown-to-dialog handoff pattern

- Documented the admin table pattern for opening dialogs from row action menus without freezing the UI.
- Aligned purchase history transfer action with the controlled dropdown + `onSelect` handoff pattern used by admin products.

## [2026-04-30] feature | Add partial purchase transfer support

- Extended purchase-history and purchase-detail transfer flows to support per-line partial quantities.
- Updated purchase transfer state to use remaining quantity and partial/full indicators instead of a binary transferred flag.

## [2026-04-30] fix | Relax barcode-only variant assignment protection

- Variant assignments are now removable when they only have barcode rows and no purchase/order/stock history.
- Seller inventory detail now excludes inactive variant assignments so deactivated bad size rows do not render in the variant matrix.

## [2026-05-01] design | Redesign seller content hub as editorial dashboard with detail sheet

- Rebuilt seller `/dashboards/seller/content` into a dark editorial-style dashboard surface:
  - stronger entry header,
  - premium banner carousel treatment,
  - compact search/type/unread controls,
  - grouped `Pinned` and `Latest` feed sections.
- Replaced the default content-row interaction with an in-page right detail sheet for normal reading flow while keeping direct item hydration support through the optional `content` query param.
- Preserved existing seller content data contracts and permissions:
  - `getSellerContentFeed(...)`
  - `getSellerContentBanners()`
  - `getSellerContentById(...)`
  - `content:view`
- Added a dedicated content hub client shell and detail sheet:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-hub-client.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-detail-sheet.tsx`
- Updated visual rendering paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-banners.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-card.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-feed.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-feed-filters.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/page.tsx`
- Updated wiki memory:
  - `llm-wiki/seller-content-hub-routing-and-banners.md`
- Validation:
  - `pnpm exec tsc --noEmit` ✅

## [2026-05-02] fix | Harden unified order edit stock reuse and seller attribution

- Fixed unified seller/admin/warehouse order edit false-negative stock failures when only pricing/customer data changes:
  - edit-mode preview and cart validation now credit the edited group's own stock back into availability,
  - shared routing helpers can temporarily include the original fulfillment warehouses during edit-mode replanning even when seller visibility would normally hide them.
- Fixed the edit-mode product dialog variant matrix so removing an item from the cart makes that same variant addable again immediately; the matrix now uses the same edit-stock credit as cart validation instead of raw seller-inventory availability.
- Preserved seller identity during replacement-order creation in `editOrderGroup(...)`:
  - seller lookup/order-number prefix now uses the original order seller,
  - notifications target the original seller,
  - split-group creator lineage is preserved across replacement edits.
- Added effective selling-price display to shared order product cards and routed admin/warehouse edit product loading through seller-scoped visibility/pricing when editing seller-owned orders, so special seller prices and product visibility match the seller-facing flow.
- Preserved the original confirmed/force-confirmed checkbox state when opening split-order edit, so neither initial customer-info hydration nor the follow-up automatic customer lookup silently clears confirmation on already confirmed orders.
- Updated split-order edit preload data to carry per-warehouse stock credits/original warehouse IDs for accurate preview-time stock behavior.
- Updated wiki memory:
  - `llm-wiki/seller-order-creation-flow.md`
- Validation:
  - `pnpm test:unit tests/unit/fulfillment-routing.test.ts tests/unit/fulfillment-split-routing.test.ts` ✅
  - `pnpm typecheck` ✅

## [2026-05-02] feat | Refine seller content hub banner parity and localize seller copy

- Removed the seller content hub summary header so the page opens directly into the Lovable-style banner and feed layout.
- Refined the seller banner presentation to better match the Lovable reference:
  - moved slide controls inside the banner surface to remove the white gutter below the carousel,
  - strengthened the decorative grid overlay,
  - kept the banner stretched across the seller page width with minimal shell spacing.
- Localized seller content hub metadata and UI copy through `sellerDashboard.contentHub` dictionaries for `en`, `fr`, and `ar`, including filter labels, feed sections, banner control labels, detail actions, unread state, and relative date text.
- Preserved locale when leaving the standalone seller content detail page back to the seller content hub.
- Updated visual and routing paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-banners.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-card.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-detail-article.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-detail-sheet.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_components/content-detail-view.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/presentation.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/content/_lib/types.ts`
  - `src/data/dictionaries/en/dashboards/seller.json`
  - `src/data/dictionaries/fr/dashboards/seller.json`
  - `src/data/dictionaries/ar/dashboards/seller.json`
- Updated wiki memory:
  - `llm-wiki/seller-content-hub-routing-and-banners.md`
- Validation:
  - `pnpm exec tsc --noEmit` ✅

## [2026-05-02] chore | Reorder seller navigation around the content entry page

- Reordered seller dashboard navigation so the seller content entry page appears first under `Dashboard` as `Updates`, ahead of `Overview`.
- Removed `Customers` from `Order Management` and moved it into a dedicated `CRM` section.
- Renamed the seller `Resources` section to `Marketing` now that it only contains `Marketing Assets`.
- Updated canonical navigation path:
  - `src/data/navigations.ts`
- Updated wiki memory:
  - `llm-wiki/seller-content-hub-routing-and-banners.md`
- Validation:
  - `pnpm exec tsc --noEmit` ✅

## [2026-05-03] feat | Refresh seller inventory search and filter surface

- Reworked seller inventory list filters to use a compact inline toolbar instead of the previous sheet-first presentation:
  - integrated search, desktop sort pills, and filter toggle in one primary bar,
  - added a dedicated mobile sort-pill row,
  - replaced the old bottom-sheet filter flow with an inline expanding filter panel.
- Preserved the existing seller inventory query behavior:
  - debounced `search`,
  - URL-driven `category`, `stockLevel`, `sort`, and `order`,
  - page reset on filter changes,
  - unchanged product loading and infinite-scroll flow.
- Localized the new filter copy in seller inventory dictionaries for `en`, `fr`, and `ar`, including filter labels, search-clear label, apply action, and result-count text.
- Updated canonical paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/_components/inventory-filters.tsx`
  - `src/data/dictionaries/en/dashboards/seller.json`
  - `src/data/dictionaries/fr/dashboards/seller.json`
  - `src/data/dictionaries/ar/dashboards/seller.json`
- Updated wiki memory:
  - `llm-wiki/seller-inventory-filter-surface.md`
- Validation:
  - `pnpm exec tsc --noEmit` ✅
## [2026-05-05] query | whatsapp service split audit

- Audited the current admin WhatsApp configuration, group messaging, reminder automation, worker, webhook, and schema touchpoints.
- Added `llm-wiki/whatsapp-node-service-split-plan.md` with a recommended architecture for moving WhatsApp transport/session execution into a separately hosted Node service while keeping commerce and stock visibility logic in the main app.
## [2026-05-06] ingest | delivery personnel access RBAC repair

- Investigated failed delivery-user redirect and direct `/delivery` authorization failures.
- Confirmed the configured database had a `DELIVERY_PERSONNEL` role with zero linked permissions, while the delivery app requires `dashboard:delivery:access` at `src/app/[lang]/(delivery-layout)/delivery/layout.tsx`.
- Updated `scripts/add-delivery-personnel-permissions.js` to support the seeded lowercase `admin` role, assign delivery management permissions reliably, and bump affected user sessions.
- Ran the repair script against the configured database and verified `DELIVERY_PERSONNEL` now has the delivery-app permission set and `admin` has the expected delivery management permissions.
- Updated admin user editing so delivery-role changes also create/update/deactivate the matching `DeliveryPersonnel` record:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/update-user-sheet.tsx`
  - `src/schemas/user-schema.ts`
- Added multi-warehouse delivery personnel support:
  - `prisma/schema.prisma`
  - `prisma/migrations/20260506150000_add_delivery_personnel_warehouse_assignments/migration.sql`
  - applied migration to the configured database and verified `DeliveryPersonnelWarehouse` exists
  - updated delivery personnel admin create/edit flows and delivery app warehouse eligibility logic
- Fixed delivery redirect/session drift by propagating dashboard claims in `src/auth.config.ts`.
- Added `llm-wiki/delivery-personnel-access-rbac.md` and `llm-wiki/delivery-app-audit.md`, then linked them from `llm-wiki/index.md`.
## [2026-05-07] query | internal delivery routing and company coupling audit

- Investigated why manual internal delivery now fails with `Not eligible for internal delivery (not a local route)` when no internal delivery company exists.
- Audited the route-selection, processing-dialog, internal-delivery action, warehouse-city mapping, and city-pricing code paths.
- Verified in the configured database that:
  - there is currently no internal `DeliveryCompany` row
  - `FES2` has no `deliveryCompanyId`
  - `Main Warehouse` is linked to `Ozone Express` and has `city = System`
  - the reported order `NOUR 1_2026-05-04_288497` is saved with `routingDecision.deliveryType = INTER_CITY`
- Documented the main architectural flaw:
  - `Warehouse.deliveryCompanyId` is still overloaded as both provider integration metadata and a hard prerequisite for route selection
  - warehouse-city admin remains provider-scoped through `DeliveryCompanyCity`
  - internal-delivery enforcement depends on saved local-route snapshots
- Added `llm-wiki/internal-delivery-routing-and-company-decoupling-plan.md` and linked it from `llm-wiki/index.md`.
- Updated the proposal with clarified product rules:
  - internal delivery should be removed from delivery-company integration
  - `Warehouse.city` is descriptive only and must not drive routing
  - cities-page `Local Links` should drive internal/local defaulting
  - admin manual override between internal and external should always remain allowed
## [2026-05-07] build | Align internal delivery with city local links and remove delivery-company internal mode

- Implemented the clarified internal-delivery model:
  - removed `DeliveryCompany.isInternal` from `prisma/schema.prisma`
  - added migration `prisma/migrations/20260507123000_remove_delivery_company_internal_flag/migration.sql`
  - regenerated Prisma Client
- Rebased routing/local classification on current city local-link rows rather than `Warehouse.city` string matching:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts`
  - `src/lib/fulfillment-routing/route-order.ts`
  - `src/lib/fulfillment-routing/plan-split-order.ts`
- Processing orders now derive internal defaulting from current `CityWarehousePricingOverride` pairs and still allow manual admin switching in either direction:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/orders-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/delivery-routing-dialog.tsx`
- Removed the server-side `LOCAL` gate from admin internal handoff:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`
- Updated delivery personnel availability/request checks to use current local-link state instead of only the saved route snapshot:
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
- Removed internal-mode UI and schema assumptions from delivery-companies and warehouse company selectors:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/{validations,actions,queries}.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/*`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/{update-warehouse-form,warehouse-city-visibility}.tsx`
- Validation:
  - targeted `eslint` ✅
  - `pnpm exec prisma generate` ✅
  - `pnpm exec tsc --noEmit` ✅

## [2026-05-07] fix | Harden delivery-company queries after dropping internal flag

- Fixed the admin delivery-companies runtime error triggered after removing `DeliveryCompany.isInternal`.
- Root cause:
  - Prisma `findMany/findUnique` calls that relied on default scalar selection can still surface dropped-column issues during dev/runtime transitions
  - the delivery-companies sort parser also accepted arbitrary fields, so stale URLs could still request removed columns
- Hardened the affected reads with explicit `select` payloads and constrained delivery-company sort fields:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/validations.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/statuses/_lib/queries.ts`
- Validation:
  - targeted `eslint` ✅
  - `pnpm exec tsc --noEmit` ✅

## [2026-05-09] feat | Improve pickup-board scanning ergonomics

- Replaced per-card pickup scan actions with one global pickup-board scanner on the delivery available/orders screens:
  - `src/app/[lang]/(delivery-layout)/delivery/available/_components/available-orders-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/orders/_components/orders-tabs-client.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/_components/pickup-scan-dialog.tsx`
- Pickup-board cards now display the scannable parcel code (`InternalDelivery.deliveryNumber`) rather than the BL reference, with an inline copy action for manual entry fallback:
  - `src/app/[lang]/(delivery-layout)/delivery/_components/pickup-code-chip.tsx`
  - `src/data/dictionaries/{en,fr,ar}/delivery.json`
- The embedded pickup scanner now stays open after a successful pickup on the board, allowing couriers to keep scanning multiple parcels in one session.

## [2026-05-11] fix | Localize dashboard delivery surfaces and tighten manual status options

- Removed pre-pickup rollback statuses from the delivery-app manual status editor source list so `NEW_PARCEL`, `WAITING_PICKUP`, and `PRE_PICKED_UP` no longer appear as selectable manual targets:
  - `src/app/[lang]/(delivery-layout)/delivery/deliver/[id]/_components/delivery-detail-client.tsx`
- Added dedicated dashboard delivery dictionaries for admin and warehouse delivery screens:
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin-delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/warehouse-delivery.json`
- Added a shared dashboard delivery i18n provider and wrapped admin/warehouse/seller delivery surfaces so status badges and status labels reuse the same translated delivery status source:
  - `src/components/delivery/dashboard-delivery-i18n-provider.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/delivery/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/delivery/page.tsx`
- Localized the main delivery dashboard route shells and the highest-traffic admin/warehouse delivery components:
  - admin/warehouse main delivery list pages
  - admin/warehouse waiting-pickup, in-progress, returns, and requests pages
  - admin/warehouse delivery detail pages
  - unified delivery action bar, sync dialogs, and assign/bulk-status dialogs
  - admin new-parcels page search + status dialog copy
- Validation:
  - targeted `eslint` ✅
  - `pnpm exec tsc --noEmit` ✅
