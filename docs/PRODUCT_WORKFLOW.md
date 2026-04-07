# Product Workflow Documentation

## Overview

This document outlines the complete product lifecycle in our e-commerce platform, from product creation to sales. The workflow is designed around a centralized inventory management system with distributed warehouses and QR code-based tracking.

## Table of Contents

1. [Workflow Overview](#workflow-overview)
2. [Detailed Process Steps](#detailed-process-steps)
3. [Key Principles](#key-principles)
4. [QR Code Strategy](#qr-code-strategy)
5. [Stock Movement Flow](#stock-movement-flow)
6. [User Roles in Workflow](#user-roles-in-workflow)

## Workflow Overview

```
Provider → Product Creation → QR Generation → Physical Labeling → Scanning (Purchase) → Warehouse Distribution → Sales
```

### High-Level Flow

1. **Provider Agreement**: Admin establishes relationship with providers
2. **Digital Product Setup**: Admin creates products and variants (no stock)
3. **QR Code Generation**: Generate QR codes for tracking (no stock assignment)
4. **Physical Production**: Provider manufactures products
5. **QR Code Application**: Admin prints and applies QR codes to physical products
6. **Stock Receiving**: Admin scans QR codes to add products to Main Stock (Purchase Operation)
7. **Warehouse Distribution**: Admin transfers stock from Main Stock to Warehouses
8. **Sales Operations**: Sellers access warehouse stock to fulfill customer orders

## Detailed Process Steps

### Phase 1: Product Creation (Digital Setup)

**Actors**: Admin, Provider
**Location**: System Only
**Stock Impact**: None

1. **Provider Relationship**

   - Admin establishes business relationship with provider
   - Provider agrees to manufacture specific products
   - Pricing negotiations (buy price, quantities, timelines)

2. **Product Digital Creation**

   - Admin creates product record in system
   - Sets product information (name, description, category)
   - Defines pricing structure:
     - `buyPrice`: Cost from provider
     - `sellingPrice`: Standard seller price
     - `posPrice`: Point of sale price for retail transactions
     - `wareHousePrice`: Warehouse-specific pricing
   - **No stock is created at this stage**

3. **Variant Assignment**
   - Admin assigns product variants (color/size combinations)
   - Uses existing variant templates or creates new ones
   - Products can have:
     - Multiple variants (e.g., Red-S, Red-M, Blue-S, Blue-M)
     - Single variant (one size/color)
     - No variants (simple product)

### Phase 2: QR Code Generation (Tracking Preparation)

**Actors**: Admin
**Location**: System Only
**Stock Impact**: None

1. **QR Code Planning**

   - Admin determines quantity needed for each product variant
   - Considers expected demand and production capacity
   - Plans for buffer/extra codes if needed

2. **QR Code Generation**

   - System generates unique QR codes for each product variant
   - **One QR code per physical product unit** (standard retail approach)
   - QR codes contain product variant information for easy scanning
   - Codes stored in database but not yet associated with stock
   - **No stock quantities are assigned at this stage**

3. **Print Preparation**
   - QR codes formatted for thermal printer (50mm x 25mm labels)
   - Each label contains:
     - QR code for scanning
     - Product name
     - Variant information (color, size)
     - SKU or product code
   - Labels ready for physical application

### Phase 3: Physical Production & Labeling

**Actors**: Provider, Admin
**Location**: Provider Facility
**Stock Impact**: None

1. **Provider Manufacturing**

   - Provider manufactures products according to specifications
   - Quality control and finishing processes
   - Products prepared for labeling

2. **QR Code Application**

   - Admin prints QR code labels using thermal printer
   - Physical application of QR codes to products
   - Each product gets one unique QR code label
   - Products now traceable but still not in system stock

3. **Shipment Preparation**
   - Products with QR codes packaged for shipment
   - Shipping documentation prepared
   - Products ready for admin receiving

### Phase 4: Stock Receiving (Purchase Operation)

**Actors**: Admin
**Location**: Admin Facility
**Stock Impact**: Main Stock Addition

1. **Physical Receipt**

   - Admin receives products from provider
   - Physical inspection and quality check
   - Products verified against order specifications

2. **QR Code Scanning (Critical Step)**

   - Admin scans each QR code using mobile device/scanner
   - **This scanning operation triggers the "Purchase" process**
   - Each scan creates:
     - `Purchase` record linking to provider
     - `StockMovement` record (type: PURCHASE)
     - Addition to `MainStock` for the specific variant
     - `BarcodeScans` record for audit trail

3. **Automatic Stock Updates**
   - System automatically increments `MainStock.quantity`
   - `Barcode.currentLocation` set to MAIN_STOCK
   - Complete audit trail of what was received and when
   - Real-time stock visibility for admin

### Phase 5: Warehouse Distribution

**Actors**: Admin, Warehouse Manager
**Location**: Various Warehouses
**Stock Impact**: Main Stock → Warehouse Stock

1. **Distribution Planning**

   - Admin analyzes demand by city/region
   - Plans stock distribution to warehouses
   - Considers delivery costs and customer proximity

2. **Transfer Execution**

   - Admin initiates stock transfer to specific warehouse
   - QR codes scanned again during transfer process
   - Creates `StockMovement` record (type: TRANSFER)
   - Updates:
     - Decrements `MainStock.quantity`
     - Increments `WarehouseStock.quantity`
     - Updates `Barcode.currentLocation` to WAREHOUSE
     - Sets `Barcode.warehouseId`

3. **Warehouse Receipt**
   - Warehouse Manager confirms receipt
   - Physical products now available at warehouse location
   - Stock visible to sellers for order fulfillment

### Phase 6: Sales Operations

**Actors**: Sellers, Customers
**Location**: Any Warehouse or Main Stock
**Stock Impact**: Stock → Customer

1. **Product Visibility**

   - Sellers can view products from ALL warehouse stocks + Main Stock
   - Real-time availability across all locations
   - Pricing based on seller type and location

2. **Order Creation**

   - Seller creates customer order
   - Chooses optimal fulfillment location based on:
     - Stock availability
     - Customer location
     - Delivery costs
   - System reserves stock (`reservedQuantity`)

3. **Order Fulfillment**
   - QR codes scanned during fulfillment
   - Creates `StockMovement` record (type: SALE)
   - Updates stock quantities:
     - Decrements available stock
     - Decrements reserved quantity
   - Product shipped to customer

## Key Principles

### 1. QR Code Strategy

- **One QR per physical product**: Standard retail approach
- **Variant-based codes**: Each variant gets same QR code pattern
- **Unique tracking**: Individual products tracked through entire lifecycle
- **Scan-driven operations**: All stock movements triggered by QR scanning

### 2. Stock Management Philosophy

- **No stock at creation**: Products exist digitally before physical stock
- **Scan-triggered additions**: Stock only added when physically received
- **Real-time tracking**: Every movement logged with barcode scanning
- **Multi-location flexibility**: Sellers access all locations

### 3. Audit Trail Requirements

- **Complete traceability**: From provider to customer
- **User attribution**: Who performed each action
- **Timestamp accuracy**: When each action occurred
- **Reference linking**: Connected to orders, purchases, transfers

### 4. Business Logic Alignment

- **Provider independence**: Multiple providers supported
- **Warehouse flexibility**: Unlimited warehouse scaling
- **Seller freedom**: Access to all stock locations
- **Commission preparation**: Track recruitment for future commissions

## QR Code Strategy

### Current Approach (Standard Retail)

- **Same QR for same variant**: All "Red-Medium" products get identical QR codes
- **Quantity tracking**: System tracks how many of each variant in stock
- **Efficient for clothing**: Standard approach for fashion retail
- **Simple scanning**: Easy to scan any product of same variant

### Alternative Approach (Individual Tracking)

- **Unique QR per item**: Every physical product gets unique QR code
- **Individual tracking**: Track specific items through lifecycle
- **High-value items**: Better for expensive or serialized products
- **Complex management**: More overhead for large quantities

### Recommended Strategy

For fashion/clothing business model:

- Use **standard retail approach** (same QR per variant)
- Simplifies inventory management
- Reduces QR code generation overhead
- Aligns with industry standards
- Easier for warehouse operations

## Stock Movement Flow

### Visual Flow Diagram

```
Provider → [Physical Products] → Admin Facility
                                      ↓ (QR Scan = Purchase)
                                 [Main Stock]
                                      ↓ (Transfer)
                              [Warehouse A] [Warehouse B] [Warehouse C]
                                      ↓ (Sale)
                                 [Customer]
```

### Movement Types

1. **PURCHASE**: Provider → Main Stock (via QR scanning)
2. **TRANSFER**: Main Stock → Warehouse (via QR scanning)
3. **SALE**: Any Stock → Customer (via QR scanning)
4. **RETURN**: Customer → Stock (via QR scanning)
5. **ADJUSTMENT**: Manual corrections (admin only)

### Tracking Requirements

- Every movement creates `StockMovement` record
- QR code scanning drives all movements
- Real-time stock level updates
- Complete audit trail maintenance

## User Roles in Workflow

### Admin

- **Product Creation**: Creates products and assigns variants
- **QR Management**: Generates and prints QR codes
- **Stock Receiving**: Scans QR codes to add to Main Stock
- **Warehouse Distribution**: Transfers stock to warehouses
- **System Oversight**: Monitors entire workflow

### Provider

- **Manufacturing**: Produces physical products
- **Quality Control**: Ensures product specifications
- **Shipping**: Delivers products to admin
- **Limited System Access**: Views their product information

### Warehouse Manager

- **Local Management**: Manages specific warehouse stock
- **Receipt Confirmation**: Confirms transferred stock
- **Local Operations**: Oversees warehouse activities
- **Seller Coordination**: Works with sellers for fulfillment

### Seller

- **Product Access**: Views all available stock
- **Order Creation**: Creates customer orders
- **Fulfillment Choice**: Selects optimal stock location
- **Customer Service**: Manages customer relationships

## Success Metrics

### Operational Efficiency

- **QR Scan Accuracy**: 99%+ successful scans
- **Stock Accuracy**: Real-time sync between physical and digital
- **Order Fulfillment Speed**: Optimized by location selection
- **Audit Compliance**: Complete traceability for all products

### Business Benefits

- **Inventory Visibility**: Real-time stock across all locations
- **Cost Optimization**: Minimize delivery fees through local fulfillment
- **Scalability**: Easy addition of new warehouses and products
- **Commission Readiness**: Track recruitment for future commission system

This workflow ensures complete product traceability, efficient stock management, and optimal customer service while maintaining business scalability and audit compliance.
