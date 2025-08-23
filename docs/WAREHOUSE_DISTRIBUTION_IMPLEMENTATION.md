# Warehouse Distribution Implementation Guide

## Overview

This document provides a comprehensive guide for implementing the **Warehouse Distribution** phase in our e-commerce platform. This is Phase 5 of the product workflow, where stock moves from Main Stock to individual Warehouses through QR code scanning.

## Table of Contents
1. [Business Context](#business-context)
2. [Database Schema Analysis](#database-schema-analysis)
3. [Implementation Process](#implementation-process)
4. [API Endpoints Design](#api-endpoints-design)
5. [Frontend Implementation](#frontend-implementation)
6. [Business Logic Flow](#business-logic-flow)
7. [Error Handling](#error-handling)
8. [Testing Strategy](#testing-strategy)

## Business Context

### Current State
- Products have been created digitally with variants
- QR codes have been generated and printed
- Physical products have been labeled with QR codes
- Stock has been received into Main Stock via QR scanning (Purchase Operation)
- **Main Stock contains products ready for distribution**

### Goal
Transfer stock from centralized Main Stock to distributed Warehouses to optimize:
- **Delivery costs** (local fulfillment)
- **Order fulfillment speed** (proximity to customers)
- **Regional demand** (stock where needed most)

### Key Requirements
- **QR Code Driven**: All transfers must be triggered by QR code scanning
- **Real-time Updates**: Immediate stock level changes
- **Complete Audit Trail**: Track who, what, when, where
- **Atomic Operations**: Ensure data consistency
- **Physical Verification**: Barcode scanning confirms physical movement

## Database Schema Analysis

### Core Models for Warehouse Distribution

#### 1. Stock Management Models
```prisma
// Source: Main Stock (central inventory)
model MainStock {
  id                         Int @id @default(autoincrement())
  productVariantAssignmentId Int // Link to specific product-variant
  quantity                   Int @default(0) // Available quantity
  reservedQuantity           Int @default(0) // Reserved for orders
}

// Destination: Warehouse Stock (distributed inventory)
model WarehouseStock {
  id                         Int @id @default(autoincrement())
  warehouseId                Int // Target warehouse
  productVariantAssignmentId Int // Same product-variant as MainStock
  quantity                   Int @default(0) // Available quantity
  reservedQuantity           Int @default(0) // Reserved for orders
}
```

#### 2. Movement Tracking
```prisma
model StockMovement {
  id                         String @id @default(cuid())
  type                       StockMovementType // TRANSFER
  productVariantAssignmentId Int
  quantity                   Int // How many transferred
  
  // Source location
  fromLocation    StockLocation? // MAIN_STOCK
  fromWarehouseId Int? // null for main stock
  
  // Destination location
  toLocation    StockLocation? // WAREHOUSE
  toWarehouseId Int? // Target warehouse ID
  
  userId    String // Admin performing transfer
  barcodeId String? // QR code scanned
  notes     String? // Optional transfer notes
  createdAt DateTime @default(now())
}
```

#### 3. Barcode Tracking
```prisma
model Barcode {
  id                         String @id @default(cuid())
  barcodeValue               String // QR code value
  productId                  Int
  productVariantAssignmentId Int
  
  // Location tracking
  currentLocation StockLocation @default(MAIN_STOCK)
  warehouseId     Int? // Updated during transfer
  
  trackingType    BarcodeTrackingType @default(STANDARD)
  lastScannedAt   DateTime?
}

// Scan audit trail
model BarcodeScans {
  id        String @id @default(cuid())
  barcodeId String
  scannedBy String // Admin user ID
  scanType  ScanType // INVENTORY_CHECK for transfers
  quantity  Int // Quantity transferred
  scannedAt DateTime @default(now())
}
```

#### 4. Warehouse Management
```prisma
model Warehouse {
  id        Int @id @default(autoincrement())
  name      String
  address   String
  city      String
  managerId String @unique // Warehouse Manager
  isActive  Boolean @default(true)
}
```

## Implementation Process

### Phase 1: Distribution Planning

#### Admin Dashboard Requirements
1. **Stock Overview**
   - Display all products with Main Stock quantities
   - Show current distribution across warehouses
   - Filter by product, category, or variant

2. **Demand Analysis**
   - Historical sales data by city/region
   - Current order patterns
   - Seasonal demand predictions

3. **Transfer Planning Interface**
   - Select products and quantities for transfer
   - Choose target warehouse(s)
   - Preview stock levels after transfer
   - Validate sufficient Main Stock availability

### Phase 2: Transfer Execution

#### QR Code Scanning Process
1. **Admin initiates transfer** in system
2. **Physical QR scanning** confirms transfer
3. **Automatic stock updates** occur
4. **Audit trail creation** for compliance

#### Transfer Workflow
```
1. Admin selects: Product Variant + Quantity + Target Warehouse
2. System validates: MainStock.quantity >= transfer quantity
3. System creates: Pending transfer record
4. Admin scans: QR code(s) for physical verification
5. System executes: Atomic stock movement
6. System updates: All related records
7. System notifies: Warehouse Manager
```

## API Endpoints Design

### 1. Get Available Stock for Transfer
```typescript
GET /api/admin/stock/main
Response: {
  stocks: [
    {
      id: number
      productId: number
      productName: string
      variantName: string
      variantSku: string
      quantity: number
      reservedQuantity: number
      availableForTransfer: number // quantity - reservedQuantity
      productVariantAssignmentId: number
    }
  ]
}
```

### 2. Get Warehouse Information
```typescript
GET /api/admin/warehouses
Response: {
  warehouses: [
    {
      id: number
      name: string
      city: string
      managerName: string
      isActive: boolean
      currentStockCount: number // Total items in warehouse
    }
  ]
}
```

### 3. Plan Transfer
```typescript
POST /api/admin/transfers/plan
Body: {
  transfers: [
    {
      productVariantAssignmentId: number
      quantity: number
      warehouseId: number
    }
  ]
  notes?: string
}
Response: {
  transferPlanId: string
  validations: {
    isValid: boolean
    errors: string[]
    warnings: string[]
  }
  preview: {
    totalItems: number
    affectedProducts: number
    targetWarehouses: string[]
  }
}
```

### 4. Execute Transfer (QR Scanning)
```typescript
POST /api/admin/transfers/execute
Body: {
  transferPlanId: string
  barcodeValue: string // Scanned QR code
  quantity: number // How many of this variant
  warehouseId: number
  notes?: string
}
Response: {
  success: boolean
  transferId: string
  stockMovementId: string
  updatedStock: {
    mainStock: {
      quantity: number
      reservedQuantity: number
    }
    warehouseStock: {
      quantity: number
      reservedQuantity: number
    }
  }
  message: string
}
```

### 5. Get Transfer History
```typescript
GET /api/admin/transfers/history
Query: {
  warehouseId?: number
  productId?: number
  dateFrom?: string
  dateTo?: string
  limit?: number
  offset?: number
}
Response: {
  transfers: [
    {
      id: string
      productName: string
      variantName: string
      quantity: number
      fromLocation: "MAIN_STOCK"
      toWarehouse: string
      performedBy: string
      scannedAt: string
      notes?: string
    }
  ]
  total: number
}
```

## Frontend Implementation

### 1. Transfer Planning Page
```
┌─────────────────────────────────────┐
│ Stock Transfer Planning             │
├─────────────────────────────────────┤
│ Main Stock Overview                 │
│ ┌─────────────────────────────────┐ │
│ │ Product A - Red Large    [50]   │ │
│ │ Product A - Blue Medium  [30]   │ │
│ │ Product B - Green Small  [25]   │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Transfer Plan                       │
│ ┌─────────────────────────────────┐ │
│ │ To: Warehouse Casablanca        │ │
│ │ Product A - Red Large: [10]     │ │
│ │ Product B - Green Small: [15]   │ │
│ │ ─────────────────────────────── │ │
│ │ Total Items: 25                 │ │
│ │ [Plan Transfer]                 │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 2. QR Scanning Interface
```
┌─────────────────────────────────────┐
│ Transfer Execution                  │
├─────────────────────────────────────┤
│ Transfer Plan: #TP-2024-001         │
│ Target: Warehouse Casablanca        │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │     📷 QR Code Scanner          │ │
│ │                                 │ │
│ │   [Scan Product QR Code]        │ │
│ │                                 │ │
│ │   Last Scanned:                 │ │
│ │   Product A - Red Large (10)    │ │
│ │   ✅ Transfer Complete           │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Progress: 25/25 items transferred   │
│ [Complete Transfer]                 │
└─────────────────────────────────────┘
```

### 3. Transfer History Dashboard
```
┌─────────────────────────────────────┐
│ Transfer History                    │
├─────────────────────────────────────┤
│ Filters: [Warehouse ▼] [Date ▼]     │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ 2024-08-21 14:30               │ │
│ │ Product A - Red Large          │ │
│ │ Main → Warehouse Casa (10)     │ │
│ │ By: Admin User                 │ │
│ │ ──────────────────────────────│ │
│ │ 2024-08-21 13:15               │ │
│ │ Product B - Green Small        │ │
│ │ Main → Warehouse Rabat (15)    │ │
│ │ By: Admin User                 │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

## Business Logic Flow

### Transfer Execution Algorithm

```typescript
async function executeTransfer(
  barcodeValue: string,
  quantity: number,
  warehouseId: number,
  adminId: string
) {
  return await db.$transaction(async (tx) => {
    // 1. Validate barcode and get product variant
    const barcode = await tx.barcode.findFirst({
      where: { barcodeValue },
      include: { productVariantAssignment: true }
    })
    
    if (!barcode) throw new Error("Invalid QR code")
    
    // 2. Get current Main Stock
    const mainStock = await tx.mainStock.findUnique({
      where: { 
        productVariantAssignmentId: barcode.productVariantAssignmentId 
      }
    })
    
    if (!mainStock || mainStock.quantity < quantity) {
      throw new Error("Insufficient stock in Main Stock")
    }
    
    // 3. Get or create Warehouse Stock
    let warehouseStock = await tx.warehouseStock.findUnique({
      where: {
        warehouseId_productVariantAssignmentId: {
          warehouseId,
          productVariantAssignmentId: barcode.productVariantAssignmentId
        }
      }
    })
    
    if (!warehouseStock) {
      warehouseStock = await tx.warehouseStock.create({
        data: {
          warehouseId,
          productVariantAssignmentId: barcode.productVariantAssignmentId,
          quantity: 0,
          reservedQuantity: 0
        }
      })
    }
    
    // 4. Update stock quantities
    await tx.mainStock.update({
      where: { id: mainStock.id },
      data: { quantity: mainStock.quantity - quantity }
    })
    
    await tx.warehouseStock.update({
      where: { id: warehouseStock.id },
      data: { quantity: warehouseStock.quantity + quantity }
    })
    
    // 5. Create stock movement record
    const stockMovement = await tx.stockMovement.create({
      data: {
        type: "TRANSFER",
        productVariantAssignmentId: barcode.productVariantAssignmentId,
        quantity,
        fromLocation: "MAIN_STOCK",
        fromWarehouseId: null,
        toLocation: "WAREHOUSE",
        toWarehouseId: warehouseId,
        userId: adminId,
        barcodeId: barcode.id,
        notes: `Transfer to warehouse via QR scan`
      }
    })
    
    // 6. Update barcode location
    await tx.barcode.update({
      where: { id: barcode.id },
      data: {
        currentLocation: "WAREHOUSE",
        warehouseId: warehouseId,
        lastScannedAt: new Date()
      }
    })
    
    // 7. Create scan record
    await tx.barcodeScans.create({
      data: {
        barcodeId: barcode.id,
        scannedBy: adminId,
        scanType: "INVENTORY_CHECK",
        quantity,
        scannedAt: new Date()
      }
    })
    
    return {
      stockMovementId: stockMovement.id,
      updatedMainStock: mainStock.quantity - quantity,
      updatedWarehouseStock: warehouseStock.quantity + quantity
    }
  })
}
```

### Validation Rules

1. **Stock Availability**
   ```typescript
   mainStock.quantity >= transferQuantity
   ```

2. **Warehouse Active Status**
   ```typescript
   warehouse.isActive === true
   ```

3. **Barcode Validity**
   ```typescript
   barcode.isActive === true && 
   barcode.currentLocation === "MAIN_STOCK"
   ```

4. **User Permissions**
   ```typescript
   user.roles.includes("ADMIN") && 
   user.permissions.includes("transfer:stock")
   ```

## Error Handling

### Common Error Scenarios

1. **Insufficient Stock**
   ```
   Error: Cannot transfer 50 units. Only 30 available in Main Stock.
   Solution: Reduce transfer quantity or wait for more stock.
   ```

2. **Invalid QR Code**
   ```
   Error: QR code not found or inactive.
   Solution: Verify QR code is printed correctly and product exists.
   ```

3. **Warehouse Inactive**
   ```
   Error: Cannot transfer to inactive warehouse.
   Solution: Activate warehouse or choose different destination.
   ```

4. **Already Transferred**
   ```
   Error: This barcode is already at warehouse location.
   Solution: Scan a different QR code or check current location.
   ```

### Error Recovery

1. **Transaction Rollback**: All database changes are reverted if any step fails
2. **Detailed Logging**: Every error is logged with context for debugging
3. **User Feedback**: Clear error messages guide admin to resolution
4. **Retry Mechanism**: Failed transfers can be retried after fixing issues

## Testing Strategy

### Unit Tests

1. **Stock Calculation Tests**
   ```typescript
   test('should calculate available stock correctly', () => {
     const stock = { quantity: 100, reservedQuantity: 20 }
     expect(getAvailableStock(stock)).toBe(80)
   })
   ```

2. **Transfer Validation Tests**
   ```typescript
   test('should reject transfer when insufficient stock', () => {
     expect(() => validateTransfer(50, 30)).toThrow('Insufficient stock')
   })
   ```

### Integration Tests

1. **Complete Transfer Flow**
   ```typescript
   test('should complete full transfer process', async () => {
     // Setup: Create product, variant, main stock, warehouse
     // Execute: Scan QR code and transfer
     // Verify: Stock levels updated, movement recorded
   })
   ```

2. **Concurrent Transfer Prevention**
   ```typescript
   test('should prevent concurrent transfers of same stock', async () => {
     // Execute: Two simultaneous transfer attempts
     // Verify: Only one succeeds, other fails gracefully
   })
   ```

### End-to-End Tests

1. **Admin Transfer Workflow**
   ```typescript
   test('admin can plan and execute stock transfer', () => {
     cy.visit('/admin/transfers')
     cy.selectProduct('Product A - Red Large')
     cy.selectWarehouse('Warehouse Casablanca')
     cy.inputQuantity(10)
     cy.click('Plan Transfer')
     cy.scanQRCode('QR123456')
     cy.contains('Transfer Complete')
   })
   ```

## Success Metrics

### Operational KPIs

1. **Transfer Accuracy**: 99%+ successful transfers without errors
2. **Stock Sync**: 100% accuracy between physical and digital inventory
3. **Process Time**: Average 2 minutes per product variant transfer
4. **Error Rate**: <1% failed transfers requiring manual intervention

### Business Benefits

1. **Reduced Delivery Costs**: Local fulfillment saves 30-50% on shipping
2. **Faster Order Processing**: Warehouse proximity reduces delivery time
3. **Improved Stock Utilization**: Right products in right locations
4. **Enhanced Customer Experience**: Faster delivery, lower costs

## Implementation Checklist

### Phase 1: Planning Interface ✅
- [ ] Main Stock overview dashboard
- [ ] Warehouse selection interface
- [ ] Transfer quantity input validation
- [ ] Transfer plan preview and confirmation

### Phase 2: QR Scanning ✅
- [ ] QR code scanner integration
- [ ] Barcode validation logic
- [ ] Real-time transfer execution
- [ ] Progress tracking interface

### Phase 3: Stock Updates ✅
- [ ] Atomic transaction implementation
- [ ] MainStock quantity updates
- [ ] WarehouseStock creation/updates
- [ ] StockMovement audit trail

### Phase 4: Notifications ✅
- [ ] Warehouse Manager notifications
- [ ] Transfer completion confirmations
- [ ] Error alerts and escalation
- [ ] Daily/weekly transfer reports

### Phase 5: Monitoring ✅
- [ ] Transfer history dashboard
- [ ] Stock level monitoring
- [ ] Performance metrics tracking
- [ ] Error rate monitoring

This implementation ensures complete traceability, maintains data integrity, and provides the foundation for efficient warehouse-based order fulfillment in subsequent phases of the workflow.
