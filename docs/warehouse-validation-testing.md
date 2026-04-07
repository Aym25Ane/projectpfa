# Warehouse ID Validation - Testing Guide

## Overview

This document explains the changes made to validate `warehouseId` query parameters in seller inventory pages and how to test them.

## Changes Made

### 1. New Validation Utility (`src/lib/warehouse-validation.ts`)

- **Function**: `validateWarehouse(warehouseId: number)`
- **Validates**:
  - Warehouse exists in database
  - Warehouse is active (`isActive = true`)
- **Returns**: Warehouse object if valid, `null` otherwise
- **Error Handling**: Returns `null` on any error (graceful degradation)

### 2. Product Detail Page (`/dashboards/seller/inventory/[id]`)

**File**: `src/app/.../inventory/[id]/_lib/queries.ts`

#### `getProductDetails(productId, warehouseId?)`

- **Before**: Accepted any warehouseId without validation
- **After**: Validates warehouseId before querying
- **Behavior**: Returns `null` → triggers Next.js 404 page

#### `getProductVariantStock(variantAssignmentId, warehouseId?)`

- **Before**: Accepted any warehouseId without validation
- **After**: Validates warehouseId before querying
- **Behavior**: Returns empty array `[]`

### 3. Inventory List Page (`/dashboards/seller/inventory`)

**File**: `src/app/.../inventory/_lib/queries.ts`

#### `getSellerInventoryProducts({ warehouseId, ... })`

- **Before**: Accepted any warehouseId without validation
- **After**: Validates warehouseId before querying
- **Behavior**: Throws error "Invalid or inactive warehouse"

## Testing Scenarios

### Manual Testing (Requires Database)

1. **Valid Warehouse Access**

   - Navigate to: `/en/dashboards/seller/inventory?warehouseId=1`
   - Expected: Products load normally (if warehouse 1 exists and is active)

2. **Invalid Warehouse ID (Non-existent)**

   - Navigate to: `/en/dashboards/seller/inventory?warehouseId=999`
   - Expected: Error toast showing "Invalid or inactive warehouse"

3. **Invalid Warehouse ID (Inactive)**

   - Navigate to warehouse that exists but `isActive = false`
   - Expected: Error toast showing "Invalid or inactive warehouse"

4. **Product Detail - Valid Warehouse**

   - Navigate to: `/en/dashboards/seller/inventory/1?warehouseId=1`
   - Expected: Product details load normally

5. **Product Detail - Invalid Warehouse**

   - Navigate to: `/en/dashboards/seller/inventory/1?warehouseId=999`
   - Expected: 404 page (warehouse validation fails)

6. **Product Detail - No Warehouse ID**
   - Navigate to: `/en/dashboards/seller/inventory/1`
   - Expected: Product details load with all warehouses

### Automated Testing

Run the test suite:

```bash
pnpm exec tsx tests/warehouse-validation.test.ts
```

Tests cover:

- Non-existent warehouse IDs (returns null)
- Invalid warehouse IDs (negative, zero)
- Error handling (graceful degradation)

## Security Benefits

### Before Changes

- ❌ No validation of warehouseId parameter
- ❌ Could probe any warehouse ID (1, 2, 3, ..., 999, etc.)
- ❌ Could access inactive warehouses
- ❌ Information disclosure about warehouse IDs

### After Changes

- ✅ All warehouseId parameters validated
- ✅ Only active warehouses accessible
- ✅ Invalid IDs return 404 or error
- ✅ Prevents warehouse ID enumeration
- ✅ Prevents access to inactive warehouses

## Edge Cases Handled

1. **Undefined warehouseId**: Validation only runs if warehouseId is provided
2. **Database errors**: Caught and treated as invalid warehouse
3. **Inactive warehouses**: Treated same as non-existent
4. **Negative/Zero IDs**: Return null (no database query made)

## Code Quality

- ✅ TypeScript type safety maintained
- ✅ No lint errors introduced
- ✅ Follows existing code patterns
- ✅ Minimal changes to existing code
- ✅ Reusable validation function
- ✅ Comprehensive error handling

## Performance Considerations

- Validation query is lightweight (only selects id, name, isActive)
- Results can be cached (warehouse status rarely changes)
- Early return on validation failure (no expensive product queries)

## Future Enhancements

Potential improvements (not in scope for this PR):

1. Add seller-warehouse relationship validation
2. Cache validation results (reduce DB queries)
3. Add admin endpoint to view warehouse access logs
4. Add rate limiting to prevent brute force enumeration
