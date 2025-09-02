# Stock Request Notification System

## Overview

The Stock Request Notification System is a specialized notification subsystem designed specifically for stock request workflows. It handles all notifications related to stock requests between warehouses and with the main stock.

## Why Separate from Main Notifications?

### Current Approach: Specialized System
We've implemented a separate notification system for stock requests for the following reasons:

1. **Specialized Requirements**: Stock requests have unique notification types and routing rules
2. **Complex Visibility Logic**: Different notification rules for main stock vs warehouse-to-warehouse requests
3. **Rapid Development**: Allows immediate implementation without designing general notification architecture
4. **Domain-Specific Data**: Stock request notifications need specific context and metadata

### Future Migration Path
This system can later be migrated to a general notification system when requirements for other notification types (orders, user activities, etc.) become clear.

## Database Model

### StockRequestNotification

**Core Fields:**
- `id`: Unique notification identifier
- `requestId`: Link to the stock request
- `recipientId`: User who should receive the notification
- `notificationType`: Type of notification event
- `isRead`: Whether the notification has been read
- `readAt`: Timestamp when notification was read
- `createdAt`: When notification was created

## Notification Types

### StockRequestNotificationType Enum

```typescript
enum StockRequestNotificationType {
  NEW_REQUEST          // New request created
  REQUEST_REVIEWED     // Request reviewed by admin
  REQUEST_APPROVED     // Request approved
  REQUEST_REJECTED     // Request rejected
  REQUEST_FULFILLED    // Request fulfilled
  REQUEST_CANCELLED    // Request cancelled
  STOCK_UNAVAILABLE    // Source warehouse doesn't have enough stock
}
```

### Notification Descriptions

- **NEW_REQUEST**: Sent when a warehouse creates a new stock request
- **REQUEST_REVIEWED**: Sent when admin starts reviewing a request
- **REQUEST_APPROVED**: Sent when admin approves a request (full or partial)
- **REQUEST_REJECTED**: Sent when admin rejects a request
- **REQUEST_FULFILLED**: Sent when stock transfer is completed
- **REQUEST_CANCELLED**: Sent when request is cancelled
- **STOCK_UNAVAILABLE**: Sent when source warehouse lacks sufficient stock

## Notification Routing Rules

### 1. Main Stock Requests (Warehouse → Main Stock)
**Recipients**: Admin users only

| Event | Recipients | Reason |
|-------|------------|--------|
| NEW_REQUEST | Admins | Need admin approval |
| REQUEST_REVIEWED | Requesting warehouse manager | Status update |
| REQUEST_APPROVED | Requesting warehouse manager | Approved confirmation |
| REQUEST_REJECTED | Requesting warehouse manager | Rejection notification |
| REQUEST_FULFILLED | Requesting warehouse manager | Completion confirmation |

### 2. Warehouse-to-Warehouse Requests
**Recipients**: Admin users + Source warehouse manager

| Event | Recipients | Reason |
|-------|------------|--------|
| NEW_REQUEST | Admins + Source warehouse manager | Both need to know about request |
| REQUEST_REVIEWED | Requesting warehouse manager | Status update |
| REQUEST_APPROVED | Both warehouse managers | Transfer approval |
| REQUEST_REJECTED | Requesting warehouse manager | Rejection notification |
| REQUEST_FULFILLED | Both warehouse managers | Transfer completion |
| STOCK_UNAVAILABLE | Requesting warehouse manager + Admins | Stock shortage alert |

## Implementation Logic

### Notification Creation
```typescript
// Automatic notification creation on status changes
async function createStockRequestNotifications(
  requestId: string,
  notificationType: StockRequestNotificationType,
  excludeUserId?: string
) {
  const request = await getStockRequestWithDetails(requestId)
  const recipients = await determineRecipients(request, notificationType)
  
  for (const recipientId of recipients) {
    if (recipientId !== excludeUserId) {
      await createNotification({
        requestId,
        recipientId,
        notificationType,
      })
    }
  }
}
```

### Recipient Determination Logic
```typescript
async function determineRecipients(
  request: StockRequest, 
  notificationType: StockRequestNotificationType
): Promise<string[]> {
  const recipients: string[] = []
  
  // Always include relevant admin users
  const admins = await getAdminUsers()
  recipients.push(...admins.map(admin => admin.id))
  
  // Include requesting warehouse manager for status updates
  if (['REQUEST_REVIEWED', 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'REQUEST_FULFILLED'].includes(notificationType)) {
    recipients.push(request.requesterId)
  }
  
  // Include source warehouse manager for warehouse-to-warehouse requests
  if (request.sourceType === 'WAREHOUSE' && request.sourceWarehouseId) {
    const sourceWarehouse = await getWarehouseById(request.sourceWarehouseId)
    recipients.push(sourceWarehouse.managerId)
  }
  
  return [...new Set(recipients)] // Remove duplicates
}
```

## Database Queries & Performance

### Indexes for Performance
```sql
-- Get unread notifications for a user
CREATE INDEX idx_stock_request_notification_recipient_read 
ON StockRequestNotification(recipientId, isRead);

-- Get notifications for a specific request
CREATE INDEX idx_stock_request_notification_request 
ON StockRequestNotification(requestId);

-- Get recent notifications
CREATE INDEX idx_stock_request_notification_created 
ON StockRequestNotification(createdAt DESC);
```

### Common Queries
```sql
-- Get unread notifications for user
SELECT * FROM StockRequestNotification 
WHERE recipientId = ? AND isRead = false 
ORDER BY createdAt DESC;

-- Get all notifications for a request
SELECT * FROM StockRequestNotification 
WHERE requestId = ? 
ORDER BY createdAt ASC;

-- Mark notifications as read
UPDATE StockRequestNotification 
SET isRead = true, readAt = NOW() 
WHERE id IN (?);
```


## Frontend Integration

### Notification Display
```typescript
// Notification component props
interface StockRequestNotificationProps {
  id: string
  requestNumber: string
  notificationType: StockRequestNotificationType
  isRead: boolean
  createdAt: Date
  request: {
    requestingWarehouse: { name: string }
    sourceWarehouse?: { name: string }
  }
}
```

### Real-time Updates
```typescript
// WebSocket integration for real-time notifications
socket.on('stock-request-notification', (notification) => {
  // Update notification list
  // Show toast/popup for important notifications
  // Update notification count badge
})
```

## Future Enhancements

### Potential Migration to General System
When implementing a general notification system, consider:

1. **Polymorphic Relations**: Link notifications to different entity types
2. **Template System**: Configurable notification templates
3. **Channel Support**: Email, SMS, push notifications
4. **User Preferences**: Allow users to configure notification preferences
5. **Batch Notifications**: Group related notifications

### Example General Notification Schema
```typescript
// Future general notification system
model Notification {
  id: string
  recipientId: string
  type: string // "stock-request", "order", "user-activity"
  entityType: string // "StockRequest", "Order", "User"
  entityId: string
  title: string
  message: string
  data: Json // Flexible data field
  channels: NotificationChannel[] // email, push, sms
  isRead: boolean
  readAt: DateTime?
  createdAt: DateTime
}
```

## Migration Strategy

1. **Phase 1**: Use current specialized system
2. **Phase 2**: Identify patterns from other notification needs
3. **Phase 3**: Design general notification architecture
4. **Phase 4**: Migrate stock request notifications to general system
5. **Phase 5**: Implement other notification types using general system

This approach allows us to move fast now while maintaining flexibility for future growth.
