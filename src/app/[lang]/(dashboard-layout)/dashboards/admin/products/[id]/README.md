# Product Detail Page

A comprehensive product detail system built with Next.js 15, featuring image galleries, variant management, stock tracking, and barcode generation.

## Features

### 🖼️ Image Gallery

- **Carousel-based navigation** using Embla Carousel
- **Video support** with custom controls
- **Thumbnail navigation** with visual indicators
- **Modal fullscreen view** for detailed viewing
- **Responsive design** adapts to different screen sizes

### 📊 Product Information Display

- **Comprehensive product details** including description, category, and status
- **Dynamic badge system** for status, category, and pricing information
- **Rich text formatting** for descriptions and specifications
- **Visual hierarchy** with proper typography and spacing

### 💰 Pricing Information

- **Visual pricing display** with cost, margin, and profit calculations
- **Margin percentage visualization** with color-coded indicators
- **Pricing breakdown** showing cost vs selling price
- **Profit margin analysis** with visual progress indicators

### 📦 Stock Overview

- **Real-time stock metrics** with warehouse breakdown
- **Visual progress indicators** for stock levels
- **Reserved stock tracking** with availability calculations
- **Multi-warehouse support** with detailed stock distribution

### 🎨 Variants Table (Color × Size Matrix)

- **Matrix display** showing all color/size combinations
- **Interactive variant selection** for barcode generation
- **Stock information per variant** with availability status
- **Bulk barcode generation** with quantity controls
- **Visual color indicators** with hex code display

### 📋 Barcode Generation & Printing

- **Real barcode creation** using industry-standard libraries (JsBarcode, qrcode-generator)
- **Multiple barcode formats** (EAN-13, UPC-A, Code 128, Code 39, QR codes)
- **PDF generation** for professional printing workflows
- **Direct print preview** with browser integration
- **Configurable print settings** (label size, layout, fonts)
- **Bulk generation** with quantity controls
- **Print-ready output** optimized for label printers

## Printing Workflow

### Step-by-Step Process:

1. **Select Variants** → Choose color/size combinations from the matrix
2. **Set Quantities** → Specify how many barcodes per variant
3. **Choose Format** → Select barcode type (EAN-13 recommended for retail)
4. **Generate Barcodes** → Creates real, scannable barcode data
5. **Print Options:**
   - **📄 Generate PDF** → Downloads print-ready PDF file
   - **🖨️ Print Preview** → Opens browser print dialog
   - **👁️ Preview** → View formatted layout before printing

### Print Settings:

- **Label Dimensions** → Width/height in millimeters
- **Layout Options** → Codes per row, margins, spacing
- **Content Control** → Include/exclude product names and variant info
- **Font Sizing** → Adjustable text size for readability

### Output Formats:

- **PDF Download** → Professional quality for batch printing
- **Browser Print** → Direct printing with standard paper sizes
- **Label-ready** → Optimized for label printers and cut sheets

## Architecture

### Component Structure

```
/[id]/
├── page.tsx                    # Main page component (orchestrator)
├── types.ts                    # TypeScript interfaces
├── _lib/
│   ├── queries.ts             # Data fetching functions
│   └── actions.ts             # Server actions
└── _components/
    ├── index.ts               # Component exports
    ├── product-image-gallery.tsx
    ├── product-info.tsx
    ├── product-pricing.tsx
    ├── product-stock-overview.tsx
    └── product-variants-table.tsx
```

### Data Layer

- **Complex Prisma queries** with nested relations
- **Stock aggregation** across warehouses
- **Caching strategy** using Next.js unstable_cache
- **Type-safe interfaces** matching Prisma schema

### Key Components

#### ProductImageGallery

- Uses Embla Carousel for smooth navigation
- Supports both images and video content
- Modal dialog for fullscreen viewing
- Responsive thumbnail grid

#### ProductVariantsTable

- Matrix display of color × size variants
- Interactive variant selection for barcode generation
- Real-time stock information per variant
- Bulk operations with quantity controls

#### ProductStockOverview

- Aggregated stock metrics across all variants
- Warehouse-specific stock breakdown
- Visual progress indicators for stock levels
- Reserved stock tracking

## Server Actions

### generateProductBarcodes

```typescript
generateProductBarcodes({
  productId: number,
  productVariantId: number,
  quantity: number,
})
```

Generates barcodes for specific product variants with proper validation and error handling.

### updateProductStatus

```typescript
updateProductStatus({
  productId: number,
  status: ProductStatus,
})
```

Updates product status with revalidation of cached data.

## Usage

### Basic Implementation

```tsx
import { ProductImageGallery, ProductVariantsTable } from "./_components"
import { getProductById, getProductStockSummary } from "./_lib/queries"

export default async function ProductPage({ params }) {
  const product = await getProductById(parseInt(params.id))
  const stockSummary = await getProductStockSummary(parseInt(params.id))

  return (
    <div className="space-y-8">
      <ProductImageGallery
        images={product.images}
        video={product.video}
        productName={product.name}
      />
      <ProductVariantsTable product={product} />
    </div>
  )
}
```

### Advanced Customization

Components accept additional props for customization:

- `className` for styling overrides
- Custom event handlers for interactions
- Conditional rendering based on data availability

## Performance Optimizations

### Caching Strategy

- **Server-side caching** using Next.js unstable_cache
- **Revalidation on mutations** with tagged cache invalidation
- **Optimistic updates** for better user experience

### Image Optimization

- **Next.js Image component** for automatic optimization
- **Lazy loading** for better performance
- **Responsive images** with proper sizing

### Code Splitting

- **Component-level exports** for better tree shaking
- **Dynamic imports** where appropriate
- **Server/Client boundary optimization**

## Error Handling

### Client-Side Errors

- **Toast notifications** for user feedback
- **Loading states** during async operations
- **Validation errors** with proper messaging

### Server-Side Errors

- **Proper error boundaries** with fallback UI
- **404 handling** for invalid product IDs
- **Database error recovery** with retry logic

## TypeScript Support

### Comprehensive Type Safety

- **Prisma-generated types** for database entities
- **Extended interfaces** for component props
- **Generic type constraints** for reusability
- **Strict null checks** for optional data

### Key Interfaces

```typescript
interface ProductDetailData extends Product {
  category: Category
  productVariantAssignments: Array</* complex nested type */>
}

interface StockSummary {
  totalStock: number
  totalReserved: number
  totalAvailable: number
  // ... more properties
}
```

## Accessibility

### WCAG Compliance

- **Semantic HTML** with proper heading hierarchy
- **Keyboard navigation** for all interactive elements
- **Screen reader support** with ARIA labels
- **Focus management** for modal dialogs

### Visual Accessibility

- **High contrast** color schemes
- **Scalable typography** respecting user preferences
- **Color-blind friendly** visual indicators
- **Reduced motion** support where appropriate

## Future Enhancements

### Planned Features

- **Product analytics integration**
- **Related products display**
- **Inventory forecasting**
- **Bulk variant operations**
- **Advanced filtering options**

### Technical Improvements

- **Real-time stock updates** via WebSocket
- **Enhanced caching strategy** with Redis
- **Image CDN integration** for better performance
- **Advanced error recovery** with retry mechanisms
