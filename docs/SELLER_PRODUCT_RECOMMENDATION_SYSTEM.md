# Seller Product Recommendation System

## Executive Summary

This document outlines a recommendation system for the seller inventory page. Instead of showing products only based on the seller's past orders, we propose a **multi-signal recommendation engine** that surfaces the most relevant products for each seller based on their behavior, performance, and market trends.

---

## Current System Analysis

### How It Works Now

1. **Seller visits inventory page** → selects a warehouse
2. **Products are filtered by**:
   - Seller visibility (tier: NORMAL, PRO, VIP)
   - Product visibility settings (`isPublic`, `minimumSellerType`, `allowedSellerIds`)
   - Warehouse stock availability
3. **Products are sorted by**: name, price, or quantity (basic sorting)

### The Problem

Currently, all eligible products are shown equally without any intelligent prioritization. A seller sees 100+ products but has no guidance on:

- Which products they're most likely to sell successfully
- Which products are trending among other sellers
- Which products match their selling history
- New arrivals that fit their typical catalog

---

## Proposed Recommendation System

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    RECOMMENDATION ENGINE                             │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │   Personal   │  │   Trending   │  │   Similar    │              │
│  │   History    │  │   Products   │  │   Sellers    │              │
│  │    Score     │  │    Score     │  │    Score     │              │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘              │
│         │                 │                 │                       │
│         └────────────┬────┴────────────────┘                       │
│                      ▼                                              │
│              ┌──────────────┐                                       │
│              │   Combined   │                                       │
│              │    Score     │──────► Ranked Product List            │
│              └──────────────┘                                       │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │  Engagement  │  │   Stock      │  │   Newness    │              │
│  │    Boost     │  │   Boost      │  │    Boost     │              │
│  └──────────────┘  └──────────────┘  └──────────────┘              │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Recommendation Signals (Weighted Scoring)

### 1. Personal History Score (Weight: 35%)

Based on the seller's own ordering patterns:

```typescript
interface PersonalHistoryFactors {
  // Categories the seller frequently orders from
  categoryAffinity: {
    categoryId: number
    orderCount: number
    totalQuantity: number
    lastOrderDate: Date
    score: number // 0-100
  }[]

  // Specific products they've reordered
  reorderProducts: {
    productId: number
    orderCount: number
    lastOrderDate: Date
    avgQuantity: number
  }[]

  // Price range preference
  priceRangePreference: {
    min: number
    max: number
    avgOrderValue: number
  }

  // Variant preferences (colors, sizes they sell well)
  variantPreferences: {
    colorIds: number[]
    sizeIds: number[]
  }
}
```

**Calculation:**

- Products in frequently ordered categories get +30 points
- Products the seller has reordered get +50 points
- Products in their typical price range get +20 points
- Products with their preferred variants get +15 points

### 2. Trending Products Score (Weight: 25%)

Based on platform-wide and warehouse-specific trends:

```typescript
interface TrendingFactors {
  // Orders from all sellers in last 7/30 days
  platformOrderVelocity: {
    last7Days: number
    last30Days: number
    growthRate: number // % change
  }

  // Orders from this specific warehouse
  warehouseOrderVelocity: {
    last7Days: number
    last30Days: number
  }

  // Engagement metrics
  engagementScore: {
    recentLikes: number
    recentComments: number
    viewToOrderRatio: number
  }
}
```

**Calculation:**

- High growth rate (>50% week-over-week) = +40 points
- High warehouse velocity = +25 points
- High engagement = +20 points
- Featured/promoted products = +15 points

### 3. Similar Sellers Score (Weight: 20%)

Collaborative filtering based on sellers with similar profiles:

```typescript
interface SimilarSellersFactors {
  // Find sellers with similar:
  // - Seller tier (NORMAL, PRO, VIP)
  // - Order history overlap
  // - Category preferences

  similarSellerProducts: {
    productId: number
    sellerCount: number // How many similar sellers ordered this
    avgQuantityOrdered: number
    successRate: number // Based on reorders
  }[]
}
```

**Calculation:**

- Products ordered by 5+ similar sellers = +35 points
- Products with high reorder rate among similar sellers = +25 points
- Products new to platform but popular with similar tier = +20 points

### 4. Stock & Availability Boost (Weight: 10%)

Prioritize products that can actually be fulfilled:

```typescript
interface StockFactors {
  availableQuantity: number
  reservedPercentage: number
  restockFrequency: "frequent" | "regular" | "rare"
  isLowStock: boolean
}
```

**Calculation:**

- High availability (>100 units) = +10 points
- Regular restocking pattern = +5 points
- Low stock warning (creates urgency) = +15 points (psychological)

### 5. Engagement Boost (Weight: 5%)

Products the seller has already shown interest in:

```typescript
interface EngagementFactors {
  sellerLiked: boolean
  sellerCommented: boolean
  sellerViewedRecently: boolean // If we track views
}
```

**Calculation:**

- Seller liked = +20 points
- Seller commented = +15 points
- Recently viewed = +10 points

### 6. Newness Boost (Weight: 5%)

Surface new products appropriately:

```typescript
interface NewnessFactors {
  daysOnPlatform: number
  isNewArrival: boolean // < 14 days
  hasBeenOrderedYet: boolean
}
```

**Calculation:**

- New arrivals (<7 days) = +15 points
- New to seller's visible catalog = +10 points
- Never ordered by this seller but matching profile = +5 points

---

## Implementation Plan

### Phase 1: Data Collection (Week 1)

Add tracking for seller behavior:

```prisma
// New model for tracking seller product views
model SellerProductView {
  id        Int      @id @default(autoincrement())
  sellerId  String
  productId Int
  warehouseId Int
  viewedAt  DateTime @default(now())
  duration  Int?     // seconds on page (optional)

  seller    User     @relation(fields: [sellerId], references: [id])
  product   Product  @relation(fields: [productId], references: [id])

  @@index([sellerId, viewedAt])
  @@index([productId, viewedAt])
}

// Aggregated seller preferences (computed periodically)
model SellerPreferences {
  id                String   @id @default(cuid())
  sellerId          String   @unique

  // Computed preferences
  topCategoryIds    Int[]    // Top 5 categories
  avgOrderValue     Float
  priceRangeMin     Float
  priceRangeMax     Float
  preferredColorIds Int[]
  preferredSizeIds  Int[]
  orderFrequency    String   // 'daily', 'weekly', 'monthly'

  // Stats
  totalOrders       Int
  totalProducts     Int
  lastOrderAt       DateTime?

  computedAt        DateTime @default(now())

  seller            User     @relation(fields: [sellerId], references: [id])
}
```

### Phase 2: Scoring Engine (Week 2)

Create the recommendation service:

```typescript
// src/lib/recommendations/seller-product-recommendations.ts

interface RecommendationConfig {
  weights: {
    personalHistory: number // 0.35
    trending: number // 0.25
    similarSellers: number // 0.20
    stockAvailability: number // 0.10
    engagement: number // 0.05
    newness: number // 0.05
  }

  // Limits
  maxProductsToScore: number // 500 - don't score everything
  cacheTimeSeconds: number // 300 - cache results
}

export async function getRecommendedProducts(
  sellerId: string,
  warehouseId: number,
  options: {
    limit?: number
    offset?: number
    category?: string
    excludeProductIds?: number[]
  }
): Promise<ScoredProduct[]> {
  // 1. Get seller context and preferences
  // 2. Get candidate products (visible to seller, in stock)
  // 3. Score each product
  // 4. Sort by score
  // 5. Apply pagination
  // 6. Return with scores
}
```

### Phase 3: UI Integration (Week 3)

Update the inventory page:

```typescript
// New sorting options
type SortOption =
  | "recommended" // NEW: AI-powered recommendations
  | "trending" // NEW: Based on platform trends
  | "recently-ordered" // NEW: Products they've ordered before
  | "name"
  | "price"
  | "quantity"

// Display recommendation reasons
interface ProductWithRecommendation {
  product: SellerInventoryProduct
  recommendationScore: number
  recommendationReasons: string[]
  // e.g., ["Trending this week", "You've ordered this 3x", "Popular in your tier"]
}
```

### Phase 4: Feedback Loop (Week 4)

Track recommendation effectiveness:

```typescript
// Track if recommended products get ordered
model RecommendationEvent {
  id              String   @id @default(cuid())
  sellerId        String
  productId       Int
  warehouseId     Int
  score           Float
  position        Int      // Position in list
  action          String   // 'viewed', 'added_to_cart', 'ordered'
  createdAt       DateTime @default(now())

  @@index([sellerId, createdAt])
  @@index([productId, action])
}
```

---

## Database Queries for Scoring

### Personal History Query

