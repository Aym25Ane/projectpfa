# External-as-Internal Delivery: BL Generation for API-less Companies

## Problem Statement

The current BL (Bon de Livraison) generation system supports **two paths**:

| Path         | Flow                                                          | BL Source                           | Example                 |
| ------------ | ------------------------------------------------------------- | ----------------------------------- | ----------------------- |
| **Internal** | `sendToInternalDelivery()` → `createInternalDeliveryNoteBL()` | jsPDF (self-generated)              | Own warehouse personnel |
| **External** | `sendOrdersToDelivery()` → `createDeliveryNoteBL()`           | Delivery company API (Ozone 3-step) | Ozone Express           |

**The gap:** We now have **G-LOG** (and potentially others) — an external delivery company that has an order/parcel API (`createOrder`) but **no BL/Delivery Note API**. Currently:

- `supportsDeliveryNotes("GLOG")` returns `false`
- `createDeliveryNoteBatch()` returns an error for G-LOG
- Orders sent to G-LOG have `DeliveryOrder` records but **cannot generate a BL**
- The admin BL page shows these orders but offers no action

We need the ability to **generate our own BL (using the internal PDF generator)** for external delivery companies that lack BL APIs.

---

## Current Architecture Summary

### Two Parallel Models

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CURRENT STATE                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  INTERNAL PATH                        EXTERNAL PATH                     │
│  ─────────────                        ─────────────                     │
│  Model: InternalDelivery              Model: DeliveryOrder              │
│  PDF:   jsPDF (self-generated)        PDF:   Ozone API (3-step)         │
│  BL:    createInternalDeliveryNoteBL  BL:    createDeliveryNoteBL       │
│  Ref:   BL-INT-{wh}-{date}-{seq}     Ref:   From Ozone API response    │
│  Store: blPdfUrl, labelPdfUrl,        Store: deliveryNoteRef only       │
│         labelA4PdfUrl on model               (PDF URLs from API)        │
│                                                                          │
│  G-LOG falls here ──────┐                                               │
│                          │                                               │
│  Has DeliveryOrder ──────┤  BUT no BL API  ─── ❌ Cannot generate BL   │
│                          │                                               │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Code Locations

| Component                 | File                                                                            |
| ------------------------- | ------------------------------------------------------------------------------- |
| Delivery client factory   | `src/lib/delivery-client/index.ts`                                              |
| External delivery actions | `src/app/.../admin/delivery-companies/_lib/delivery-actions.ts`                 |
| Internal BL actions       | `src/app/.../admin/bl/_lib/internal-bl-actions.ts`                              |
| Internal PDF generator    | `src/lib/internal-delivery-pdf/generator.ts`                                    |
| BL list UI                | `src/app/.../admin/bl/_components/unified-bl-list-content.tsx`                  |
| BL creation UI            | `src/app/.../admin/bl/_components/unified-add-bl-content.tsx`                   |
| Routing dialog            | `src/app/.../admin/orders/processing/_components/delivery-routing-dialog.tsx`   |
| Prisma schema             | `prisma/schema.prisma` (`DeliveryOrder`, `InternalDelivery`, `DeliveryCompany`) |

---

## Recommended Approach: `blMode` on DeliveryCompany

### Why Not a New Status?

Adding a new status (e.g., `EXTERNAL_INTERNAL`) would conflate **delivery routing** (who delivers) with **document generation** (how BL is created). These are orthogonal concerns:

- **G-LOG is still external** — orders go through their API, tracking comes from their system
- Only the **BL generation** needs to be handled internally

### The Solution: A `blMode` Field

Add a `blMode` enum to `DeliveryCompany` that tells the system **how to generate BL documents** for that company, independent of how orders are sent.

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        PROPOSED ARCHITECTURE                               │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  DeliveryCompany.blMode:                                                   │
│                                                                            │
│  ┌─────────────────┐  ┌──────────────────┐  ┌──────────────────────────┐  │
│  │ COMPANY_API      │  │ SELF_GENERATED   │  │ NONE                     │  │
│  │                  │  │                  │  │                          │  │
│  │ BL via company   │  │ BL via our jsPDF │  │ No BL support            │  │
│  │ API (Ozone)     │  │ generator (G-LOG)│  │ (future companies)       │  │
│  │                  │  │                  │  │                          │  │
│  │ Uses:            │  │ Uses:            │  │                          │  │
│  │ createDelivery   │  │ generateInternal │  │ BL button hidden         │  │
│  │ NoteBatch()      │  │ BLPdf() +        │  │                          │  │
│  │                  │  │ Uploadthing      │  │                          │  │
│  └─────────────────┘  └──────────────────┘  └──────────────────────────┘  │
│                                                                            │
│  Order flow stays the same:                                                │
│  sendOrdersToDelivery() → company API → DeliveryOrder record               │
│  Only the BL generation step changes based on blMode                       │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 1: Schema Changes

