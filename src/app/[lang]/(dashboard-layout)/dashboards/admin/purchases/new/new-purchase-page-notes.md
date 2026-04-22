# New Purchase Page - README

## Overview

The New Purchase page allows administrators to purchase products through two methods:

1. **QR Code Scanning**: Using handheld barcode scanners to scan QR codes generated for product variants
2. **Manual Selection**: Browsing and manually selecting products with their variants from the database

This page implements a flexible purchasing system where each scan or manual selection automatically adds products to a purchase cart, and upon completion, creates purchase records and updates main stock quantities.

## Page Structure

```
/purchases/new/
├── page.tsx                 # Main page component
├── types.ts                 # TypeScript types and interfaces
├── _components/            # UI components
│   ├── qr-scanner-input.tsx # Handheld scanner input component
│   ├── manual-product-selector.tsx # Manual product selection
│   ├── purchase-cart.tsx   # Shopping cart for selected items
│   ├── purchase-summary.tsx # Summary and confirmation
│   └── scan-history.tsx    # History of successful scans/selections
├── _lib/                   # Business logic
│   ├── actions.ts          # Server actions
│   ├── queries.ts          # Data fetching functions
│   └── validations.ts      # Zod schemas
└── new-purchase-page-notes.md # This file
```

## Page Layout and Functionality

### 1. Header Section

- **Page Title**: "New Purchase"
- **Breadcrumb Navigation**: Dashboard → Purchases → New Purchase
- **Purchase Mode Toggle**: Switch between "Scanner Mode" and "Manual Mode"
- **Status Indicator**: Shows current mode and processing status

### 2. Main Content Layout (Two-Column)

#### Left Column: Input Methods Section

##### Scanner Mode:

- **QR Scanner Input Component**:

  - Text input field for handheld scanner input
  - Auto-focus and auto-submit on complete scan
  - Visual feedback for successful/failed scans
  - Manual input field for typing QR codes
  - Scan count indicator
  - Clear input button

- **Scanner Controls**:
  - Input field label and instructions
  - Scanner connection status indicator
  - Input validation feedback
  - Recent scans quick access

##### Manual Mode:

- **Product Search and Filter**:

  - Product name search input
  - Category filter dropdown
  - Provider filter dropdown
  - Product status filter (Available/Draft)
  - Variant type filter (Color/Size, Custom, None)

- **Product List Display**:

  - Paginated product grid/list
  - Product cards with images
  - Product name, code, and basic info
  - Quick actions (View Variants, Add to Cart)
  - Sort options (Name, Code, Date, Price)

- **Variant Selection Modal**:
  - Product details header
  - Available variants list/grid
  - Variant details (Color, Size, SKU)
  - Quantity input per variant
  - Bulk add options
  - Current stock status indicator

#### Right Column: Purchase Cart Section

- **Cart Header**:

  - Total items count
  - Total value calculation
  - Clear all button
  - Provider filter/grouping options

- **Cart Items Table**:

  - Product image thumbnail
  - Product name and variant details (color/size)
  - SKU/Product code
  - Quantity (with +/- controls for multiple scans of same item)
  - Unit buy price
  - Line total
  - Remove item action

- **Cart Footer**:
  - Subtotal calculation
  - Provider breakdown (if multiple providers)
  - Purchase button (disabled when cart is empty)
  - Save as draft option

### 3. Bottom Section: Activity Feed

- **Recent Activity History**:
  - Timestamp of each scan/selection
  - Product details and method used (Scanner/Manual)
  - Success/Error status
  - Duplicate scan warnings
  - Invalid QR code alerts
  - Manual selection confirmations

## Core Functionalities

### 1. Handheld Scanner Integration

#### Scanner Input Flow:

1. **Scanner Connection**: Handheld scanner acts as keyboard input device
2. **Code Reception**: Scanner input captured in focused text field
3. **Auto-Processing**: Automatic submission when complete code detected
4. **Code Validation**: Verify QR code format and structure
5. **Product Lookup**: Query database for product variant assignment
6. **Duplicate Check**: Prevent duplicate additions (or increment quantity)
7. **Cart Addition**: Add item to purchase cart with visual feedback
8. **Audio Feedback**: Success/error sound notifications

#### QR Code Format:

- Format: `{productCode}-{variantId}-{assignmentId}`
- Example: `SHIRT001-123-456`
- Contains: Product code, variant ID, and assignment ID

### 2. Manual Product Selection

#### Manual Selection Flow:

1. **Product Search**: Search/filter products by various criteria
2. **Product Browsing**: Navigate through paginated product list
3. **Variant Selection**: Open modal to select specific variants
4. **Quantity Input**: Specify quantity for each selected variant
5. **Validation**: Check product availability and pricing
6. **Cart Addition**: Add selected items to purchase cart
7. **Confirmation**: Visual feedback for successful addition

#### Search and Filter Options:

- **Text Search**: Product name, code, description
- **Category Filter**: Filter by product categories
- **Provider Filter**: Filter by specific providers
- **Status Filter**: Available, Draft, Sold Out
- **Variant Type**: Color/Size, Custom, None
- **Price Range**: Min/Max buy price filtering
- **Date Range**: Recently added products

### 3. Cart Management

#### Cart Operations:

- **Add Item**: From QR scan or manual selection
- **Update Quantity**: Increment/decrement item quantities
- **Remove Item**: Delete individual items from cart
- **Clear Cart**: Remove all items with confirmation
- **Validate Stock**: Check if items are already in stock
- **Calculate Totals**: Real-time price calculations
- **Bulk Operations**: Select multiple items for bulk actions

#### Cart State Management:

- **Local State**: Temporary cart storage before purchase
- **Persistence**: Save cart state in sessionStorage
- **Validation**: Ensure all items are valid before purchase
- **Provider Grouping**: Group items by provider for better organization
- **Method Tracking**: Track how each item was added (Scanner/Manual)

### 4. Purchase Processing

#### Purchase Flow:

1. **Pre-Purchase Validation**:

   - Verify all cart items are valid
   - Check for any stock conflicts
   - Validate provider relationships
   - Confirm pricing accuracy

2. **Batch Creation**:

   - Create `PurchaseBatch` record
   - Link to current admin user
   - Set batch status and metadata

3. **Individual Purchases**:

   - Create `Purchase` record for each cart item
   - Link to product variant assignment
   - Set purchase price and quantities
   - Record provider information

4. **Stock Updates**:

   - Create `StockMovement` records (type: PURCHASE)
   - Update `MainStock` quantities
   - Update `Barcode` current location to MAIN_STOCK
   - Create `BarcodeScans` audit records

5. **Post-Purchase Actions**:
   - Show success confirmation
   - Print purchase receipt option
   - Clear cart and reset scanner
   - Redirect to purchase details

## Technical Implementation

### 1. Types and Interfaces

```typescript
interface ScannedItem {
  id: string
  productId: number
  variantAssignmentId: number
  productName: string
  variantDetails: string
  productCode: string
  buyPrice: number
  quantity: number
  provider: string
  imageUrl?: string
  addedAt: Date
  addMethod: "SCANNER" | "MANUAL"
}

interface PurchaseCart {
  items: ScannedItem[]
  totalItems: number
  totalValue: number
  providers: string[]
}

interface ScanResult {
  success: boolean
  item?: ScannedItem
  error?: string
  isDuplicate?: boolean
}

interface ProductSearchFilters {
  search?: string
  categoryId?: number
  providerId?: string
  status?: ProductStatus
  variantType?: VariantType
  priceMin?: number
  priceMax?: number
  dateFrom?: Date
  dateTo?: Date
}

interface ManualSelectionItem {
  productId: number
  variantAssignmentId: number
  quantity: number
}
```

### 2. Key Components

#### QRScannerInput Component

- **Handheld Scanner Integration**: Text input field for scanner devices
- **Auto-Submit**: Automatic processing when complete code detected
- **Manual Input**: Option to manually type QR codes
- **Input Validation**: Real-time validation feedback
- **Scanner Status**: Connection and ready status indicators

#### ManualProductSelector Component

- **Product Search**: Advanced search and filtering capabilities
- **Product Grid**: Responsive product display with images
- **Variant Modal**: Detailed variant selection interface
- **Quantity Controls**: Input controls for each variant
- **Bulk Selection**: Multi-select capabilities for efficiency

#### PurchaseCart Component

- **Data Table**: Sortable, filterable cart items
- **Quantity Controls**: Inline editing with validation
- **Price Calculations**: Real-time total updates
- **Method Indicators**: Show how each item was added
- **Actions**: Remove, clear, quantity adjustments

#### PurchaseSummary Component

- **Provider Breakdown**: Group items by provider
- **Method Analysis**: Summary by addition method
- **Cost Analysis**: Detailed price breakdown
- **Confirmation Dialog**: Final purchase confirmation
- **Receipt Preview**: Print-ready purchase summary

### 3. Server Actions