```sql
-- Get seller's category affinities
SELECT
  p.category_id,
  COUNT(DISTINCT o.id) as order_count,
  SUM(oi.quantity) as total_quantity,
  MAX(o.created_at) as last_order_date
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN product_variant_assignments pva ON pva.id = oi.product_variant_assignment_id
JOIN products p ON p.id = pva.product_id
WHERE o.seller_id = $sellerId
  AND o.created_at > NOW() - INTERVAL '90 days'
GROUP BY p.category_id
ORDER BY order_count DESC
LIMIT 10;
```

### Trending Products Query

```sql
-- Get trending products in warehouse
SELECT
  p.id,
  COUNT(DISTINCT o.id) as order_count_7d,
  LAG(COUNT(DISTINCT o.id)) OVER (ORDER BY p.id) as order_count_prev_7d
FROM products p
JOIN product_variant_assignments pva ON pva.product_id = p.id
JOIN warehouse_stocks ws ON ws.product_variant_assignment_id = pva.id
JOIN order_items oi ON oi.product_variant_assignment_id = pva.id
JOIN orders o ON o.id = oi.order_id
WHERE ws.warehouse_id = $warehouseId
  AND o.created_at > NOW() - INTERVAL '7 days'
GROUP BY p.id
ORDER BY order_count_7d DESC
LIMIT 50;
```

### Similar Sellers Query

```sql
-- Find products popular with similar sellers
WITH similar_sellers AS (
  SELECT DISTINCT o2.seller_id
  FROM orders o1
  JOIN order_items oi1 ON oi1.order_id = o1.id
  JOIN order_items oi2 ON oi2.product_id = oi1.product_id
  JOIN orders o2 ON o2.id = oi2.order_id
  WHERE o1.seller_id = $sellerId
    AND o2.seller_id != $sellerId
  GROUP BY o2.seller_id
  HAVING COUNT(DISTINCT oi1.product_id) >= 3
  LIMIT 20
)
SELECT
  p.id,
  COUNT(DISTINCT o.seller_id) as seller_count,
  AVG(oi.quantity) as avg_quantity
FROM orders o
JOIN order_items oi ON oi.order_id = o.id
JOIN product_variant_assignments pva ON pva.id = oi.product_variant_assignment_id
JOIN products p ON p.id = pva.product_id
WHERE o.seller_id IN (SELECT seller_id FROM similar_sellers)
  AND o.created_at > NOW() - INTERVAL '30 days'
GROUP BY p.id
ORDER BY seller_count DESC
LIMIT 100;
```

---

## API Endpoints

### Get Recommendations

```typescript
// GET /api/seller/inventory/recommendations
interface GetRecommendationsParams {
  warehouseId: number
  limit?: number // default 20
  offset?: number // default 0
  category?: string // filter by category
  minScore?: number // minimum recommendation score (0-100)
}

interface GetRecommendationsResponse {
  products: {
    product: SellerInventoryProduct
    score: number
    reasons: string[]
    badges: ("trending" | "reorder" | "new" | "popular")[]
  }[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
  meta: {
    computedAt: string
    algorithm: string
  }
}
```

### Get Seller Insights

```typescript
// GET /api/seller/insights
interface SellerInsightsResponse {
  topCategories: { id: number; name: string; orderCount: number }[]
  preferredPriceRange: { min: number; max: number }
  reorderRate: number // percentage
  avgOrderFrequency: string // 'daily' | 'weekly' | 'monthly'
  totalProductsOrdered: number
  suggestedCategories: { id: number; name: string; reason: string }[]
}
```

---

## UI/UX Recommendations

### 1. Recommendation Badges

Show visual badges on product cards:

```tsx
<ProductCard>
  {product.badges.includes("trending") && (
    <Badge variant="destructive">🔥 Trending</Badge>
  )}
  {product.badges.includes("reorder") && (
    <Badge variant="secondary">↻ Reorder</Badge>
  )}
  {product.badges.includes("new") && <Badge variant="default">✨ New</Badge>}
  {product.badges.includes("popular") && (
    <Badge variant="outline">⭐ Popular</Badge>
  )}
</ProductCard>
```

### 2. Sorting Options

