# Stock Requests Reusable Components Implementation

## Overview

Successfully refactored the admin stock requests code into reusable components that can be used by both admin and warehouse dashboards, following senior development practices.

## Key Changes Made

### 1. Shared Components Structure

```
src/components/dashboards/stock-requests/
├── _components/
│   ├── stock-requests-table.tsx (now context-aware)
│   ├── stock-requests-table-columns.tsx (now context-aware)
│   ├── stock-requests-table-action-bar.tsx
│   ├── delete-stock-requests-dialog.tsx
│   ├── review-stock-requests-dialogs.tsx
│   └── index.ts
├── _lib/
│   ├── queries.ts (now context-aware)
│   ├── actions.ts
│   ├── validations.ts
│   ├── types.ts (new - shared types)
│   └── warehouse-utils.ts (new - utility functions)
```

### 2. New Types for Reusability

- `StockRequestTableContext`: "admin" | "warehouse"
- `StockRequestTableConfig`: Configuration object for different contexts
- `StockRequestRowAction`: Generic row action type
- `StockRequestTableData`: Shared data structure

### 3. Context-Aware Queries

Updated all query functions to accept context parameters:

- `getStockRequests(input, context, warehouseId?)`
- `getStockRequestStatusCounts(context, warehouseId?)`
- `getStockRequestPriorityCounts(context, warehouseId?)`
- `getStockRequestSourceTypeCounts(context, warehouseId?)`
- `getRequestingWarehouses(context, warehouseId?)`
- `getSourceWarehouses(context, warehouseId?)`

### 4. Context-Aware Table Components

- **Columns**: Actions now conditional based on `config.showAdminActions` and `config.showWarehouseActions`
- **Table**: Dialogs rendered conditionally based on context
- **Links**: Dynamic base URLs using `config.baseUrl`

### 5. New Warehouse Functionality

#### Navigation Update

Added "Incoming Requests" to warehouse navigation:

```typescript
{
  title: "Stock Requests",
  items: [
    { title: "All Requests", href: "/dashboards/warehouse/stock-requests" },
    { title: "New Request", href: "/dashboards/warehouse/stock-requests/new" },
    { title: "Incoming Requests", href: "/dashboards/warehouse/stock-requests/incoming" }, // NEW
  ],
}
```

#### New Pages Created

1. **Warehouse Incoming Requests List**:

   - `/dashboards/warehouse/stock-requests/incoming/page.tsx`
   - Shows requests TO the current warehouse (receiving)
   - Uses warehouse context with limited actions

2. **Warehouse Incoming Request Details**:
   - `/dashboards/warehouse/stock-requests/incoming/[id]/page.tsx`
   - Detailed view for individual requests

### 6. Updated Admin Page

- Modified to use new reusable components
- Maintains all existing functionality
- Uses admin context configuration

## Configuration Examples

### Admin Configuration

```typescript
const config: StockRequestTableConfig = {
  context: "admin",
  baseUrl: "/dashboards/admin/stock-requests",
  showAdminActions: true,
  showWarehouseActions: false,
  title: "Stock Requests",
  description: "Manage stock requests from warehouses and main stock",
}
```

### Warehouse Configuration

```typescript
const config: StockRequestTableConfig = {
  context: "warehouse",
  baseUrl: "/dashboards/warehouse/stock-requests/incoming",
  showAdminActions: false,
  showWarehouseActions: true,
  filterByWarehouse: currentWarehouseId,
  title: "Incoming Stock Requests",
  description: "Manage stock requests sent to your warehouse",
}
```

## Data Filtering Logic

### Admin Context

- Shows ALL stock requests from all warehouses
- Full administrative privileges (approve, reject, fulfill, delete)

### Warehouse Context

- Shows ONLY requests TO the current warehouse (`requestingWarehouseId = currentWarehouseId`)
- Limited actions (view details, warehouse-specific actions)
- Filtered counts and statistics

## Senior Development Practices Applied

1. **DRY Principle**: Single codebase for both contexts
2. **Configuration-Driven**: Behavior controlled by config objects
3. **Type Safety**: Comprehensive TypeScript interfaces
4. **Separation of Concerns**: Clear separation between admin and warehouse logic
5. **Extensibility**: Easy to add new contexts (e.g., supplier dashboard)
6. **Maintainability**: Changes in one place affect both implementations

## Usage

### Admin Dashboard

```typescript
import { StockRequestsTable } from "@/components/dashboards/stock-requests/_components"

const promises = Promise.all([
  getStockRequests(search, "admin"),
  getStockRequestStatusCounts("admin"),
  // ... other queries
])

<StockRequestsTable promises={promises} config={adminConfig} />
```

### Warehouse Dashboard

```typescript
import { StockRequestsTable } from "@/components/dashboards/stock-requests/_components"

const promises = Promise.all([
  getStockRequests(search, "warehouse", warehouseId),
  getStockRequestStatusCounts("warehouse", warehouseId),
  // ... other queries
])

<StockRequestsTable promises={promises} config={warehouseConfig} />
```

## Next Steps for Production

1. **Authentication Integration**: Implement proper warehouse ID retrieval from user session
2. **Authorization**: Add role-based access control checks
3. **Warehouse-Specific Actions**: Add receiving, confirmation, and other warehouse operations
4. **Real-time Updates**: Add WebSocket support for live status updates
5. **Audit Trail**: Track all actions for compliance and monitoring
