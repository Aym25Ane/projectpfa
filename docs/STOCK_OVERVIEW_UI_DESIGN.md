# Stock Overview UI Design

## Design Philosophy

The stock overview system is designed with performance and usability in mind:
- **Card-based layout** for quick scanning of products
- **Dialog-based details** for on-demand information loading
- **Separate pages** for different stock types (Main vs Warehouse)
- **Progressive data loading** to maintain responsiveness

## Page 1: Main Stock Overview

### Layout Structure
```
┌─────────────────────────────────────────────────────────────┐
│ Main Stock Dashboard                                         │
├─────────────────────────────────────────────────────────────┤
│ 📊 Statistics Cards                                          │
│ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌───────────┐│
│ │Total Items  │ │Low Stock    │ │Out of Stock │ │Total Value││
│ │    2,547    │ │     23      │ │      8      │ │  $45,230  ││
│ │    📦       │ │     ⚠️      │ │     ❌      │ │     💰    ││
│ └─────────────┘ └─────────────┘ └─────────────┘ └───────────┘│
├─────────────────────────────────────────────────────────────┤
│ 🔍 Search & Filters                                          │
│ [Search products...] [Category ▼] [Status ▼] [Sort by ▼]    │
├─────────────────────────────────────────────────────────────┤
│ 📦 Products Grid                                             │
│ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌───────────┐│
│ │ Product A   │ │ Product B   │ │ Product C   │ │Product D  ││
│ │ [Image]     │ │ [Image]     │ │ [Image]     │ │[Image]    ││
│ │ 5 Variants  │ │ 3 Variants  │ │ 2 Variants  │ │1 Variant  ││
│ │ 145 Items   │ │ 67 Items    │ │ 0 Items     │ │23 Items   ││
│ │ ✅ In Stock │ │ ⚠️ Low Stock│ │ ❌ No Stock │ │✅ In Stock││
│ │ [View Stock]│ │ [View Stock]│ │ [View Stock]│ │[ViewStock]││
│ └─────────────┘ └─────────────┘ └─────────────┘ └───────────┘│
│                                                             │
│ [Load More Products...] or [Pagination: 1 2 3 ... 15]      │
└─────────────────────────────────────────────────────────────┘
```

### Product Stock Dialog
```
┌─────────────────────────────────────────┐
│ Product A - Main Stock Details          │
├─────────────────────────────────────────┤
│ [Product Image]    Total: 145 items     │
│                    Available: 120 items │
│                    Reserved: 25 items   │
├─────────────────────────────────────────┤
│ 📋 Variants Breakdown                   │
│ ┌─────────────────────────────────────┐ │
│ │ Red - Small     │ 25 │ 5  │ [📤]   │ │
│ │ Red - Medium    │ 30 │ 8  │ [📤]   │ │
│ │ Red - Large     │ 20 │ 3  │ [📤]   │ │
│ │ Blue - Small    │ 15 │ 2  │ [📤]   │ │
│ │ Blue - Medium   │ 35 │ 7  │ [📤]   │ │
│ └─────────────────────────────────────┘ │
│   Variant        │Qty │Res │Transfer   │
├─────────────────────────────────────────┤
│ 📊 Quick Actions                        │
│ [📤 Transfer to Warehouse]              │
│ [📊 View Stock History]                 │
│ [📝 Adjust Stock]                       │
│                                         │
│                           [Close] [✓]   │
└─────────────────────────────────────────┘
```

## Page 2: Warehouse Stock Overview

### Layout Structure
```
┌─────────────────────────────────────────────────────────────┐
│ Warehouse Stock Dashboard                                    │
├─────────────────────────────────────────────────────────────┤
│ 🏢 Warehouse Selection & Stats                              │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Select Warehouse: [Casablanca Warehouse    ▼]          │ │
│ │                                                         │ │
│ │ 📊 Warehouse Statistics                                 │ │
│ │ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────┐ │ │
│ │ │Total Items  │ │Unique Prods │ │Low Stock    │ │Value│ │ │
│ │ │    856      │ │     124     │ │     12      │ │$18K │ │ │
│ │ │    📦       │ │     🎯      │ │     ⚠️      │ │ 💰  │ │ │
│ │ └─────────────┘ └─────────────┘ └─────────────┘ └─────┘ │ │
│ └─────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│ 🔍 Search & Filters                                          │
│ [Search products...] [Category ▼] [Stock Level ▼] [Sort ▼]  │
├─────────────────────────────────────────────────────────────┤
│ 📦 Products in This Warehouse                               │
│ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌───────────┐│
│ │ Product A   │ │ Product B   │ │ Product E   │ │Product F  ││
│ │ [Image]     │ │ [Image]     │ │ [Image]     │ │[Image]    ││
│ │ 3 Variants  │ │ 2 Variants  │ │ 4 Variants  │ │1 Variant  ││
│ │ 45 Items    │ │ 23 Items    │ │ 67 Items    │ │12 Items   ││
│ │ ✅ In Stock │ │ ⚠️ Low Stock│ │ ✅ In Stock │ │⚠️ Low     ││
│ │ [View Stock]│ │ [View Stock]│ │ [View Stock]│ │[ViewStock]││
│ └─────────────┘ └─────────────┘ └─────────────┘ └───────────┘│
│                                                             │
│ 💡 Products not in this warehouse: 89                      │
│ [+ Add Products from Main Stock]                            │
└─────────────────────────────────────────────────────────────┘
```

