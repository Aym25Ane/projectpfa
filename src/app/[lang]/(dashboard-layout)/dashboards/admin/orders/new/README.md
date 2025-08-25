# Order Creation System

## Overview

A comprehensive 3-step order creation system that follows the warehouse-based order fulfillment model. The system ensures that all order items come from a single warehouse and provides both QR scanning and manual product selection capabilities.

## Page Structure

```
/orders/new/
├── layout.tsx                              # Page metadata and layout
├── page.tsx                                # Main page with step routing
├── types.ts                                # TypeScript interfaces
├── _components/                            # Order-specific components
│   ├── order-creation-progress.tsx         # Step progress indicator
│   ├── warehouse-selection-step.tsx        # Step 1: Warehouse selection
│   ├── product-selection-step.tsx          # Step 2: Product scanning/selection
│   ├── order-qr-scanner.tsx               # QR code scanner for orders
│   ├── order-product-grid.tsx             # Manual product selection grid
│   ├── order-cart.tsx                     # Shopping cart management
│   ├── customer-info-step.tsx             # Step 3: Customer information
│   └── customer-history.tsx               # Customer order history display
└── _lib/                                   # Business logic
    ├── actions.ts                          # Server actions for order operations
    ├── queries.ts                          # Data fetching functions
    └── validations.ts                      # Zod schemas
```

## Core Functionalities

### Step 1: Warehouse Selection
- **Purpose**: Select the warehouse that will fulfill the order
- **Constraint**: All products must come from the selected warehouse
- **Features**:
  - Visual warehouse cards with manager info and stock counts
  - Only shows warehouses with available stock
  - Automatic progression to Step 2 after selection

### Step 2: Product Selection
- **Purpose**: Add products to the order cart
- **Input Methods**:
  - **QR Scanner**: Handheld scanner support with queue processing
  - **Manual Selection**: Browse and search warehouse products
- **Features**:
  - Real-time stock validation
  - Duplicate item detection (increments quantity)
  - Interactive cart with quantity controls
  - Product filtering by category and search

### Step 3: Customer Information
- **Purpose**: Enter customer details and finalize order
- **Customer Management**:
  - Phone number as unique identifier
  - Customer lookup with order history
  - New customer creation if not found
- **Features**:
  - Customer order history display
  - Delivery fee calculation based on city
  - Order summary with final pricing
  - Form validation and error handling

## Technical Implementation

### Database Schema Compliance
- **Single-Warehouse Constraint**: Enforced at application level
- **Stock Management**: Real-time availability checking
- **Order Items**: Links to warehouse stock records
- **Customer Model**: Uses single `name` field (parsed into first/last)

### Key Components

#### Order Cart Management
```typescript
interface OrderCartItem {
  id: string
  productId: number
  variantAssignmentId: number
  warehouseStockId: number
  productName: string
  variantDetails: string
  productCode: string
  sellingPrice: number
  quantity: number
  availableStock: number
  imageUrl?: string
  addedAt: Date
  addMethod: 'SCANNER' | 'MANUAL'
}
```

#### QR Code Scanning
- Adapted from purchase scanner pattern
- Warehouse-specific validation
- Queue processing for rapid scanning
- Duplicate detection and quantity updates

#### Customer Lookup
- Phone-based customer identification
- Order history with statistics
- New customer creation workflow
- Form pre-population for existing customers

### Server Actions

#### scanQRCodeForOrder
- Validates QR code format
- Checks warehouse stock availability
- Returns order cart item or error

#### addManualOrderItems
- Validates product variant assignments
- Checks stock availability
- Batch processing for multiple items

#### lookupCustomerByPhone
- Searches existing customers
- Returns customer with order history
- Handles new customer scenarios

#### createOrder
- Creates customer record if needed
- Validates all cart items
- Creates order with items
- Updates warehouse stock (reserves quantities)
- Creates stock movement records

### Data Flow

1. **Warehouse Selection**: User selects warehouse → redirects to Step 2
2. **Product Addition**: 
   - QR Scan → validates → adds to cart
   - Manual Selection → search/filter → adds to cart
3. **Customer Processing**:
   - Phone lookup → customer found/new
   - Form completion → delivery fee calculation
   - Order creation → stock reservation → redirect to order details

## User Experience

### Step-by-Step Navigation
- Clear progress indicator
- Breadcrumb navigation
- Step validation and error handling
- Automatic progression where appropriate

### Real-Time Feedback
- Toast notifications for actions
- Loading states for async operations
- Stock availability warnings
- Form validation messages

### Mobile Responsiveness
- Responsive grid layouts
- Touch-friendly controls
- Optimized for handheld scanners
- Sticky cart and summaries

## Integration Points

### Warehouse System
- Warehouse selection with manager info
- Stock availability checking
- Real-time inventory updates

### Delivery Fee System
- City-based delivery pricing
- Warehouse-specific fees
- Automatic fee calculation

### Customer Management
- Phone-based identification
- Order history tracking
- Customer statistics

### Inventory Management
- Stock reservation on order creation
- Movement tracking
- Availability validation

## Error Handling

### Validation Layers
- Client-side form validation
- Server-side data validation
- Database constraint enforcement
- Stock availability checking

### User Feedback
- Clear error messages
- Actionable warnings
- Success confirmations
- Progress indicators

## Security Considerations

### Authentication
- Session-based access control
- User role validation
- Warehouse access permissions

### Data Validation
- Zod schema validation
- SQL injection prevention
- XSS protection
- CSRF protection

## Testing Strategy

### Unit Tests
- Component rendering
- Form validation
- Action handlers
- Utility functions

### Integration Tests
- API endpoint testing
- Database operations
- Workflow completion
- Error scenarios

### End-to-End Tests
- Complete order creation flow
- QR scanning functionality
- Customer lookup process
- Order finalization

## Future Enhancements

### Planned Features
- Payment method selection
- Order scheduling
- Bulk product addition
- Order templates
- Customer notes/preferences
- Delivery tracking integration

### Performance Optimizations
- Product search indexing
- Cached customer lookups
- Optimistic UI updates
- Image optimization

### Analytics Integration
- Order completion tracking
- Scanner usage metrics
- Customer behavior analysis
- Warehouse performance data