#### scanQRCode Action

- **Input**: QR code string
- **Process**: Decode → Validate → Lookup product
- **Output**: Product details or error message

#### searchProducts Action

- **Input**: Search filters and pagination
- **Process**: Query products with filters → Format results
- **Output**: Paginated product list with variants

#### getProductVariants Action

- **Input**: Product ID
- **Process**: Fetch all available variants for product
- **Output**: Product details with variant assignments

#### addManualItems Action

- **Input**: Array of manual selection items
- **Process**: Validate → Lookup details → Format for cart
- **Output**: Formatted cart items

#### processPurchase Action

- **Input**: Cart items array
- **Process**: Validate → Create records → Update stock
- **Output**: Purchase batch ID and summary

#### validateCartItems Action

- **Input**: Cart items
- **Process**: Check validity, pricing, stock conflicts
- **Output**: Validation results and warnings

### 4. Database Operations

#### Purchase Creation Flow:

1. Create `PurchaseBatch` with admin user
2. Create individual `Purchase` records
3. Create `StockMovement` records (PURCHASE type)
4. Update `MainStock` quantities
5. Update `Barcode` locations
6. Create `BarcodeScans` audit trail

## User Experience Features

### 1. Real-time Feedback

- **Visual Indicators**: Success/error states for scans
- **Audio Feedback**: Different sounds for success/error/duplicate
- **Progress Indicators**: Loading states during processing
- **Toast Notifications**: Non-intrusive status messages

### 2. Error Handling

- **Invalid QR Codes**: Clear error messages and suggestions
- **Duplicate Scans**: Option to increment quantity or ignore
- **Scanner Issues**: Input field fallback and troubleshooting
- **Search Errors**: Graceful handling of search failures
- **Selection Errors**: Validation messages for manual selections
- **Network Errors**: Retry mechanisms and offline indication

### 3. Accessibility

- **Keyboard Navigation**: Full keyboard support
- **Screen Reader**: Proper ARIA labels and descriptions
- **High Contrast**: Support for high contrast themes
- **Focus Management**: Logical tab order and focus indicators

### 4. Performance Optimizations

- **Debounced Scanning**: Prevent multiple rapid scans
- **Debounced Search**: Optimize search input performance
- **Lazy Loading**: Load product images and data on demand
- **Virtual Scrolling**: Handle large product lists efficiently
- **Optimistic Updates**: Immediate UI feedback
- **Background Sync**: Process purchases in background
- **Caching**: Cache frequently accessed product data

## Security Considerations

### 1. Input Validation

- **QR Code Sanitization**: Prevent injection attacks
- **Quantity Limits**: Reasonable quantity constraints
- **Price Validation**: Verify pricing integrity
- **User Authorization**: Admin-only access control

### 2. Audit Trail

- **Scan Logging**: Record all scan attempts
- **User Tracking**: Log which admin performed actions
- **Timestamp Accuracy**: Precise timing for all operations
- **Error Logging**: Detailed error information for debugging

## Future Enhancements

### 1. Advanced Features

- **Bulk Import**: CSV/Excel import for large purchases
- **Mobile App**: Dedicated mobile scanner app
- **Barcode Support**: Support for traditional barcodes
- **Voice Commands**: Voice-controlled scanning
- **Smart Suggestions**: AI-powered product recommendations
- **Batch Processing**: Process multiple purchases simultaneously

### 2. Analytics and Reporting

- **Purchase Analytics**: Trends and patterns
- **Provider Performance**: Track provider reliability
- **Inventory Insights**: Stock level predictions
- **Cost Analysis**: Purchase cost optimization

### 3. Integration Capabilities

- **External Systems**: ERP/WMS integration
- **API Access**: REST API for external tools
- **Webhook Notifications**: Real-time purchase notifications
- **Mobile Notifications**: Push notifications for key events

## Testing Strategy

### 1. Unit Tests

- QR code parsing and validation
- Product search and filtering
- Manual selection validation
- Cart management operations
- Price calculations
- Database operations

### 2. Integration Tests

- End-to-end purchase flow (both methods)
- Scanner integration testing
- Stock update accuracy
- Multi-provider scenarios
- Error handling paths

### 3. User Testing

- Scanner usability and reliability
- Manual selection efficiency
- Cart management user experience
- Search and filter effectiveness
- Error recovery processes
- Performance under load

This purchase page will provide a comprehensive, flexible way for administrators to receive products from providers using both handheld QR scanners and manual selection methods, ensuring accurate inventory management and complete audit trails.