### Warehouse Product Stock Dialog
```
┌─────────────────────────────────────────┐
│ Product A - Casablanca Warehouse        │
├─────────────────────────────────────────┤
│ [Product Image]    Total: 45 items      │
│                    Available: 38 items  │
│                    Reserved: 7 items    │
├─────────────────────────────────────────┤
│ 📋 Variants in This Warehouse           │
│ ┌─────────────────────────────────────┐ │
│ │ Red - Small     │ 12 │ 2  │ [🚚]   │ │
│ │ Red - Medium    │ 15 │ 3  │ [🚚]   │ │
│ │ Blue - Medium   │ 18 │ 2  │ [🚚]   │ │
│ └─────────────────────────────────────┘ │
│   Variant        │Qty │Res │ Ship     │
├─────────────────────────────────────────┤
│ 📊 Missing Variants (in Main Stock)     │
│ ┌─────────────────────────────────────┐ │
│ │ Red - Large     │ 20 │    │ [📥]   │ │
│ │ Blue - Small    │ 15 │    │ [📥]   │ │
│ └─────────────────────────────────────┘ │
│   Variant        │Main│    │ Import   │
├─────────────────────────────────────────┤
│ 📊 Quick Actions                        │
│ [📥 Request from Main Stock]            │
│ [🚚 Fulfill Orders]                     │
│ [📊 View Transfer History]              │
│                                         │
│                           [Close] [✓]   │
└─────────────────────────────────────────┘
```

## Technical Implementation

### Data Loading Strategy

#### 1. Initial Page Load (Fast)
```typescript
// Main Stock Page
const getMainStockOverview = async () => {
  // Only load summary data
  return {
    statistics: {
      totalItems: number,
      lowStockProducts: number,
      outOfStockProducts: number,
      totalValue: number
    },
    products: [
      {
        id: number,
        name: string,
        image: string,
        variantCount: number,
        totalQuantity: number,
        stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'
      }
    ] // Only basic product info
  }
}
```

#### 2. Dialog Load (On Demand)
```typescript
// When user clicks "View Stock" on a product card
const getProductStockDetails = async (productId: number) => {
  return {
    product: {
      id: number,
      name: string,
      image: string,
      description: string
    },
    mainStock: {
      totalQuantity: number,
      reservedQuantity: number,
      availableQuantity: number
    },
    variants: [
      {
        id: number,
        name: string,
        sku: string,
        quantity: number,
        reservedQuantity: number,
        availableQuantity: number
      }
    ]
  }
}
```

### Component Structure

#### Main Stock Page Components
```
MainStockPage/
├── StockStatistics.tsx        // Statistics cards
├── ProductSearchFilters.tsx   // Search and filters
├── ProductGrid.tsx           // Grid of product cards
├── ProductCard.tsx           // Individual product card
├── ProductStockDialog.tsx    // Stock details dialog
└── TransferToWarehouseDialog.tsx // Transfer functionality
```

#### Warehouse Stock Page Components
```
WarehouseStockPage/
├── WarehouseSelector.tsx     // Warehouse dropdown
├── WarehouseStatistics.tsx   // Warehouse-specific stats
├── ProductSearchFilters.tsx  // Search and filters (reused)
├── WarehouseProductGrid.tsx  // Products in selected warehouse
├── WarehouseProductCard.tsx  // Product card with warehouse context
├── WarehouseStockDialog.tsx  // Warehouse stock details
└── RequestStockDialog.tsx    // Request from main stock
```

## User Experience Enhancements

### 1. Smart Stock Status Indicators
```typescript
const getStockStatus = (quantity: number, threshold: number) => {
  if (quantity === 0) return 'OUT_OF_STOCK'     // ❌ Red
  if (quantity <= threshold) return 'LOW_STOCK'  // ⚠️ Orange
  return 'IN_STOCK'                              // ✅ Green
}
```

### 2. Quick Actions
- **Main Stock**: Transfer to warehouse, adjust stock, view history
- **Warehouse Stock**: Fulfill orders, request more stock, view transfers

### 3. Visual Cues
- **Color coding**: Red (out), Orange (low), Green (good)
- **Icons**: 📦 (stock), ⚠️ (warning), ❌ (empty), 🚚 (shipping)
- **Progress bars**: For stock levels relative to ideal quantity

### 4. Smart Loading
- **Skeleton screens** while loading
- **Progressive enhancement** - show basic info first, details later
- **Caching** for frequently accessed product details

## Navigation & Flow

### Main Stock → Warehouse Transfer Flow
```
1. Main Stock Page
2. Click product card → Stock Dialog opens
3. Click "Transfer to Warehouse" → Transfer Dialog
4. Select warehouse + quantities → Confirm
5. QR Scanning page for physical verification
6. Back to Main Stock (updated quantities)
```

### Warehouse Management Flow
```
1. Warehouse Stock Page
2. Select warehouse from dropdown
3. View products in that warehouse
4. Click product → Warehouse Stock Dialog
5. Actions: Fulfill orders OR Request more stock
6. If requesting: Transfer from Main Stock flow
```

## Performance Considerations

### 1. API Optimization
- **Pagination**: Load 20-50 products per page
- **Search debouncing**: 300ms delay
- **Image optimization**: Thumbnail sizes for cards
- **Caching**: Product data, statistics

### 2. State Management
- **Local state**: Dialog open/close, selected warehouse
- **Global state**: Current user, permissions
- **Server state**: Product data, stock levels (with React Query)

### 3. Real-time Updates
- **WebSocket**: For stock level changes
- **Optimistic updates**: For immediate UI feedback
- **Background sync**: Refresh data periodically

This design provides excellent performance, clear user flows, and room for future enhancements while maintaining the QR code-driven workflow you've established.
