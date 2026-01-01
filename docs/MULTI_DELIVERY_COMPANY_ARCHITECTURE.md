# Multi-Delivery Company Architecture

## Executive Summary

This document outlines the architecture for supporting multiple delivery companies in the affiliate-nourhijab system. The current system only supports one delivery company (Ozone Express), with ~600 cities imported directly into the `DeliveryFee` table. The new architecture will allow:

1. Admin to add multiple delivery companies
2. Each delivery company to have its own city list (imported by developers)
3. Warehouses to select which delivery company they work with
4. Order creation forms to show cities based on the warehouse's selected delivery company
5. Future API integration with delivery companies for order status synchronization

---

## Current State Analysis

### Current Schema
```prisma
model DeliveryFee {
  id           Int          @id @default(autoincrement())
  reference    String       @unique // e.g., "OZN-REF-123"
  city         String
  warehouseId  Int?         // Source warehouse (null = general)
  fee          Float        // Inter-city delivery fee
  localFee     Float?       // Local delivery fee
  returnFee    Float        // Return fee
  isDefault    Boolean      @default(false)
  deliveryType DeliveryType @default(INTER_CITY)
  
  warehouse Warehouse? @relation(fields: [warehouseId], references: [id])
  orders    Order[]
}
```

### Current Limitations
1. **Single company assumption**: All cities belong to one implicit delivery company (Ozone)
2. **No company metadata**: No information about API endpoints, credentials, or company details
3. **Flat city structure**: Cities are duplicated if multiple companies serve them
4. **No warehouse-company association**: Warehouses can't choose their delivery company

---

## Proposed Architecture

### Design Principles

1. **Scalability**: Support 10+ delivery companies, each with up to 1000 cities
2. **Performance**: Efficient queries when selecting cities (avoid loading 5000+ cities)
3. **Flexibility**: Easy to add new delivery companies without schema changes
4. **Data Integrity**: Clear relationships between companies, cities, and warehouses
5. **API-Ready**: Structure supports future delivery company API integrations

---

## Schema Design

### New Models

```prisma
// ========================= DELIVERY COMPANY MODELS =========================

// Delivery Company - Central entity for delivery service providers
model DeliveryCompany {
  id          Int      @id @default(autoincrement())
  name        String   @unique // e.g., "Ozone Express", "Amana", "DHL"
  code        String   @unique // Short code: "OZN", "AMN", "DHL" (used in references)
  description String?
  logo        String?  // Logo URL for display
  website     String?
  
  // API Integration (for future use)
  apiBaseUrl        String?  // Base URL for API calls
  apiKeyEncrypted   String?  // Encrypted API key
  apiSecretEncrypted String? // Encrypted API secret
  apiVersion        String?  // API version
  webhookSecret     String?  // For receiving status updates
  
  // Status
  isActive    Boolean  @default(true)
  
  // Metadata
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Relations
  cities      DeliveryCompanyCity[]
  warehouses  WarehouseDeliveryCompany[]
  deliveryFees DeliveryFee[]
}

// Cities served by a delivery company
// Normalized structure - cities are per company (no global city table)
model DeliveryCompanyCity {
  id                Int      @id @default(autoincrement())
  companyId         Int
  
  // City Information
  name              String   // City name as provided by company
  externalRef       String?  // Company's reference/ID for this city
  region            String?  // Optional regional grouping
  
  // Pricing (defaults - can be overridden per warehouse)
  defaultFee        Float    // Default delivery fee
  defaultReturnFee  Float    @default(0) // Default return fee
  
  // Status
  isActive          Boolean  @default(true)
  
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  
  // Relations
  company           DeliveryCompany @relation(fields: [companyId], references: [id], onDelete: Cascade)
  deliveryFees      DeliveryFee[]
  
  // Ensure unique city per company
  @@unique([companyId, name])
  @@index([companyId, isActive])
  @@index([name]) // For searching
}

// Junction table: Which delivery company(ies) a warehouse works with
// A warehouse can work with multiple companies (but typically selects one as primary)
model WarehouseDeliveryCompany {
  id           Int      @id @default(autoincrement())
  warehouseId  Int
  companyId    Int
  
  isPrimary    Boolean  @default(false) // Primary company for this warehouse
  isActive     Boolean  @default(true)
  
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  
  // Relations
  warehouse    Warehouse       @relation(fields: [warehouseId], references: [id], onDelete: Cascade)
  company      DeliveryCompany @relation(fields: [companyId], references: [id], onDelete: Cascade)
  
  @@unique([warehouseId, companyId])
  @@index([warehouseId, isPrimary])
}
```

