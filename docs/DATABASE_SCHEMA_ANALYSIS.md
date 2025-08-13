# Database Schema Analysis & Product Workflow Documentation

## Table of Contents
1. [Overview](#overview)
2. [Core Architecture](#core-architecture)
3. [Product Lifecycle & Workflow](#product-lifecycle--workflow)
4. [User Roles & Permissions](#user-roles--permissions)
5. [Stock Management System](#stock-management-system)
6. [Variant Management](#variant-management)
7. [Warehouse Operations](#warehouse-operations)
8. [Order & Sales Management](#order--sales-management)
9. [Barcode & Tracking System](#barcode--tracking-system)
10. [Commission System](#commission-system)
11. [Database Schema Details](#database-schema-details)
12. [Business Logic Implementation](#business-logic-implementation)
13. [API Design Considerations](#api-design-considerations)

## Overview

This platform is a comprehensive multi-location e-commerce management system that combines:
- **Dynamic RBAC (Role-Based Access Control)** with both system and custom roles
- **Multi-warehouse stock management** with location-based fulfillment
- **Advanced product variant system** supporting products with and without variants
- **Real-time barcode scanning** for inventory tracking
- **Commission-based affiliate system** with hierarchical seller management
- **City-based delivery fee optimization**

### Key Features
- ✅ **Flexible Product Variants**: Support for color/size, custom, and no-variant products
- ✅ **Multi-Location Stock**: Central main stock + distributed warehouse stock
- ✅ **Real-time Inventory**: Barcode-based stock movements with audit trails
- ✅ **Warehouse Management**: Each warehouse has a manager and multiple sellers
- ✅ **Smart Fulfillment**: Orders fulfilled from optimal location based on delivery fees
- ✅ **Reusable Variants**: Product variants can be shared across multiple products
- ✅ **Commission Tracking**: Automated commission calculation for affiliates

## Core Architecture

### System Design Principles
1. **Separation of Concerns**: Clear distinction between product definition, variant management, and stock tracking
2. **Location-Aware**: All stock operations consider location (main stock vs warehouse)
3. **Audit Trail**: Complete tracking of all stock movements with timestamps and user attribution
4. **Flexibility**: Support for products with variants, without variants, and mixed scenarios
5. **Scalability**: Many-to-many relationships allow for efficient data reuse

### Database Design Patterns
- **Many-to-Many with Junction Tables**: Products ↔ Variants, Users ↔ Roles
- **Location-Based Partitioning**: Stock split between MainStock and WarehouseStock
- **Audit Trail Pattern**: StockMovement table tracks all inventory changes
- **Soft Delete Pattern**: `isActive` flags instead of hard deletions
- **Hierarchical Data**: User affiliations and warehouse seller assignments

## Product Lifecycle & Workflow

### Phase 1: Product Creation (No Stock)
```
Admin → Creates Product → Defines Variants → Generates Barcodes
```

**Process:**
1. **Product Definition**
   - Admin creates product with basic information (name, code, prices, category)
   - Product starts with `status: DRAFT` and no stock
   - Variant type is set (`COLOR_SIZE`, `CUSTOM`, or `NONE`)

2. **Variant Assignment**
   - Admin selects existing variants OR creates new ones
   - Variants are reusable across multiple products
   - Junction table `ProductVariantAssignment` links products to variants
   - Products without variants get a default "No Variant" entry

3. **Barcode Generation**
   - Admin generates barcodes for each variant in desired quantities
   - Barcodes are printed but not yet associated with physical stock
   - Each barcode tracks its current location and status

### Phase 2: Stock Receiving from Provider
```
Provider Delivers → Admin Scans Barcodes → Stock Added to Main Stock
```

**Process:**
1. **Physical Receipt**
   - Provider delivers products to admin location
   - Admin scans each barcode as items are received

2. **Automatic Stock Addition**
   - Scanning creates `StockMovement` record with type `PURCHASE`
   - Stock is added to `MainStock` for the scanned variant
   - Barcode location updated to `MAIN_STOCK`
   - Purchase record links to the scan for audit trail

### Phase 3: Warehouse Distribution
```
Admin → Transfers Stock → Warehouse → Ready for Sales
```

**Process:**
1. **Warehouse Setup**
   - Admin creates warehouse in target city
   - Assigns warehouse manager
   - Sets delivery fees for that location

2. **Stock Transfer**
   - Admin scans items to transfer to warehouse
   - Creates `StockMovement` with type `TRANSFER`
   - Stock moved from `MainStock` to `WarehouseStock`
   - Barcode location updated to specific warehouse

3. **Seller Assignment**
   - Warehouse manager approved by admin
   - Multiple sellers assigned to warehouse
   - Sellers can only access their warehouse's stock

### Phase 4: Sales Operations
```
Customer Order → Seller Processes → Stock Fulfillment → Delivery
```

**Process:**
1. **Order Placement**
   - Seller receives customer order
   - System calculates optimal fulfillment location based on delivery fees
   - Stock reserved in chosen location

2. **Stock Fulfillment**
   - Items scanned during packing
   - Creates `StockMovement` with type `SALE`
   - Stock deducted from appropriate location
   - Barcode status updated

3. **Delivery Optimization**
   - System suggests fulfillment location based on lowest delivery fee
   - Local warehouse stock preferred over main stock for cost efficiency

## User Roles & Permissions

### System Roles (Cannot be deleted)
1. **Admin**
   - Full system access
   - Product creation and management
   - Stock purchasing and transfers
   - Warehouse creation and management
   - Delivery fee configuration

2. **Warehouse Manager**
   - Manages one specific warehouse
   - Oversees assigned sellers
   - Local stock management
   - Sales performance tracking

3. **Warehouse Seller**
   - Assigned to specific warehouse
   - Can sell only from warehouse stock
   - Limited access to their location's inventory

4. **Provider**
   - Supplies products to admin
   - Limited access to their product catalog

5. **Delivery Personnel**
   - Handles deliveries from any location
   - Updates delivery status

### Custom Roles
- Admin can create custom roles with specific permission sets
- Roles are assigned through many-to-many relationship
- Users can have multiple roles (TODO: implement)

### Permission System
- Module-based permissions (products, orders, users, etc.)
- Action-based permissions (create, read, update, delete)
- Location-based restrictions for warehouse staff

## Stock Management System

### Multi-Location Architecture
The system maintains stock in two primary locations:

#### 1. Main Stock (Central Inventory)
```sql
model MainStock {
  productVariantId Int
  quantity        Int
  reservedQuantity Int  -- For pending orders
}
```

**Characteristics:**
- Controlled directly by Admin
- Receives stock from providers
- Source for warehouse transfers
- Can fulfill orders when warehouse stock unavailable

#### 2. Warehouse Stock (Distributed Inventory)
```sql
model WarehouseStock {
  warehouseId     Int
  productVariantId Int
  quantity        Int
  reservedQuantity Int  -- For pending orders
}
```

**Characteristics:**
- Managed by Warehouse Manager
- Receives stock from Main Stock
- Primary fulfillment source for local orders
- Reduces delivery costs for customers

### Stock Movement Tracking
All inventory changes are tracked through the `StockMovement` model:

```sql
model StockMovement {
  type            StockMovementType  -- PURCHASE, TRANSFER, SALE, RETURN, ADJUSTMENT
  productVariantId Int
  quantity        Int
  fromLocation    StockLocation?     -- MAIN_STOCK or WAREHOUSE
  fromWarehouseId Int?
  toLocation      StockLocation?
  toWarehouseId   Int?
  userId          String             -- Who performed the action
  barcodeId       String?            -- Which barcode was scanned
}
```

**Movement Types:**
- **PURCHASE**: Provider → Main Stock
- **TRANSFER**: Main Stock → Warehouse
- **SALE**: Any Stock → Customer
- **RETURN**: Customer → Any Stock
- **ADJUSTMENT**: Manual stock corrections

### Stock Reservation System
- `reservedQuantity` field in both MainStock and WarehouseStock
- Reserved when order is placed but not yet fulfilled
- Prevents overselling while order is being processed
- Released when order is fulfilled or cancelled

## Variant Management

### Flexible Variant System
The system supports three types of products:

#### 1. Products with Color/Size Variants
```sql
-- Example: T-Shirt with Red/Large combination
ProductVariant {
  name: "Red - Large"
  sku: "TSHIRT-RED-L"
  colorId: 1        -- Red
  sizeId: 3         -- Large
  customTypeId: null
  customValue: null
}
```

#### 2. Products with Custom Variants
```sql
-- Example: Engraved watch with custom text
ProductVariant {
  name: "Custom Engraving - 'Happy Birthday'"
  sku: "WATCH-ENG-001"
  colorId: null
  sizeId: null
  customTypeId: 1   -- Engraving
  customValue: "Happy Birthday"
}
```

#### 3. Products without Variants
```sql
-- Example: Simple book with no variations
ProductVariant {
  name: "No Variant"
  sku: "BOOK-001"
  colorId: null
  sizeId: null
  customTypeId: null
  customValue: null
}
```

### Reusable Variant Templates
- Variants are created once and can be used by multiple products
- `ProductVariantAssignment` junction table links products to variants
- Reduces data duplication and ensures consistency
- Admin can create new variants on-demand during product variant assignment

### Variant Creation Workflow
1. **Use Existing Variant**: Select from pre-created variant combinations
2. **Create New Variant**: Define new combination if not found
3. **Automatic SKU Generation**: System generates unique SKU for new variants
4. **Cross-Product Usage**: New variant immediately available for other products

## Warehouse Operations

### Warehouse Structure
```sql
model Warehouse {
  name            String
  address         String
  city            String
  managerId       String  @unique  -- One manager per warehouse
  sellers         User[]           -- Multiple sellers per warehouse
}
```

### Manager Responsibilities
- **Stock Management**: Monitor warehouse inventory levels
- **Seller Supervision**: Approve and manage seller assignments
- **Performance Tracking**: Monitor sales metrics for their location
- **Local Operations**: Handle warehouse-specific logistics

### Seller Operations
- **Stock Access**: Can only view/sell from assigned warehouse stock
- **Order Processing**: Process customer orders using warehouse inventory
- **Scanning Operations**: Scan barcodes for sales and stock checks
- **Customer Service**: Handle local customer interactions

### Multi-Seller Coordination
- Multiple sellers can work from the same warehouse
- Real-time stock updates prevent conflicts
- Shared inventory pool with individual seller tracking
- Performance metrics tracked per seller

## Order & Sales Management

### Order Fulfillment Logic
```typescript
// Pseudo-code for order fulfillment decision
function selectFulfillmentLocation(customerCity: string, items: OrderItem[]) {
  // 1. Check if local warehouse has stock
  const localWarehouse = findWarehouseInCity(customerCity)
  if (localWarehouse && hasStock(localWarehouse, items)) {
    return { location: localWarehouse, deliveryFee: getLocalDeliveryFee(customerCity) }
  }
  
  // 2. Find nearest warehouse with stock
  const nearestWarehouse = findNearestWarehouseWithStock(customerCity, items)
  if (nearestWarehouse) {
    return { 
      location: nearestWarehouse, 
      deliveryFee: getInterCityDeliveryFee(customerCity, nearestWarehouse.city) 
    }
  }
  
  // 3. Fulfill from main stock
  return { 
    location: 'MAIN_STOCK', 
    deliveryFee: getMainStockDeliveryFee(customerCity) 
  }
}
```

### Delivery Fee Structure
```sql
model DeliveryFee {
  city        String
  warehouseId Int?      -- If from specific warehouse
  fee         Float
  isDefault   Boolean   -- Default fee for inter-city
}
```

**Fee Calculation Examples:**
- Customer in Fez, warehouse in Fez: 10 DH
- Customer in Fez, warehouse in Casablanca: 40 DH
- Customer in Fez, main stock in Rabat: 50 DH

### Order Processing Workflow
1. **Order Creation**: Seller creates order with customer details
2. **Stock Check**: System verifies availability in optimal location
3. **Reservation**: Stock reserved in chosen location
4. **Fulfillment**: Items scanned and shipped from selected location
5. **Tracking**: Complete audit trail of stock movements
6. **Delivery**: Delivery personnel assigned based on location

## Barcode & Tracking System

### Barcode Lifecycle
```sql
model Barcode {
  barcodeValue     String
  productId        Int
  productVariantId Int?
  currentLocation  StockLocation  -- MAIN_STOCK or WAREHOUSE
  warehouseId      Int?           -- If in warehouse
  isActive         Boolean
  printedAt        DateTime?
  lastScannedAt    DateTime?
}
```

### Scanning Operations
1. **Generation**: Barcodes created for variants in desired quantities
2. **Printing**: Physical barcodes printed for attachment to products
3. **Receiving**: Scanned when products arrive from provider
4. **Transfer**: Scanned during warehouse transfers
5. **Sales**: Scanned during order fulfillment
6. **Inventory**: Scanned during stock checks

### Tracking Capabilities
- **Real-time Location**: Know exact location of each item
- **Movement History**: Complete audit trail through `BarcodeScans`
- **User Attribution**: Track who performed each scan
- **Timestamp Precision**: Exact timing of all operations
- **Error Detection**: Identify discrepancies between expected and actual stock

## Commission System

### Affiliate Structure
```sql
-- User can be affiliate with multiple sellers under them
User {
  affiliateId: String?     -- Points to their affiliate
  sellers: User[]          -- Users they manage
  commissionRate: Float?   -- Their commission percentage
}
```

### Commission Calculation
```sql
model Commission {
  orderId     Int
  affiliateId String  -- Who earned commission
  sellerId    String  -- Who made the sale
  amount      Float   -- Commission amount
  rate        Float   -- Rate applied
  status      CommissionStatus
}
```

**Commission Flow:**
1. Seller completes order
2. System identifies seller's affiliate
3. Commission calculated based on affiliate's rate
4. Commission record created with PENDING status
5. Admin reviews and approves for payment

### Multi-Level Structure
- **Level 1**: Direct sellers under affiliate
- **Level 2**: Sub-affiliates under main affiliate (future feature)
- **Warehouse Integration**: Warehouse sellers can also be part of affiliate network

## Database Schema Details

### Core Models Overview

| Model | Purpose | Key Relationships |
|-------|---------|------------------|
| `User` | Authentication & role management | → UserRole, Warehouse, Commission |
| `Product` | Product catalog | → Category, ProductVariantAssignment |
| `ProductVariant` | Reusable variant definitions | → ColorVariant, SizeVariant, CustomVariantType |
| `ProductVariantAssignment` | Product-Variant junction | Product ↔ ProductVariant |
| `Warehouse` | Physical store locations | → User (manager), WarehouseStock |
| `MainStock` | Central inventory | → ProductVariant |
| `WarehouseStock` | Distributed inventory | → Warehouse, ProductVariant |
| `StockMovement` | Inventory audit trail | → All stock operations |
| `Barcode` | Physical item tracking | → Product, ProductVariant, Warehouse |
| `Order` | Customer orders | → OrderItem, Warehouse (fulfillment) |

### Key Indexes and Constraints

```sql
-- Performance indexes
@@index([userId]) on UserRoleUpdate
@@unique([email]) on User
@@unique([productId, productVariantId]) on ProductVariantAssignment
@@unique([warehouseId, productVariantId]) on WarehouseStock
@@unique([productVariantId]) on MainStock
@@unique([city, warehouseId]) on DeliveryFee

-- Business rule constraints
@@unique([colorId, sizeId]) on ProductVariant -- For color/size variants
@@unique([customTypeId, customValue]) on ProductVariant -- For custom variants
@@unique([managerId]) on Warehouse -- One manager per warehouse
```

### Data Integrity Rules

1. **Variant Uniqueness**: No duplicate variant combinations
2. **Stock Consistency**: Stock movements must balance
3. **Location Tracking**: Barcodes must have valid location
4. **User Assignments**: Sellers can only be assigned to one warehouse
5. **Manager Uniqueness**: Each warehouse has exactly one manager

## Business Logic Implementation

### Stock Operations
```typescript
// Example stock transfer logic
async function transferStock(
  productVariantId: number,
  quantity: number,
  fromWarehouseId: number | null, // null = main stock
  toWarehouseId: number,
  userId: string
) {
  // 1. Validate sufficient stock at source
  const sourceStock = fromWarehouseId 
    ? await getWarehouseStock(fromWarehouseId, productVariantId)
    : await getMainStock(productVariantId)
  
  if (sourceStock.quantity < quantity) {
    throw new Error('Insufficient stock')
  }
  
  // 2. Create stock movement record
  await createStockMovement({
    type: 'TRANSFER',
    productVariantId,
    quantity,
    fromLocation: fromWarehouseId ? 'WAREHOUSE' : 'MAIN_STOCK',
    fromWarehouseId,
    toLocation: 'WAREHOUSE',
    toWarehouseId,
    userId
  })
  
  // 3. Update stock levels
  await updateStockLevels(fromWarehouseId, toWarehouseId, productVariantId, quantity)
  
  // 4. Update barcode locations (if scanning involved)
  await updateBarcodeLocations(productVariantId, quantity, toWarehouseId)
}
```

### Order Fulfillment
```typescript
async function fulfillOrder(orderId: number) {
  const order = await getOrderWithItems(orderId)
  
  // 1. Determine optimal fulfillment location
  const fulfillmentPlan = await calculateOptimalFulfillment(order)
  
  // 2. Reserve stock
  await reserveStock(fulfillmentPlan)
  
  // 3. Create stock movements for each item
  for (const item of order.items) {
    await createStockMovement({
      type: 'SALE',
      productVariantId: item.productVariantId,
      quantity: item.quantity,
      fromLocation: fulfillmentPlan.location.type,
      fromWarehouseId: fulfillmentPlan.location.warehouseId,
      orderId: order.id,
      userId: order.sellerId
    })
  }
  
  // 4. Update order with fulfillment location
  await updateOrder(orderId, {
    fulfillmentWarehouseId: fulfillmentPlan.location.warehouseId,
    deliveryFee: fulfillmentPlan.deliveryFee,
    status: 'PROCESSING'
  })
}
```

### Commission Calculation
```typescript
async function calculateCommission(orderId: number) {
  const order = await getOrderWithSeller(orderId)
  const seller = order.seller
  
  if (seller.affiliateId) {
    const affiliate = await getUser(seller.affiliateId)
    
    if (affiliate.commissionRate) {
      const commissionAmount = order.totalPrice * (affiliate.commissionRate / 100)
      
      await createCommission({
        orderId: order.id,
        affiliateId: affiliate.id,
        sellerId: seller.id,
        amount: commissionAmount,
        rate: affiliate.commissionRate,
        status: 'PENDING'
      })
    }
  }
}
```

## API Design Considerations

### RESTful Endpoints Structure
```
/api/products
  GET    /              # List products
  POST   /              # Create product
  GET    /:id           # Get product details
  PUT    /:id           # Update product
  DELETE /:id           # Delete product
  
  /variants
    GET    /            # List available variants
    POST   /            # Create new variant
    GET    /:id         # Get variant details
    PUT    /:id         # Update variant
    DELETE /:id         # Delete variant
  
  /:id/variants
    GET    /            # Get product's assigned variants
    POST   /            # Assign variant to product
    DELETE /:variantId  # Remove variant from product

/api/warehouses
  GET    /              # List warehouses
  POST   /              # Create warehouse
  GET    /:id           # Get warehouse details
  PUT    /:id           # Update warehouse
  DELETE /:id           # Delete warehouse
  
  /:id/stock
    GET    /            # Get warehouse stock levels
    POST   /transfer    # Transfer stock to/from warehouse
    GET    /movements   # Get stock movement history

/api/orders
  GET    /              # List orders
  POST   /              # Create order
  GET    /:id           # Get order details
  PUT    /:id           # Update order
  
  /:id/fulfill
    POST   /            # Process order fulfillment

/api/barcodes
  POST   /generate      # Generate barcodes
  POST   /scan          # Record barcode scan
  GET    /:id/history   # Get scan history

/api/stock
  GET    /movements     # Stock movement audit trail
  POST   /adjust        # Manual stock adjustment
  GET    /levels        # Current stock levels
```

### GraphQL Schema Considerations
For complex queries involving multiple related entities, consider GraphQL:

```graphql
type Product {
  id: ID!
  name: String!
  variants: [ProductVariant!]!
  mainStock: StockLevel
  warehouseStock: [WarehouseStockLevel!]!
  totalStock: Int!
}

type Query {
  productWithStock(id: ID!): Product
  warehouseInventory(warehouseId: ID!): [WarehouseStockLevel!]!
  stockMovements(filter: StockMovementFilter): [StockMovement!]!
}
```

### Real-time Updates
Consider WebSocket connections for:
- **Stock Level Changes**: Notify relevant users of inventory updates
- **Order Status Updates**: Real-time order processing notifications
- **Barcode Scans**: Live inventory tracking for warehouse staff

### Caching Strategy
- **Product Catalog**: Cache frequently accessed product information
- **Stock Levels**: Cache with short TTL, invalidate on movements
- **User Permissions**: Cache role-based permissions
- **Delivery Fees**: Cache location-based delivery calculations

## Security Considerations

### Access Control
- **Role-Based Permissions**: Enforce role permissions at API level
- **Location-Based Access**: Warehouse staff can only access their location's data
- **Data Isolation**: Ensure sellers can't access other warehouses' information

### Audit Trail
- **User Actions**: Log all significant operations with user attribution
- **Stock Movements**: Complete tracking of inventory changes
- **Permission Changes**: Track role assignments and modifications

### Data Validation
- **Stock Consistency**: Validate stock movements don't create negative inventory
- **Business Rules**: Enforce constraints like unique warehouse managers
- **Input Sanitization**: Validate all user inputs, especially barcode values

## Performance Optimization

### Database Optimization
- **Proper Indexing**: Index frequently queried fields (user IDs, product IDs, timestamps)
- **Query Optimization**: Use appropriate joins and avoid N+1 queries
- **Connection Pooling**: Manage database connections efficiently

### Caching Layers
- **Application Cache**: Cache frequently accessed data
- **Query Result Cache**: Cache expensive aggregation queries
- **CDN**: Cache static assets and product images

### Monitoring & Analytics
- **Performance Metrics**: Track API response times and database query performance
- **Business Metrics**: Monitor stock levels, order fulfillment times, commission accuracy
- **Error Tracking**: Comprehensive error logging and alerting

---

*This documentation serves as the comprehensive guide for understanding and implementing the multi-location e-commerce platform. It should be updated as the system evolves and new features are added.*
