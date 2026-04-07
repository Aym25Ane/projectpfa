# Stock Request Transfer Page

## Overview

This feature allows warehouse managers to create stock requests from either the main stock or other warehouses. The implementation follows the same pattern as the order creation workflow, reusing existing stock fetching components and queries.

## Architecture

### Components Structure

```
new/
├── page.tsx                                    # Main page component
├── layout.tsx                                  # Page layout and metadata
├── types.ts                                    # TypeScript types
├── README.md                                   # This documentation
├── _components/                                # UI components
│   ├── single-page-stock-request-creation.tsx # Main workflow component
│   ├── source-selector.tsx                    # Stock source selection
│   ├── stock-request-cart-table.tsx          # Request cart management
│   ├── stock-request-product-grid.tsx        # Product browsing grid
│   └── stock-request-product-dialog.tsx      # Product variant selection
└── _lib/                                      # Business logic
    ├── queries.ts                             # Data fetching (reuses admin stock)
    ├── actions.ts                             # Server actions for creation
    └── validations.ts                         # Zod schemas
```

## Key Features

### 1. Source Selection

- **Main Stock**: Request from central inventory (admin managed)
- **Warehouse Stock**: Request from other warehouses

### 2. Product Browsing

- **Reuses existing admin stock queries** for both main and warehouse stock
- Grid-based product display with search and filtering
- Real-time availability checking

### 3. Request Cart Management

- Add/remove products with quantity controls
- Automatic validation against available stock
- Clear quantity limits and availability display

### 4. Request Creation

- Priority levels (LOW, NORMAL, HIGH, URGENT)
- Optional notes for context
- Automatic notification generation

## Code Reuse Strategy

### Stock Queries

The implementation reuses existing stock management queries:

```typescript
// Reuses admin main stock query
import { getMainStockProducts } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries"
// Reuses admin warehouse stock query
import { getWarehouseStockProducts } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_lib/queries"
```

### Data Transformation

Stock data is transformed to a common format for the request system:

```typescript
interface ProductStockForRequest {
  id: number
  name: string
  code: string
  categoryName: string
  buyPrice: number
  image?: string
  totalQuantity: number
  availableQuantity: number
  variantCount: number
}
```

## Workflow Steps

### Step 1: Source Selection

1. Warehouse manager selects either:
   - Main Stock (central inventory)
   - Another warehouse
2. System validates source availability
3. Product browsing becomes available

### Step 2: Product Selection

1. Products displayed in grid format (similar to order creation)
2. Search and filtering capabilities
3. Click "View Details" to see variants
4. Select specific variants and quantities
5. Add to request cart

### Step 3: Cart Management

1. Review selected items
2. Adjust quantities (within available limits)
3. Remove unwanted items
4. Real-time validation

### Step 4: Request Details

1. Set priority level
2. Add optional notes
3. Submit request

### Step 5: Request Creation

1. Server validation of all items
2. Stock availability re-verification
3. Database transaction creation
4. Automatic notification generation
5. Redirect to requests list

## Database Operations

### Request Creation Transaction

```sql
-- Create main request record
INSERT INTO StockRequest (...)

-- Create individual request items
INSERT INTO StockRequestItem (...)

-- Create notifications for relevant users
INSERT INTO StockRequestNotification (...)
```

### Notification Recipients

- **Main Stock Requests**: Admin users only
- **Warehouse Requests**: Admin users + source warehouse manager

## Integration Points

### With Existing Systems

- **Stock Management**: Reuses all existing stock queries and components
- **User Management**: Validates warehouse manager permissions
- **Notification System**: Uses dedicated stock request notifications

### Cache Management

- Revalidates relevant stock caches after request creation
- Uses same cache keys as existing stock management

## Security & Validation

### Access Control

- Only warehouse managers can create requests
- Cannot request from own warehouse
- Source warehouse must be active and available

### Stock Validation

- Real-time availability checking
- Prevents over-requesting beyond available stock
- Validates product variant assignments

### Input Validation

- Zod schemas for all user inputs
- Server-side re-validation before database operations
- Proper error handling and user feedback

## Performance Considerations

### Query Optimization

- Reuses existing optimized stock queries
- Proper database indexing on request tables
- Unstable cache for frequently accessed data

### Real-time Updates

- Stock availability checked at request time
- Automatic cache invalidation after operations
- Efficient pagination for large product lists

## Future Enhancements

### Potential Improvements

1. **Bulk Request Templates**: Save and reuse common request patterns
2. **Auto-approval Rules**: Automatic approval for trusted warehouses
3. **Request Analytics**: Tracking request patterns and fulfillment times
4. **Mobile Optimization**: Better mobile experience for warehouse staff
5. **Real-time Notifications**: WebSocket integration for instant updates

### Integration Opportunities

1. **Barcode Scanning**: QR code scanning like order creation
2. **Demand Forecasting**: AI-powered stock request suggestions
3. **Approval Workflows**: Multi-level approval for high-value requests
4. **Inventory Planning**: Integration with demand planning tools

## Troubleshooting

### Common Issues

1. **Source Not Available**: Check warehouse active status and product availability
2. **Permission Denied**: Verify user is assigned as warehouse manager
3. **Stock Validation Errors**: Refresh page to get latest stock levels
4. **Request Creation Fails**: Check server logs for validation errors

### Debug Steps

1. Check user warehouse assignment in database
2. Verify source warehouse/main stock has available products
3. Validate all cart items against current stock levels
4. Review server action logs for detailed error messages