### Modified Models

```prisma
// Update Warehouse model
model Warehouse {
  id        Int      @id @default(autoincrement())
  name      String
  address   String
  city      String
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations (existing)
  managers           User[]           @relation("WarehouseManagers")
  invitedSellers     User[]           @relation("WarehouseInvitedSellers")
  stocks             WarehouseStock[]
  // ... other existing relations
  
  // NEW: Delivery company associations
  deliveryCompanies  WarehouseDeliveryCompany[]
}

// Update DeliveryFee model - now links to company and city
model DeliveryFee {
  id           Int          @id @default(autoincrement())
  reference    String       @unique // e.g., "OZN-CASABLANCA-1" (company-city-warehouse)
  
  // NEW: Link to company and city (replaces plain string city)
  companyId    Int          // Required: which company
  cityId       Int          // Required: which city from that company
  
  warehouseId  Int?         // Optional: warehouse-specific pricing (null = company default)
  fee          Float        // Delivery fee (overrides city default if set)
  localFee     Float?       // Local delivery fee
  returnFee    Float        // Return fee (overrides city default if set)
  isDefault    Boolean      @default(false)
  deliveryType DeliveryType @default(INTER_CITY)
  
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  // Relations
  company      DeliveryCompany     @relation(fields: [companyId], references: [id])
  city         DeliveryCompanyCity @relation(fields: [cityId], references: [id])
  warehouse    Warehouse?          @relation(fields: [warehouseId], references: [id])
  orders       Order[]
  
  // Unique constraint: one fee per company-city-warehouse combination
  @@unique([companyId, cityId, warehouseId, deliveryType])
  @@index([companyId, cityId])
}
```

---

## Data Flow Diagrams

### 1. Admin Adds Delivery Company

```
┌─────────────────────────────────────────────────────────────────┐
│                      Admin Dashboard                             │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Delivery Companies Page                                   │   │
│  │ ┌─────────────────┐  ┌─────────────────┐                 │   │
│  │ │ + Add Company   │  │ Ozone Express ✓ │                 │   │
│  │ └────────┬────────┘  │ 600 cities      │                 │   │
│  │          │           │ 3 warehouses    │                 │   │
│  │          ▼           └─────────────────┘                 │   │
│  │ ┌────────────────────────────────────┐                   │   │
│  │ │ New Delivery Company Form          │                   │   │
│  │ │ Name: [Amana Express            ]  │                   │   │
│  │ │ Code: [AMN                      ]  │                   │   │
│  │ │ API URL: [optional for later    ]  │                   │   │
│  │ │ [Save]                             │                   │   │
│  │ └────────────────────────────────────┘                   │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Database (DeliveryCompany)                    │
│  id: 2, name: "Amana Express", code: "AMN", isActive: true      │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Developer Script Execution                    │
│  $ node scripts/import-delivery-cities.js --company=AMN         │
│  Fetching cities from Amana API...                              │
│  Imported 450 cities for Amana Express                          │
└─────────────────────────────────────────────────────────────────┘
```

### 2. Warehouse Selects Delivery Company