#### 1.1 Add `DeliveryCompanyBLMode` Enum

```prisma
enum DeliveryCompanyBLMode {
  COMPANY_API      // BL generated via the company's own API (e.g., Ozone)
  SELF_GENERATED   // BL generated internally using our PDF generator (e.g., G-LOG)
  NONE             // Company doesn't support / need BL
}
```

#### 1.2 Add Fields to `DeliveryCompany`

```prisma
model DeliveryCompany {
  // ... existing fields ...

  // BL generation mode — determines how BL documents are created
  blMode DeliveryCompanyBLMode @default(COMPANY_API)

  // ... rest of model ...
}
```

#### 1.3 Add BL PDF Storage to `DeliveryOrder`

The `InternalDelivery` model already has `blPdfUrl`, `labelPdfUrl`, `labelA4PdfUrl`. The `DeliveryOrder` model only has `deliveryNoteRef` (since Ozone provides its own PDF URLs from the API). For self-generated BLs on external deliveries, we need to store our PDF URLs:

```prisma
model DeliveryOrder {
  // ... existing fields ...

  // Self-generated BL PDFs (used when company.blMode = SELF_GENERATED)
  blPdfUrl      String?
  labelPdfUrl   String?
  labelA4PdfUrl String?

  // ... rest of model ...
}
```

#### 1.4 Migration

```bash
pnpm prisma migrate dev --name add-delivery-company-bl-mode
```

After migration, update existing data:

- Ozone → `blMode: COMPANY_API`
- G-LOG → `blMode: SELF_GENERATED`
- Any `isInternal: true` companies → `blMode: SELF_GENERATED` (they already use internal PDF gen)

**Files to modify:**

- `prisma/schema.prisma`

---

### Phase 2: Delivery Client Updates

#### 2.1 Update `supportsDeliveryNotes()`

Currently only returns `true` for Ozone. Refactor to accept the `blMode`:

```typescript
// src/lib/delivery-client/index.ts

export function supportsDeliveryNotes(companyCode: string): boolean {
  // DEPRECATED — use getBlMode() from company record instead
  const code = companyCode.toUpperCase()
  return code === "OZN" || code === "OZONE"
}

// New function
export function canGenerateBL(blMode: string): boolean {
  return blMode === "COMPANY_API" || blMode === "SELF_GENERATED"
}
```

**Files to modify:**

- `src/lib/delivery-client/index.ts`

---

### Phase 3: Self-Generated BL for External Deliveries

#### 3.1 New Server Action: `createSelfGeneratedBLForDeliveryOrders()`

Create a new action in `internal-bl-actions.ts` (or a new file `external-self-bl-actions.ts`) that:

1. Takes `deliveryOrderIds: string[]`
2. Validates: all `DeliveryOrder` records are `HANDED_OVER` or `NEW_PARCEL` status, same warehouse, no existing BL, and company's `blMode === SELF_GENERATED`
3. Generates BL reference: `BL-{companyCode}-{warehouseId}-{date}-{seq}` (e.g., `BL-GLOG-2-20260306-0001`)
4. Reuses `generateInternalBLPdf()` / `generateInternalLabelsPdf()` / `generateInternalLabelsA4Pdf()` — the PDF format is identical
5. Uploads to Uploadthing
6. Updates `DeliveryOrder` records with `deliveryNoteRef`, `blPdfUrl`, `labelPdfUrl`, `labelA4PdfUrl`
7. Optionally updates status to `WAITING_PICKUP`

```typescript
// Pseudocode
export async function createSelfGeneratedBLForDeliveryOrders(input: {
  deliveryOrderIds: string[]
}): Promise<ActionResponse<BLResult>> {
  // 1. Fetch DeliveryOrders with order, customer, warehouse, company
  // 2. Validate: same warehouse, no existing BL, company.blMode === "SELF_GENERATED"
  // 3. Map DeliveryOrder data → InternalParcelData[] (same format as internal BL)
  // 4. Generate BL reference: BL-{code}-{wh}-{date}-{seq}
  // 5. Call generateInternalBLPdf(), generateInternalLabelsPdf(), generateInternalLabelsA4Pdf()
  // 6. Upload to Uploadthing
  // 7. Update DeliveryOrder records (deliveryNoteRef, blPdfUrl, etc.)
  // 8. Update status to WAITING_PICKUP + create status history
  // 9. Revalidate paths/tags
}
```

**Key insight:** The PDF generation code (`generateInternalBLPdf`, `generateInternalLabelsPdf`) accepts generic `InternalParcelData` — it doesn't care whether the data comes from `InternalDelivery` or `DeliveryOrder`. We just need to map the fields correctly:

| InternalParcelData field | From InternalDelivery       | From DeliveryOrder                               |
| ------------------------ | --------------------------- | ------------------------------------------------ |
| `deliveryNumber`         | `delivery.deliveryNumber`   | `delivery.trackingNumber` or `order.orderNumber` |
| `recipientName`          | `order.customer.name`       | `delivery.recipientName`                         |
| `recipientPhone`         | `delivery.recipientPhone`   | `delivery.recipientPhone`                        |
| `recipientCity`          | `delivery.recipientCity`    | `delivery.recipientCity`                         |
| `recipientAddress`       | `delivery.recipientAddress` | `delivery.recipientAddress`                      |
| `codAmount`              | `delivery.codAmount`        | `delivery.codAmount`                             |
| `orderNumber`            | `order.orderNumber`         | `order.orderNumber`                              |

**Files to create/modify:**

- `src/app/.../admin/bl/_lib/internal-bl-actions.ts` (add new function) OR
- `src/app/.../admin/bl/_lib/self-generated-bl-actions.ts` (new file — cleaner separation)

---

### Phase 4: BL UI Updates

#### 4.1 Add BL Content Page — Support Self-Generated External BLs

The current `unified-add-bl-content.tsx` shows two tabs:

- **Internal BL tab**: Shows `InternalDelivery` records in `NEW_PARCEL` without a BL
- **External BL tab**: Shows `DeliveryOrder` records — but only allows BL creation for companies with API support

**Changes needed:**

1. When fetching `DeliveryOrder` records for the external tab, include the company's `blMode`
2. If `blMode === "SELF_GENERATED"`:
   - Show a "Generate BL" button (same style as internal BL creation)
   - On click, call `createSelfGeneratedBLForDeliveryOrders()`
3. If `blMode === "COMPANY_API"`:
   - Keep existing behavior (call company API)
4. If `blMode === "NONE"`:
   - Hide BL creation option or show "BL not supported" message

#### 4.2 BL List Page — Show Self-Generated External BLs