```tsx
<Select defaultValue="recommended">
  <SelectItem value="recommended">
    <Sparkles className="mr-2 h-4 w-4" />
    Recommended for You
  </SelectItem>
  <SelectItem value="trending">
    <TrendingUp className="mr-2 h-4 w-4" />
    Trending Now
  </SelectItem>
  <SelectItem value="reorder">
    <RefreshCw className="mr-2 h-4 w-4" />
    Your Reorders
  </SelectItem>
  <SelectItem value="new">
    <Clock className="mr-2 h-4 w-4" />
    New Arrivals
  </SelectItem>
  <SelectItem value="name">Name</SelectItem>
  <SelectItem value="price">Price</SelectItem>
  <SelectItem value="quantity">Stock</SelectItem>
</Select>
```

### 3. "Why Recommended" Tooltip

```tsx
<TooltipProvider>
  <Tooltip>
    <TooltipTrigger>
      <InfoIcon className="h-4 w-4 text-muted-foreground" />
    </TooltipTrigger>
    <TooltipContent>
      <p className="font-medium">Why we recommend this:</p>
      <ul className="text-sm">
        {product.reasons.map((reason) => (
          <li key={reason}>• {reason}</li>
        ))}
      </ul>
    </TooltipContent>
  </Tooltip>
</TooltipProvider>
```

---

## Performance Considerations

### Caching Strategy

```typescript
// Cache recommendations per seller-warehouse combo
const cacheKey = `recommendations:${sellerId}:${warehouseId}`
const cacheTTL = 300 // 5 minutes

// Use Redis or unstable_cache
const cached = await redis.get(cacheKey)
if (cached) return JSON.parse(cached)

const recommendations = await computeRecommendations(...)
await redis.setex(cacheKey, cacheTTL, JSON.stringify(recommendations))
```

### Background Processing

For expensive computations:

```typescript
// Compute seller preferences daily via cron job
// src/workers/compute-seller-preferences.ts

export async function computeAllSellerPreferences() {
  const sellers = await db.user.findMany({
    where: {
      userRoles: { some: { role: { name: { contains: "seller" } } } },
    },
  })

  for (const seller of sellers) {
    await computeSellerPreferences(seller.id)
  }
}
```

---

## Success Metrics

Track these KPIs to measure recommendation effectiveness:

1. **Click-through Rate (CTR)**: % of recommended products clicked
2. **Conversion Rate**: % of clicked products that get ordered
3. **Recommendation Diversity**: Ensure not showing same products repeatedly
4. **User Engagement**: Time on page, scroll depth
5. **Order Value Impact**: Compare avg order value with/without recommendations

---

## Implementation Priority

| Phase | Feature                  | Effort | Impact |
| ----- | ------------------------ | ------ | ------ |
| 1     | Personal History Scoring | Medium | High   |
| 2     | Trending Products        | Low    | High   |
| 3     | Category Affinity UI     | Low    | Medium |
| 4     | Similar Sellers          | High   | Medium |
| 5     | View Tracking            | Medium | Medium |
| 6     | Feedback Loop            | Medium | High   |

---

## Quick Win: Start Simple

If you want to start immediately without major changes:

```typescript
// Simple recommendation based on existing data
export async function getSimpleRecommendations(
  sellerId: string,
  warehouseId: number
) {
  // 1. Get seller's recent order categories
  const recentCategories = await db.order.findMany({
    where: { sellerId },
    take: 20,
    orderBy: { createdAt: "desc" },
    select: {
      orderItems: {
        select: {
          productVariantAssignment: {
            select: { product: { select: { categoryId: true } } },
          },
        },
      },
    },
  })

  const categoryIds = [
    ...new Set(
      recentCategories.flatMap((o) =>
        o.orderItems.map((i) => i.productVariantAssignment.product.categoryId)
      )
    ),
  ]

  // 2. Get products in those categories with high engagement
  const recommended = await db.product.findMany({
    where: {
      categoryId: { in: categoryIds },
      // ... visibility filters
    },
    orderBy: [{ reactions: { _count: "desc" } }, { createdAt: "desc" }],
    take: 20,
  })

  return recommended
}
```

---

## Conclusion

This recommendation system transforms the seller inventory from a simple catalog into an intelligent, personalized shopping experience. By combining personal history, market trends, and collaborative filtering, we can significantly improve:

- **Seller satisfaction**: Easier to find relevant products
- **Order frequency**: Better product discovery leads to more orders
- **Platform revenue**: Higher conversion rates
- **Product distribution**: Better visibility for all products

Start with Phase 1 (Personal History + Trending) for immediate impact, then iterate based on data.