```
┌─────────────────────────────────────────────────────────────────┐
│                    Warehouse Settings Page                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Warehouse: Casablanca Main                                │   │
│  │                                                           │   │
│  │ Delivery Companies:                                       │   │
│  │ ┌─────────────────────────────────────────────────────┐  │   │
│  │ │ ☑ Ozone Express (600 cities) [Set as Primary]       │  │   │
│  │ │ ☐ Amana Express (450 cities)                        │  │   │
│  │ │ ☐ DHL Morocco (200 cities)                          │  │   │
│  │ └─────────────────────────────────────────────────────┘  │   │
│  │                                                           │   │
│  │ Primary Company: Ozone Express ★                          │   │
│  │ (This determines the cities shown in order forms)         │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 3. Order Creation - City Selection Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Order Creation Form                           │
│                                                                  │
│  Step 1: Select Warehouse                                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Warehouse: [Casablanca Main ▼]                           │   │
│  │            (Uses: Ozone Express)                         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                              ▼                                   │
│  Step 2: Customer Information                                    │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Name: [Ahmed                    ]                        │   │
│  │ Phone: [0612345678              ]                        │   │
│  │ Address: [123 Main Street       ]                        │   │
│  │ City: [Search cities... ▼       ]                        │   │
│  │       ┌─────────────────────────┐                        │   │
│  │       │ Casablanca - 35 DH      │  ◄─── Cities from      │   │
│  │       │ Rabat - 40 DH           │       Ozone Express    │   │
│  │       │ Marrakech - 45 DH       │       (warehouse's     │   │
│  │       │ Fes - 40 DH             │       primary company) │   │
│  │       │ ...                     │                        │   │
│  │       └─────────────────────────┘                        │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘

Query Flow:
1. User selects warehouse (id: 1)
2. System finds primary delivery company for warehouse
   → WarehouseDeliveryCompany WHERE warehouseId=1 AND isPrimary=true
   → Returns companyId: 1 (Ozone Express)
3. System loads cities for that company
   → DeliveryCompanyCity WHERE companyId=1 AND isActive=true
   → Returns 600 cities
4. When city selected, get delivery fee
   → DeliveryFee WHERE companyId=1 AND cityId=X
```

---

## Performance Considerations

### City Loading Strategy

With potentially 5000+ cities across all companies, we need efficient loading:

#### Option A: Lazy Loading with Search (Recommended)
```typescript
// Only load cities when user types (minimum 2 characters)
async function searchCities(
  warehouseId: number, 
  searchQuery: string
): Promise<CitySearchResult[]> {
  // Get warehouse's primary company
  const primaryCompany = await db.warehouseDeliveryCompany.findFirst({
    where: { warehouseId, isPrimary: true },
    select: { companyId: true }
  });
  
  // Search cities with limit
  return db.deliveryCompanyCity.findMany({
    where: {
      companyId: primaryCompany.companyId,
      isActive: true,
      name: { contains: searchQuery, mode: 'insensitive' }
    },
    take: 50, // Limit results
    orderBy: { name: 'asc' }
  });
}
```

#### Option B: Pre-load Popular + Lazy Load Rest
```typescript
// Pre-load popular cities (marked as isDefault or high order volume)
async function getCitiesForWarehouse(warehouseId: number) {
  const primaryCompany = await getPrimaryCompany(warehouseId);
  
  return {
    popular: await db.deliveryCompanyCity.findMany({
      where: { 
        companyId: primaryCompany.companyId,
        isActive: true,
        OR: [
          { isPopular: true },
          { orderCount: { gte: 100 } }
        ]
      },
      take: 20
    }),
    searchEndpoint: `/api/cities/search?companyId=${primaryCompany.companyId}`
  };
}
```

### Indexing Strategy

```prisma
model DeliveryCompanyCity {
  // ... fields ...
  
  @@index([companyId, isActive])           // Filter cities by company
  @@index([companyId, name])               // Search cities
  @@index([name])                          // Global city search
}

model DeliveryFee {
  // ... fields ...
  
  @@index([companyId, cityId])             // Fee lookup
  @@index([warehouseId, companyId])        // Warehouse-specific fees
}

model WarehouseDeliveryCompany {
  // ... fields ...
  
  @@index([warehouseId, isPrimary])        // Get primary company
}
```

---

## Migration Strategy

### Phase 1: Schema Migration (Non-Breaking)

1. Add new tables (`DeliveryCompany`, `DeliveryCompanyCity`, `WarehouseDeliveryCompany`)
2. Add new columns to `DeliveryFee` (nullable initially)
3. Keep existing `city` string column for backward compatibility

```typescript
// Migration: Add new tables
await db.$executeRaw`
  CREATE TABLE "DeliveryCompany" (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    code VARCHAR(10) UNIQUE NOT NULL,
    "isActive" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMP DEFAULT NOW(),
    "updatedAt" TIMESTAMP DEFAULT NOW()
  );
`;
```

### Phase 2: Data Migration