The `unified-bl-list-content.tsx` already combines internal and external BLs. Self-generated external BLs will naturally appear in the external section (they're `DeliveryOrder` records with `deliveryNoteRef` and `blPdfUrl` set).

Add a visual indicator for self-generated vs API-generated BLs (optional but helpful).

**Files to modify:**

- `src/app/.../admin/bl/_components/unified-add-bl-content.tsx`
- `src/app/.../admin/bl/_components/unified-bl-list-content.tsx` (minor: indicator)
- `src/app/.../admin/bl/_lib/queries.ts` (if separate query file exists)

---

### Phase 5: Admin Configuration

#### 5.1 Delivery Company Settings

In the delivery company admin form, add a dropdown for `blMode`:

| Option           | Label             | Description                                     |
| ---------------- | ----------------- | ----------------------------------------------- |
| `COMPANY_API`    | "Via Company API" | BL generated through the delivery company's API |
| `SELF_GENERATED` | "Self-Generated"  | BL generated internally (our PDF)               |
| `NONE`           | "No BL"           | BL not supported for this company               |

This should be visible in the delivery company edit page.

**Files to modify:**

- `src/app/.../admin/delivery-companies/_components/` (company form)

---

## Data Flow Diagram (After Implementation)

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                          BL GENERATION FLOW                                      │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  Order in PROCESSING                                                             │
│       │                                                                          │
│       ▼                                                                          │
│  ┌─────────────────────┐                                                        │
│  │  Routing Decision   │                                                        │
│  └──────┬──────────────┘                                                        │
│         │                                                                        │
│    ┌────┴────────────────────────────────┐                                       │
│    │                                     │                                       │
│    ▼                                     ▼                                       │
│  INTERNAL                             EXTERNAL                                   │
│  (isInternal=true)                    (isInternal=false)                         │
│    │                                     │                                       │
│    ▼                                     ▼                                       │
│  InternalDelivery                     DeliveryOrder                              │
│  created                              created (via API)                          │
│    │                                     │                                       │
│    ▼                                     ├─────────────────────────┐             │
│  BL Creation                             │                         │             │
│  (always self-gen)                       ▼                         ▼             │
│    │                              blMode=COMPANY_API        blMode=SELF_GEN      │
│    ▼                                     │                         │             │
│  generateInternalBLPdf()          Company API (Ozone)     generateInternalBLPdf()│
│  → blPdfUrl on InternalDelivery   → PDF from API          → blPdfUrl on          │
│                                   → ref on DeliveryOrder    DeliveryOrder         │
│                                                                                  │
│  ┌──────────────────────────────────────────────────────────────────────┐        │
│  │                      UNIFIED BL LIST                                 │        │
│  │  Shows all BLs regardless of source, with type indicator            │        │
│  └──────────────────────────────────────────────────────────────────────┘        │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Checklist

### Phase 1: Schema (Est: 0.5 day)

- [ ] Add `DeliveryCompanyBLMode` enum to `schema.prisma`
- [ ] Add `blMode` field to `DeliveryCompany` model
- [ ] Add `blPdfUrl`, `labelPdfUrl`, `labelA4PdfUrl` fields to `DeliveryOrder` model
- [ ] Create and run migration
- [ ] Seed/update existing companies (Ozone → `COMPANY_API`, G-LOG → `SELF_GENERATED`)

### Phase 2: Delivery Client (Est: 0.5 day)

- [ ] Add `canGenerateBL()` helper to `delivery-client/index.ts`
- [ ] Update any existing checks for `supportsDeliveryNotes()` to also consider `SELF_GENERATED`

### Phase 3: BL Generation Action (Est: 1-1.5 days)

- [ ] Create `createSelfGeneratedBLForDeliveryOrders()` server action
- [ ] Map `DeliveryOrder` data → `InternalParcelData` format
- [ ] Generate BL reference: `BL-{companyCode}-{warehouseId}-{date}-{seq}`
- [ ] Generate PDFs (reuse `generateInternalBLPdf`, `generateInternalLabelsPdf`, `generateInternalLabelsA4Pdf`)
- [ ] Upload to Uploadthing (reuse `uploadWithRetry`)
- [ ] Update `DeliveryOrder` records with BL ref + PDF URLs
- [ ] Update status + create `DeliveryStatusHistory`
- [ ] Add query to fetch external `DeliveryOrder` records eligible for self-generated BL

### Phase 4: UI Changes (Est: 1-1.5 days)

- [ ] Update `unified-add-bl-content.tsx` to handle `SELF_GENERATED` companies
- [ ] Add "Generate BL" button for external orders from `SELF_GENERATED` companies
- [ ] Wire button to `createSelfGeneratedBLForDeliveryOrders()`
- [ ] Update `unified-bl-list-content.tsx` to show PDF download links for self-generated external BLs
- [ ] Add visual indicator (badge/icon) for BL source type

### Phase 5: Admin Config (Est: 0.5 day)

- [ ] Add `blMode` select dropdown to delivery company edit form
- [ ] Display current `blMode` in delivery company list/detail
- [ ] Add form validation

---

## Risks & Mitigations

| Risk                                             | Impact | Mitigation                                                                        |
| ------------------------------------------------ | ------ | --------------------------------------------------------------------------------- |
| PDF format differences between internal/external | Low    | The `InternalParcelData` format is generic enough; field mapping covers all cases |
| BL reference collision across types              | Low    | Different prefix per type: `BL-INT-`, `BL-GLOG-`, `BL-OZN-`                       |
| Future companies with partial BL APIs            | Medium | `blMode` enum is extensible — can add new modes without schema changes            |
| Existing G-LOG orders without BL                 | None   | They continue as-is; BL can be generated retroactively for eligible orders        |

---

## Why This Approach Over Alternatives

| Alternative                                        | Why Not                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **New order status** (e.g., `EXTERNAL_INTERNAL`)   | Mixes routing concern with document generation concern. G-LOG is still external.                                         |
| **Treat G-LOG as internal** (`isInternal=true`)    | Would bypass the G-LOG API entirely. We still need parcel creation via their API + status sync.                          |
| **Create InternalDelivery for external companies** | Would duplicate data (both `DeliveryOrder` and `InternalDelivery` for same order). Breaks `orderId @unique` constraints. |
| **Separate "manual BL" feature**                   | Over-engineered. The problem is specifically about document generation mode per company, not manual overrides.           |

The `blMode` approach is the cleanest because it **separates the concerns**: the delivery routing (`isInternal` flag + routing dialog) determines _who delivers_, while `blMode` determines _how BL documents are created_. These are independent decisions.

---

## Estimated Timeline

| Phase                    | Duration   | Dependencies |
| ------------------------ | ---------- | ------------ |
| Phase 1: Schema          | 0.5 day    | None         |
| Phase 2: Delivery Client | 0.5 day    | Phase 1      |
| Phase 3: BL Generation   | 1-1.5 days | Phase 1, 2   |
| Phase 4: UI              | 1-1.5 days | Phase 3      |
| Phase 5: Admin Config    | 0.5 day    | Phase 1      |

**Total: 3-4.5 days**

---

## Document History

| Version | Date       | Author | Changes      |
| ------- | ---------- | ------ | ------------ |
| 1.0     | 2026-03-06 | System | Initial plan |
