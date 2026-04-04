# Feature: Visual TODO Board — Marketing Assets Gallery for Sellers

**Primary owner:** @achrafbouisk  
**Status:** Phase 1 (Visual MVP)

---

## Summary

A Pinterest-style visual board where **admin designers** upload marketing assets (images + YouTube videos) and **sellers** browse, download, and track them — turning inspiration into actionable marketing tasks.

## Business Rationale

Sellers need ready-made marketing content (product images, promotional videos, social media templates) to drive sales. Currently there's no way for the design team to distribute assets to sellers in an organized, visual, and actionable way. This feature bridges that gap.

---

## Architecture

### New Prisma Models (3 models)

```prisma
model MarketingAsset {
  id          String   @id @default(cuid())
  title       String
  description String?
  type        MarketingAssetType
  status      MarketingAssetStatus @default(DRAFT)
  imageUrl    String?
  imageKey    String?
  videoUrl    String?
  videoEmbedUrl String?
  videoThumbnail String?
  authorId    String
  author      User     @relation("MarketingAssetAuthor", fields: [authorId], references: [id])
  tags        MarketingAssetOnTag[]
  interactions SellerAssetInteraction[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  @@map("marketing_assets")
}

enum MarketingAssetType { IMAGE VIDEO }
enum MarketingAssetStatus { DRAFT PUBLISHED ARCHIVED }

model MarketingAssetTag {
  id     String   @id @default(cuid())
  name   String   @unique
  color  String?
  assets MarketingAssetOnTag[]
  @@map("marketing_asset_tags")
}

model MarketingAssetOnTag {
  assetId String
  asset   MarketingAsset @relation(fields: [assetId], references: [id])
  tagId   String
  tag     MarketingAssetTag @relation(fields: [tagId], references: [id])
  @@id([assetId, tagId])
  @@map("marketing_assets_on_tags")
}

model SellerAssetInteraction {
  id           String   @id @default(cuid())
  sellerId     String
  seller       User     @relation(fields: [sellerId], references: [id])
  assetId      String
  asset        MarketingAsset @relation(fields: [assetId], references: [id])
  status       SellerAssetStatus @default(NONE)
  notes        String?
  downloadedAt DateTime?
  savedAt      DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  @@unique([sellerId, assetId])
  @@map("seller_asset_interactions")
}

enum SellerAssetStatus { NONE SAVED IN_PROGRESS COMPLETED }
```

### Route Structure

**Admin:** `dashboards/admin/marketing-assets/` (CRUD: list, create, edit, delete)  
**Seller:** `dashboards/seller/marketing-assets/` (Visual board: masonry grid, detail modal, status tracking)

---

## Phase 1 Checklist

### 1. Database

- [ ] Create Prisma models + enums
- [ ] Run migration
- [ ] Seed initial tags

### 2. Admin: Asset Management

- [ ] List page (table + grid toggle)
- [ ] Create form (UploadThing image OR YouTube URL paste)
- [ ] Auto-extract YouTube thumbnail
- [ ] Tag multi-select
- [ ] Edit/Delete
- [ ] Publish/Draft/Archive toggle
- [ ] Sidebar nav entry

### 3. Seller: Visual TODO Board

#### 3.1 Masonry Grid

- [ ] Pinterest-style masonry (variable heights, responsive 2-5 columns)
- [ ] Infinite scroll / Load more
- [ ] Smooth reflow

#### 3.2 Asset Card

- [ ] Image/video thumbnail ONLY — no buttons, no text
- [ ] Play icon overlay for videos
- [ ] Hover: scale(1.02) + shadow
- [ ] Hover: status dot indicator

#### 3.3 Video Autoplay

- [ ] IntersectionObserver for autoplay (muted)
- [ ] Pause when out of viewport

#### 3.4 Detail Modal

- [ ] Large preview (image or YouTube embed)
- [ ] Title, description, tags
- [ ] Download image / Open YouTube link
- [ ] Status toggle: Save -> In Progress -> Completed
- [ ] Notes field

#### 3.5 Navigation

- [ ] Tabs: All | Saved | In Progress | Completed (with counts)
- [ ] Search bar
- [ ] Tag filter + type filter

### 4. Shared

- [ ] Permissions (`marketing-assets:view`, `marketing-assets:manage`)
- [ ] Sidebar entries (admin + seller)
- [ ] i18n keys (en, ar, fr)

---

## Design Principles

- Content-first: image/video IS the card
- Zero clutter: actions only after click
- Smooth animations: scale, fade
- Consistent with existing shadcn/ui + Tailwind design system

## Technical Stack

- Images: UploadThing (existing)
- Videos: YouTube embeds only
- Masonry: CSS columns or lightweight lib
- Pattern: RSC + server actions + unstable_cache

---

## Out of Scope (Phase 2)

- Drag & drop
- Multiple boards
- Due dates / reminders
- Checklists
- Campaign linking
- Real-time updates

## Reference Files

- `prisma/schema.prisma` — Content model pattern
- `dashboards/admin/content/` — Admin CRUD reference
- `dashboards/seller/content/` — Seller feature reference
- `src/data/navigations.ts` — Sidebar config
- `src/configs/navigation-permissions.ts` — Permissions
- `src/app/api/uploadthing/core.ts` — Upload config