```typescript
// 1. Create default delivery company (Ozone)
const ozone = await db.deliveryCompany.create({
  data: {
    name: "Ozone Express",
    code: "OZN",
    apiBaseUrl: "https://api.ozonexpress.ma",
    isActive: true
  }
});

// 2. Migrate existing cities to DeliveryCompanyCity
const existingCities = await db.deliveryFee.groupBy({
  by: ['city'],
  _min: { fee: true, returnFee: true }
});

for (const city of existingCities) {
  await db.deliveryCompanyCity.create({
    data: {
      companyId: ozone.id,
      name: city.city,
      defaultFee: city._min.fee || 40,
      defaultReturnFee: city._min.returnFee || 0,
      externalRef: `OZN-${city.city.toUpperCase().replace(/\s/g, '-')}`
    }
  });
}

// 3. Update DeliveryFee records to reference new structure
const cities = await db.deliveryCompanyCity.findMany({
  where: { companyId: ozone.id }
});

for (const city of cities) {
  await db.deliveryFee.updateMany({
    where: { city: city.name },
    data: { 
      companyId: ozone.id,
      cityId: city.id 
    }
  });
}

// 4. Set Ozone as default for all existing warehouses
const warehouses = await db.warehouse.findMany();
for (const warehouse of warehouses) {
  await db.warehouseDeliveryCompany.create({
    data: {
      warehouseId: warehouse.id,
      companyId: ozone.id,
      isPrimary: true
    }
  });
}
```

### Phase 3: Code Updates

1. Update `CustomerInfoForm` to use new city lookup
2. Update delivery fee calculator
3. Add admin UI for delivery company management
4. Update warehouse settings to select delivery company

### Phase 4: Cleanup

1. Remove `city` string column from `DeliveryFee` (after code is updated)
2. Make `companyId` and `cityId` non-nullable

---

## API Design

### Admin Endpoints

```typescript
// Delivery Company Management
POST   /api/admin/delivery-companies          // Create company
GET    /api/admin/delivery-companies          // List companies
GET    /api/admin/delivery-companies/:id      // Get company details
PUT    /api/admin/delivery-companies/:id      // Update company
DELETE /api/admin/delivery-companies/:id      // Delete company

// City Management (admin view only - cities imported by dev)
GET    /api/admin/delivery-companies/:id/cities         // List cities
PUT    /api/admin/delivery-companies/:id/cities/:cityId // Update city fees
```

### Warehouse Endpoints

```typescript
// Warehouse delivery company selection
GET    /api/warehouses/:id/delivery-companies          // Get assigned companies
POST   /api/warehouses/:id/delivery-companies          // Assign company
PUT    /api/warehouses/:id/delivery-companies/:companyId // Update (set primary)
DELETE /api/warehouses/:id/delivery-companies/:companyId // Remove company
```

### Order Creation Endpoints

```typescript
// City search for order creation
GET    /api/cities/search?warehouseId=X&query=casa
// Returns cities from warehouse's primary delivery company

// Delivery fee calculation
GET    /api/delivery-fee/calculate?warehouseId=X&cityId=Y
// Returns calculated fee for specific city
```

---

## UI Components

### New Admin Pages

1. **Delivery Companies List** (`/dashboards/admin/delivery-companies`)
   - List all companies with city count
   - Add/Edit/Delete companies
   - Import cities button (shows instructions for dev)

2. **Delivery Company Detail** (`/dashboards/admin/delivery-companies/[id]`)
   - Company info
   - Cities table (searchable, paginated)
   - Warehouses using this company

### Updated Pages

1. **Warehouse Settings** (`/dashboards/admin/warehouses/[id]/settings`)
   - Add "Delivery Companies" section
   - Checkboxes to enable companies
   - Radio to select primary

2. **Customer Info Form** (used in order creation)
   - City combobox loads from warehouse's primary company
   - Shows delivery fee based on selected city

---

## Import Script Architecture

### Generic Import Script

