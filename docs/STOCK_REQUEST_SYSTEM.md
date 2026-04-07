# Stock Request System

## Overview

The Stock Request System allows warehouse managers to request stock from either the main stock or other warehouses. This system provides a complete workflow from request creation to fulfillment with proper approval mechanisms and notifications.

## Database Models

### 1. StockRequest

Main table tracking stock requests from warehouses.

**Key Fields:**

- `requestNumber`: Auto-generated unique identifier (e.g., "REQ-2025-001")
- `requesterId`: Warehouse manager who created the request
- `requestingWarehouseId`: Which warehouse needs the stock
- `sourceType`: Either `MAIN_STOCK` or `WAREHOUSE`
- `sourceWarehouseId`: Target warehouse (only for warehouse-to-warehouse requests)
- `status`: Current request status (PENDING → REVIEWING → APPROVED → COMPLETED)
- `priority`: Request urgency (LOW, NORMAL, HIGH, URGENT)

**Workflow Fields:**

- `reviewedBy`, `reviewedAt`: Admin review tracking
- `approvedBy`, `approvedAt`: Admin approval tracking
- `fulfilledBy`, `fulfilledAt`: Fulfillment tracking

### 2. StockRequestItem

Individual product variants within a stock request.

**Key Fields:**

- `productVariantAssignmentId`: Specific product variant being requested
- `requestedQuantity`: Amount requested by warehouse
- `approvedQuantity`: Amount approved by admin (may differ)
- `availableQuantity`: Available stock at source (snapshot)

### 3. StockRequestNotification

Notifications for stock request events (separate from main app notifications).

**Key Fields:**

- `notificationType`: Type of notification (NEW_REQUEST, APPROVED, etc.)
- `recipientId`: Who should receive the notification
- `isRead`: Read status tracking

## Request Types & Visibility

### 1. Warehouse → Main Stock

- **Visibility**: Admin only
- **Use Case**: Warehouse needs stock from central inventory
- **Process**: Warehouse requests → Admin reviews → Admin fulfills

### 2. Warehouse → Warehouse

- **Visibility**: Admin + Source Warehouse Manager
- **Use Case**: One warehouse has excess stock another warehouse needs
- **Process**: Requesting warehouse → Admin + Source warehouse notified → Admin approves → Transfer

## Status Flow

```
PENDING → REVIEWING → APPROVED/REJECTED → FULFILLING → COMPLETED
                   ↓
              PARTIALLY_APPROVED → FULFILLING → COMPLETED
```

### Status Descriptions

- **PENDING**: Just created, waiting for admin review
- **REVIEWING**: Under active admin review
- **APPROVED**: Fully approved, ready for fulfillment
- **PARTIALLY_APPROVED**: Some items approved, some rejected
- **REJECTED**: Completely rejected
- **FULFILLING**: Currently being processed/transferred
- **COMPLETED**: Successfully completed
- **CANCELLED**: Cancelled by requester or admin

## Priority Levels

- **LOW**: Regular restocking needs
- **NORMAL**: Standard priority (default)
- **HIGH**: Urgent business needs
- **URGENT**: Critical stock shortages affecting operations

## Implementation Features

### Automatic Calculations

- Available quantity snapshots at request time
- Total items count per request
- Request numbering system

### Approval Workflow

- Separate review and approval tracking
- Admin notes and rejection reasons
- Partial approval support

### Notification System

- Automatic notifications for all status changes
- Role-based notification routing
- Read/unread tracking

## Usage Examples

### Example 1: Basic Warehouse Request

```typescript
// Warehouse A requests 50 units of Product X from main stock
{
  requestNumber: "REQ-2025-001",
  requestingWarehouseId: 1,
  sourceType: "MAIN_STOCK",
  sourceWarehouseId: null,
  items: [
    {
      productVariantAssignmentId: 123,
      requestedQuantity: 50,
      availableQuantity: 100
    }
  ]
}
```

### Example 2: Warehouse-to-Warehouse Request

```typescript
// Warehouse A requests 20 units from Warehouse B
{
  requestNumber: "REQ-2025-002",
  requestingWarehouseId: 1,
  sourceType: "WAREHOUSE",
  sourceWarehouseId: 2,
  items: [
    {
      productVariantAssignmentId: 456,
      requestedQuantity: 20,
      availableQuantity: 30
    }
  ]
}
```

## Integration Points

### With Existing Systems

- **StockMovement**: Creates movement records when fulfilled
- **User**: Links to warehouse managers and admins
- **Warehouse**: Links requesting and source warehouses
- **ProductVariantAssignment**: Links to specific products

### Future Enhancements

- Automatic approval for trusted warehouses
- Bulk request operations
- Request templates for common patterns
- Analytics and reporting
- Mobile app notifications

## Database Indexes

```sql
-- Performance indexes
CREATE INDEX idx_stock_request_status_created ON StockRequest(status, createdAt);
CREATE INDEX idx_stock_request_warehouse_status ON StockRequest(requestingWarehouseId, status);
CREATE INDEX idx_stock_request_source_status ON StockRequest(sourceWarehouseId, status);
CREATE INDEX idx_stock_request_notification_recipient ON StockRequestNotification(recipientId, isRead);
```

## Security Considerations

- Warehouse managers can only create requests for their own warehouse
- Warehouse managers can only see requests involving their warehouse
- Admins have full visibility and control
- Source warehouse managers get read-only access to incoming requests
- Proper authorization checks on all endpoints
