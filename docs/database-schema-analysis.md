# Database Schema Analysis & Product Workflow Documentation

## Table of Contents

1. [Overview](#overview)
2. [Schema Architecture](#schema-architecture)
3. [Product Workflow](#product-workflow)
4. [Stock Management System](#stock-management-system)
5. [User Roles & Permissions](#user-roles--permissions)
6. [Warehouse Management](#warehouse-management)
7. [Variant System](#variant-system)
8. [Order & Commission Flow](#order--commission-flow)
9. [Data Models Reference](#data-models-reference)

## Overview

This platform is a comprehensive e-commerce system that combines:

- **Dynamic RBAC** (Role-Based Access Control) with system and custom roles
- **Multi-location stock management** across warehouses
- **Flexible product variant system** supporting products with or without variants
- **Commission tracking** for affiliates and warehouse recruitment
- **Barcode-based inventory tracking** with complete audit trails
- **City-based delivery fee management**

### Key Principles

- **Reusable Components**: Product variants can be shared across multiple products
- **Location Flexibility**: Sellers can access stock from any warehouse
- **Commission Tracking**: Track which warehouse recruited sellers for future commissions
- **Complete Audit Trail**: Every stock movement is logged with barcode scanning
- **Scalable Architecture**: Support for unlimited warehouses, products, and variants

## Schema Architecture

### Core Entity Relationships

```
User (RBAC) ←→ Warehouse (Management) ←→ Stock (Inventory)
     ↓                    ↓                     ↓
  Orders ←→ Products ←→ Variants ←→ Barcodes
     ↓         ↓          ↓          ↓
Commission  Purchase  Movement   Scanning
```

### Key Design Decisions

1. **Many-to-Many Product-Variant Relationship**

   - Products can have multiple variants
   - Variants can be used by multiple products
   - Supports products without variants

2. **Dual Stock System**

   - **Main Stock**: Central inventory controlled by Admin
   - **Warehouse Stock**: Location-specific inventory managed by Warehouse Managers

3. **Flexible User-Warehouse Relationship**

   - Sellers have access to ALL warehouse stocks
   - Track which warehouse invited the seller (for commission purposes)
   - Warehouse Managers have exclusive management of their warehouse

4. **Complete Stock Movement Tracking**
   - Every stock change is logged
   - Barcode scanning drives all movements
   - Source and destination tracking

## Product Workflow

### Phase 1: Product Creation (No Stock)

```
Admin → Creates Product → Assigns Variants → Generates Barcodes
```

- Products created with basic information (name, pricing, description)
- Variants assigned (optional - products can have no variants)
- Barcodes generated in desired quantities
- **No stock added at this stage**

### Phase 2: Stock Receiving from Provider

```
Provider Ships → Admin Receives → Scans Barcodes → Added to Main Stock
```

- Physical products received from provider
- Admin scans each barcode using mobile/scanner
- Automatic addition to Main Stock via StockMovement record
- Complete audit trail of what was received and when

### Phase 3: Warehouse Distribution

```
Admin → Transfers Stock → Scans Barcodes → Updates Warehouse Stock
```

- Admin creates warehouses (physical locations in different cities)
- Stock transferred from Main Stock to specific warehouses
- Barcode scanning drives the transfer process
- Real-time stock level updates

### Phase 4: Sales Operations

```
Seller → Access All Warehouses → Choose Best Source → Create Order
```

- Sellers can view stock from ALL warehouses + Main Stock
- Decision based on:
  - Stock availability
  - Delivery costs
  - Customer location
- Order fulfillment tracked to specific warehouse/main stock

## Stock Management System

### Stock Locations

1. **Main Stock**: Central inventory (unlimited capacity)
2. **Warehouse Stock**: Distributed across multiple physical locations

### Stock Movement Types

- `PURCHASE`: Provider → Main Stock
- `TRANSFER`: Main Stock → Warehouse
- `SALE`: Any Stock → Customer
- `RETURN`: Customer → Stock
- `ADJUSTMENT`: Manual corrections

### Stock Movement Tracking

Every movement creates a `StockMovement` record with:

- Source and destination locations
- Quantity moved
- User who performed the action
- Barcode scanned
- Timestamp and notes
- References to related orders/purchases

### Barcode System

- **Unique identification** for each product variant
- **Location tracking** (current warehouse/main stock)
- **Movement history** via StockMovement records
- **Scan tracking** for audit purposes

## User Roles & Permissions

### System Roles

1. **Admin**

   - Creates products and manages pricing
   - Purchases stock from providers
   - Manages warehouses and stock transfers
   - Sets delivery fees per city
   - Full system access

2. **Warehouse Manager**

   - Manages specific warehouse (one-to-one relationship)
   - Tracks stock levels in their warehouse
   - Can invite sellers (tracked for future commissions)
   - Oversees warehouse operations

3. **Seller**

   - Access to ALL warehouse stocks (not restricted)
   - Can fulfill orders from any location
   - Tracked by "invited by warehouse" for commission purposes
   - Creates and manages customer orders

4. **Provider**

   - Supplies products to Admin
   - Limited access to their product information

5. **Delivery Personnel**
   - Handles deliveries from any location
   - Updates delivery status

### Custom Roles

- Admin can create additional roles with specific permissions
- Dynamic permission assignment
- Module-based permissions (products, orders, users, etc.)

## Warehouse Management

### Warehouse Structure

```sql
Warehouse {
  id: Unique identifier
  name: Warehouse name
  address: Physical address
  city: City location (affects delivery fees)
  managerId: One warehouse manager (unique)
  isActive: Enable/disable warehouse
}
```

### Manager Relationship

- **One-to-One**: Each warehouse has exactly one manager
- **Exclusive Management**: Manager controls only their warehouse
- **Full Authority**: Stock management, seller oversight, local operations

### Seller Relationship

- **Global Access**: Sellers can use stock from ANY warehouse
- **Recruitment Tracking**: Track which warehouse invited the seller
- **Commission Preparation**: Foundation for future commission system
- **No Restrictions**: Sellers not limited to specific warehouses

### Stock Distribution Strategy

- **Proximity-Based**: Encourage local fulfillment
- **Cost-Optimized**: Lower delivery fees for local orders
- **Availability-Driven**: Fallback to other locations when local stock unavailable

## Variant System

### Variant Types

1. **Color Variants**: Name + optional hex code
2. **Size Variants**: Name + sort order for logical arrangement
3. **Custom Variants**: Type + custom value (e.g., Material: Cotton)
4. **No Variants**: Products can exist without any variants

### Reusable Variant Templates

```sql
ProductVariant {
  id: Unique identifier
  name: Display name (e.g., "Red - Large")
  sku: Unique SKU code
  colorId, sizeId: For color/size combinations
  customTypeId, customValue: For custom variants
}
```

### Product-Variant Assignment

- **Many-to-Many Relationship**: Products ←→ Variants
- **Reusability**: Same variant used across multiple products
- **Flexibility**: Products can have 0, 1, or many variants
- **Independence**: Variants exist independently of specific products

### Stock Management by Variant

- **Main Stock**: One record per variant
- **Warehouse Stock**: One record per warehouse per variant
- **Reserved Quantity**: Support for pending orders
- **Real-time Updates**: Automatic updates via barcode scanning

## Order & Commission Flow

### Order Creation Process

1. **Seller Selection**: Choose products and quantities
2. **Stock Source Decision**: Select best warehouse/main stock
3. **Delivery Fee Calculation**: Based on customer city and fulfillment location
4. **Order Confirmation**: Lock stock (reserved quantity)
5. **Fulfillment**: Scan barcodes to complete sale

### Commission Structure

1. **Affiliate Commissions**: Affiliates earn from their sellers' sales
2. **Warehouse Recruitment**: Track which warehouse recruited each seller
3. **Future Commission System**: Foundation for warehouse recruitment rewards

### Delivery Fee Logic

```
Customer in City X:
- Fulfilled from City X warehouse → Low delivery fee (e.g., 10 DH)
- Fulfilled from other city → Higher delivery fee (e.g., 40 DH)
- Main stock → Standard inter-city fee
```

## Data Models Reference

### Core Product Models

- `Product`: Basic product information, pricing, categories
- `ProductVariant`: Reusable variant templates (color/size/custom)
- `ProductVariantAssignment`: Many-to-many junction table
- `Category`: Product categorization

### Variant Definition Models

- `ColorVariant`: Color definitions with hex codes
- `SizeVariant`: Size definitions with sort order
- `CustomVariantType`: Custom variant type definitions

### Stock Management Models

- `MainStock`: Central inventory tracking
- `WarehouseStock`: Warehouse-specific inventory
- `StockMovement`: Complete audit trail of all movements
- `Barcode`: Individual barcode tracking with location

### Location & User Models

- `Warehouse`: Physical location management
- `User`: RBAC with warehouse relationships
- `DeliveryFee`: City-based delivery cost management

### Transaction Models

- `Order`: Customer orders with fulfillment tracking
- `OrderItem`: Individual line items
- `Purchase`: Stock acquisition from providers
- `Commission`: Tracking affiliate earnings

### System Models

- `Role`: Dynamic role definitions
- `Permission`: Granular permissions
- `RolePermission`: Role-permission assignments
- `UserRole`: User-role assignments

## Business Logic Highlights

### Stock Movement Automation

- **Barcode Scanning**: Drives all stock movements
- **Automatic Updates**: Real-time stock level adjustments
- **Audit Trail**: Complete history of all movements
- **Error Prevention**: Cannot move stock that doesn't exist

### Multi-Location Flexibility

- **Seller Freedom**: Access to all warehouse stocks
- **Optimal Fulfillment**: Choose best source for each order
- **Cost Optimization**: Minimize delivery fees when possible
- **Stock Availability**: Fallback options when local stock unavailable

### Variant Reusability

- **Efficiency**: Create variants once, use across products
- **Consistency**: Standardized variant definitions
- **Scalability**: Easy to add new products with existing variants
- **Maintenance**: Update variant once, affects all products

### Commission Preparation

- **Recruitment Tracking**: Which warehouse invited each seller
- **Sale Attribution**: Track fulfillment location for each order
- **Future Ready**: Foundation for complex commission structures
- **Audit Ready**: Complete tracking for commission calculations

## Scalability Considerations

### Database Design

- **Normalized Structure**: Minimal data duplication
- **Indexed Keys**: Fast lookups on foreign keys
- **Partitioning Ready**: Can partition by date/location if needed
- **Archive Strategy**: Historical data can be moved to archive tables

### Performance Optimization

- **Cached Queries**: Stock levels can be cached with invalidation
- **Batch Operations**: Bulk barcode scanning support
- **Async Processing**: Stock movements can be queued
- **Read Replicas**: Reporting queries on separate database

### System Growth

- **Unlimited Warehouses**: No artificial limits
- **Unlimited Products**: Scalable product catalog
- **Unlimited Variants**: Reusable variant system
- **Multi-Region**: Can be extended to multiple countries/regions

This schema provides a robust foundation for a complex e-commerce operation with multiple warehouses, flexible product variants, comprehensive stock tracking, and future commission system integration.