```typescript
// scripts/import-delivery-cities.ts
interface DeliveryCompanyImporter {
  companyCode: string;
  fetchCities(): Promise<CityData[]>;
}

// Company-specific implementations
class OzoneImporter implements DeliveryCompanyImporter {
  companyCode = 'OZN';
  
  async fetchCities(): Promise<CityData[]> {
    const response = await fetch('https://api.ozonexpress.ma/cities');
    const data = await response.json();
    return Object.entries(data.CITIES).map(([id, city]: [string, any]) => ({
      externalRef: `OZN-${city.REF}-${id}`,
      name: city.NAME,
      fee: city['DELIVERED-PRICE'],
      returnFee: city['RETURNED-PRICE']
    }));
  }
}

class AmanaImporter implements DeliveryCompanyImporter {
  companyCode = 'AMN';
  
  async fetchCities(): Promise<CityData[]> {
    // Amana-specific API logic
  }
}

// Registry of importers
const importers: Record<string, DeliveryCompanyImporter> = {
  OZN: new OzoneImporter(),
  AMN: new AmanaImporter(),
};

// Main import function
async function importCities(companyCode: string) {
  const importer = importers[companyCode];
  if (!importer) throw new Error(`Unknown company: ${companyCode}`);
  
  const company = await db.deliveryCompany.findUnique({
    where: { code: companyCode }
  });
  if (!company) throw new Error(`Company not found in DB: ${companyCode}`);
  
  const cities = await importer.fetchCities();
  
  for (const city of cities) {
    await db.deliveryCompanyCity.upsert({
      where: { 
        companyId_name: { companyId: company.id, name: city.name }
      },
      create: {
        companyId: company.id,
        name: city.name,
        externalRef: city.externalRef,
        defaultFee: city.fee,
        defaultReturnFee: city.returnFee
      },
      update: {
        defaultFee: city.fee,
        defaultReturnFee: city.returnFee
      }
    });
  }
}
```

---

## Future: Delivery API Integration

### Order Status Sync Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Our System                               │
│                                                                  │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐ │
│  │   Order     │───▶│  Delivery   │───▶│  Delivery Company   │ │
│  │  Service    │    │   Queue     │    │    API Client       │ │
│  └─────────────┘    └─────────────┘    └──────────┬──────────┘ │
│                                                    │            │
└────────────────────────────────────────────────────┼────────────┘
                                                     │
                                                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Delivery Company APIs                         │
│                                                                  │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │  Ozone Express  │  │  Amana Express  │  │      DHL        │ │
│  │  POST /orders   │  │  POST /shipments│  │  POST /tracking │ │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                                                     │
                                                     │ Webhooks
                                                     ▼
┌─────────────────────────────────────────────────────────────────┐
│  POST /api/webhooks/delivery/:companyCode                        │
│  - Receive status updates                                        │
│  - Update order status in our system                             │
│  - Notify sellers/admin                                          │
└─────────────────────────────────────────────────────────────────┘
```

### New Models for Order Tracking (Future)

```prisma
// Track orders sent to delivery companies
model DeliveryOrder {
  id              String   @id @default(cuid())
  orderId         Int      @unique
  companyId       Int
  externalOrderId String?  // Delivery company's order ID
  trackingNumber  String?
  
  status          DeliveryOrderStatus @default(PENDING)
  statusHistory   Json     @default("[]") // Array of status changes
  
  sentAt          DateTime?
  deliveredAt     DateTime?
  
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  order           Order           @relation(fields: [orderId], references: [id])
  company         DeliveryCompany @relation(fields: [companyId], references: [id])
  
  @@index([companyId, status])
}

enum DeliveryOrderStatus {
  PENDING        // Not yet sent to company
  SENT           // Sent to company, awaiting pickup
  IN_TRANSIT     // Package picked up, in transit
  OUT_FOR_DELIVERY
  DELIVERED
  RETURNED
  FAILED
}
```

---

## Implementation Checklist

### Database & Schema
- [ ] Create `DeliveryCompany` model
- [ ] Create `DeliveryCompanyCity` model
- [ ] Create `WarehouseDeliveryCompany` model
- [ ] Update `DeliveryFee` model
- [ ] Write migration scripts
- [ ] Create data migration for existing Ozone data

### Admin Dashboard
- [ ] Delivery Companies list page
- [ ] Add/Edit delivery company form
- [ ] Cities view per company
- [ ] Update warehouse settings page

### Import Scripts
- [ ] Refactor `import-ozone-cities.js` to use new structure
- [ ] Create generic importer framework
- [ ] Add CLI for selecting company to import

### Order Creation
- [ ] Update `CustomerInfoForm` city lookup
- [ ] Update `calculateDeliveryFee` function
- [ ] Test with multiple delivery companies

### Testing
- [ ] Unit tests for new queries
- [ ] Integration tests for order creation flow
- [ ] Performance tests for city search

---

## Summary

This architecture provides:

1. **Clean separation**: Each delivery company has its own cities and pricing
2. **Warehouse flexibility**: Each warehouse chooses its delivery company
3. **Scalability**: Efficient queries even with thousands of cities
4. **Future-ready**: API integration structure is in place
5. **Backward compatibility**: Migration preserves existing data

The implementation should be done in phases, starting with schema changes and data migration, then updating the UI components.
