"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions"
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Grid3X3,
  Package,
  ShoppingCart,
  User,
} from "lucide-react"

import type {
  CustomerInfo,
  OrderCartItem,
  WarehouseForOrder,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn, formatCurrency } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { CustomerInfoForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form"
import { OrderCartTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-cart-table"
import { OrderNotesForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-notes-form"
import { OrderProductDialog } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-dialog"
import { OrderProductGrid } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-grid"
import { WarehouseSelector } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/warehouse-selector"

type SellerOrderCreateDictionary = SellerDashboardDictionary["orders"]["create"]

interface SellerOrderCreationProps {
  warehouses: WarehouseForOrder[]
  dictionary?: SellerOrderCreateDictionary
  locale: LocaleType
}

export function SellerOrderCreation({
  warehouses,
  dictionary,
  locale,
}: SellerOrderCreationProps) {
  const router = useRouter()
  // State
  const [selectedWarehouseId, setSelectedWarehouseId] = React.useState<number>()
  const [customerInfo, setCustomerInfo] = React.useState<CustomerInfo | null>(
    null
  )
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>([])
  const [isProductsVisible, setIsProductsVisible] = React.useState(false)
  const [orderNotes, setOrderNotes] = React.useState("")
  const [isConfirmed, setIsConfirmed] = React.useState(false)
  const [isCreatingOrder, setIsCreatingOrder] = React.useState(false)

  // Product selection state
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  const localizedOrdersPath = React.useMemo(
    () =>
      ensureLocalizedPathname("/dashboards/seller/orders/new-orders", locale),
    [locale]
  )

  const formatAmount = React.useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      formatCurrency(value, {
        locale,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        ...options,
      }),
    [locale]
  )

  const formatProfitAmount = React.useCallback(
    (value: number) =>
      formatAmount(value, {
        signDisplay: "always",
      }),
    [formatAmount]
  )

  const formatItemsBadge = (count: number) => {
    const badgeDict = dictionary?.steps?.products?.itemsBadge
    const template =
      count === 1
        ? (badgeDict?.singular ?? badgeDict?.plural)
        : (badgeDict?.plural ?? badgeDict?.singular)

    return template?.replace("{count}", count.toString()) ?? `${count} items`
  }

  const formatTemplate = (
    template: string | undefined,
    values: Record<string, string>
  ) => {
    if (!template) return undefined

    return Object.entries(values).reduce(
      (accumulator, [key, value]) =>
        accumulator.replace(new RegExp(`{${key}}`, "g"), value),
      template
    )
  }

  // Set first warehouse as default
  React.useEffect(() => {
    if (warehouses.length > 0 && !selectedWarehouseId) {
      setSelectedWarehouseId(warehouses[0].id)
    }
  }, [warehouses, selectedWarehouseId])

  // Derived state
  const selectedWarehouse = selectedWarehouseId
    ? warehouses.find((w) => w.id === selectedWarehouseId)
    : undefined
  const isCustomerInfoComplete =
    customerInfo &&
    customerInfo.name &&
    customerInfo.phone &&
    customerInfo.address &&
    customerInfo.city
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const deliveryFee = customerInfo?.deliveryFee || 0
  const finalTotal = totalValue

  // Calculate seller profit: SUM(price_perUnit * quantity) - SUM(sellingPrice * quantity) - deliveryFee
  const totalCostPrice = cartItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )
  const totalSellingPrice = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee

  // Can show products only after warehouse and customer info are complete
  const canShowProducts = selectedWarehouseId && isCustomerInfoComplete

  // Show products automatically when conditions are met (only once)
  const [hasAutoShown, setHasAutoShown] = React.useState(false)
  React.useEffect(() => {
    if (canShowProducts && !isProductsVisible && !hasAutoShown) {
      setIsProductsVisible(true)
      setHasAutoShown(true)
    }
  }, [canShowProducts, isProductsVisible, hasAutoShown])

  // Handle warehouse selection
  const handleWarehouseSelect = (warehouseId: number) => {
    setSelectedWarehouseId(warehouseId)
    // Clear cart when warehouse changes
    setCartItems([])
  }

  // Handle customer info completion
  const handleCustomerInfoComplete = React.useCallback((info: CustomerInfo) => {
    setCustomerInfo(info)
  }, [])

  // Handle adding item to cart
  const handleAddToCart = (item: OrderCartItem) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (cartItem) => cartItem.variantAssignmentId === item.variantAssignmentId
      )

      if (existingIndex >= 0) {
        // Update existing item
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + item.quantity,
          customPrice: item.customPrice, // Update with new price if different
        }
        return updated
      } else {
        // Add new item
        return [...prev, item]
      }
    })
  }

  // Handle removing item from cart
  const handleRemoveFromCart = (variantAssignmentId: number) => {
    setCartItems((prev) =>
      prev.filter((item) => item.variantAssignmentId !== variantAssignmentId)
    )
  }

  // Handle updating cart item
  const handleUpdateCartItem = (
    variantAssignmentId: number,
    updates: Partial<OrderCartItem>
  ) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.variantAssignmentId === variantAssignmentId
          ? { ...item, ...updates }
          : item
      )
    )
  }

  // Handle order creation
  const handleCreateOrder = async () => {
    if (!selectedWarehouseId || !customerInfo || cartItems.length === 0) {
      toast({
        title: dictionary?.toasts?.missingInfo?.title ?? "Missing Information",
        description:
          dictionary?.toasts?.missingInfo?.description ??
          "Please complete all required fields before creating the order.",
        variant: "destructive",
      })
      return
    }

    setIsCreatingOrder(true)
    try {
      // Create the order data to match the existing action schema
      const orderData = {
        warehouseId: selectedWarehouseId,
        customerId: customerInfo.id, // If existing customer
        customerInfo: {
          phone: customerInfo.phone,
          name: customerInfo.name,
          address: customerInfo.address,
          city: customerInfo.city,
          notes: customerInfo.notes,
        },
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          sellingPrice: item.customPrice, // Use the custom price set by seller
        })),
        deliveryFeeId: customerInfo.deliveryFeeId || 1, // Use delivery fee ID from customer info
        deliveryFeeAmount: customerInfo.deliveryFee || 0, // Add the calculated delivery fee amount
        paymentMethod: "CASH_ON_DELIVERY" as const, // Default for now
        status: isConfirmed
          ? ("CONFIRMED" as const)
          : ("NOT_CONFIRMED" as const), // Use the confirmation status
        notes: orderNotes || undefined,
      }

      // Call the server action
      const result = await createOrder(orderData)

      if (result.success) {
        const orderNumber = result.orderNumber ?? "#"
        const totalItemsCreated = result.totalItems ?? totalItems
        const successDescription =
          formatTemplate(dictionary?.toasts?.success?.description, {
            orderNumber,
            itemCount: totalItemsCreated.toString(),
          }) ??
          `Order ${orderNumber} has been created with ${totalItemsCreated} items.`

        toast({
          title:
            dictionary?.toasts?.success?.title ?? "Order Created Successfully",
          description: successDescription,
        })

        router.push(localizedOrdersPath)
      } else {
        throw new Error(result.error || "Failed to create order")
      }
    } catch (error) {
      console.error("Failed to create order:", error)
      const fallbackErrorDescription =
        dictionary?.toasts?.error?.defaultDescription ??
        "An unexpected error occurred"
      const resolvedErrorDescription =
        error instanceof Error && error.message
          ? error.message
          : fallbackErrorDescription

      toast({
        title: dictionary?.toasts?.error?.title ?? "Order Creation Failed",
        description: resolvedErrorDescription,
        variant: "destructive",
      })
    } finally {
      setIsCreatingOrder(false)
    }
  }

  // Handle viewing product details
  const handleViewProductDetails = (productId: number) => {
    setSelectedProductId(productId)
    setIsProductDialogOpen(true)
  }

  // Handle closing product dialog
  const handleCloseProductDialog = () => {
    setSelectedProductId(null)
    setIsProductDialogOpen(false)
  }

  const stepsDictionary = dictionary?.steps
  const summaryDictionary = dictionary?.summary
  const detailsDictionary = summaryDictionary?.details
  const summaryFallbacks = detailsDictionary?.fallbacks ?? {
    warehouse: undefined,
    customer: undefined,
    city: undefined,
  }
  const totalsDictionary = summaryDictionary?.totals
  const profitDictionary = summaryDictionary?.profit
  const cartPreviewDictionary = summaryDictionary?.cartPreview
  const buttonsDictionary = dictionary?.buttons
  const customerFormDictionary = dictionary?.customerForm
  const productSelectionDictionary = dictionary?.productSelection
  const productDialogDictionary = dictionary?.productDialog
  const formattedTotalValue = formatAmount(finalTotal)
  const createButtonLabel =
    buttonsDictionary?.create?.replace("{total}", formattedTotalValue) ??
    `Create Order (${formattedTotalValue})`
  const creatingButtonLabel = buttonsDictionary?.creating ?? "Creating Order..."

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {/* Main Content */}
        <div className="space-y-6">
          {/* Step 1: Warehouse Selection */}
          <WarehouseSelector
            warehouses={warehouses}
            selectedWarehouseId={selectedWarehouseId}
            onSelect={handleWarehouseSelect}
            dictionary={dictionary?.warehouseSelector}
          />

          {/* Step 2: Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {stepsDictionary?.customer?.title ?? "2. Customer Information"}
                {isCustomerInfoComplete && (
                  <Badge variant="secondary" className="ml-auto">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    {stepsDictionary?.customer?.completeBadge ?? "Complete"}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerInfoForm
                warehouseId={selectedWarehouseId}
                onCustomerInfoComplete={handleCustomerInfoComplete}
                disabled={!selectedWarehouseId}
                dictionary={customerFormDictionary}
                locale={locale}
              />
            </CardContent>
          </Card>

          {/* Step 3: Product Selection - MANUAL ONLY */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                {stepsDictionary?.products?.title ?? "3. Select Products"}
                {cartItems.length > 0 && (
                  <Badge variant="secondary" className="ml-auto">
                    {formatItemsBadge(totalItems)}
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {stepsDictionary?.products?.description ??
                    "Browse products manually to add to the order"}
                </p>
                {canShowProducts && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsProductsVisible(!isProductsVisible)}
                    className="flex items-center gap-2"
                  >
                    {isProductsVisible ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        {stepsDictionary?.products?.toggle?.hide ??
                          "Hide Products"}
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        {stepsDictionary?.products?.toggle?.show ??
                          "Show Products"}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            {canShowProducts && isProductsVisible && (
              <CardContent>
                {/* Manual Selection Only - No Tabs */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
                    <Grid3X3 className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {stepsDictionary?.products?.manualBadge ??
                        "Manual Product Selection"}
                    </span>
                  </div>

                  <OrderProductGrid
                    warehouseId={selectedWarehouseId!}
                    cartItems={cartItems}
                    onViewProductDetails={handleViewProductDetails}
                    hideTotalValue={true}
                    dictionary={productSelectionDictionary}
                    locale={locale}
                  />
                </div>

                {/* Product Details Dialog */}
                <OrderProductDialog
                  productId={selectedProductId}
                  warehouseId={selectedWarehouseId!}
                  isOpen={isProductDialogOpen}
                  onClose={handleCloseProductDialog}
                  cartItems={cartItems}
                  onAddToCart={handleAddToCart}
                  dictionary={productDialogDictionary}
                  locale={locale}
                />
              </CardContent>
            )}
            {!canShowProducts && (
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>
                    {stepsDictionary?.products?.requirements ??
                      "Complete warehouse selection and customer information to enable product selection"}
                  </p>
                </div>
              </CardContent>
            )}
          </Card>

          {/* Step 4: Order Cart */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  {stepsDictionary?.cart?.title ?? "4. Order Items"}
                  <Badge variant="secondary" className="ml-auto">
                    {formatItemsBadge(totalItems)}
                  </Badge>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {stepsDictionary?.cart?.description ??
                    "Review and adjust order items, quantities, and prices"}
                </p>
              </CardHeader>
              <CardContent>
                <OrderCartTable
                  items={cartItems}
                  deliveryFee={customerInfo?.deliveryFee || 0}
                  onRemoveItem={handleRemoveFromCart}
                  onUpdateItem={handleUpdateCartItem}
                />
              </CardContent>
            </Card>
          )}

          {/* Step 5: Order Notes & Status */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {stepsDictionary?.notes?.title ?? "5. Order Notes & Status"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <OrderNotesForm value={orderNotes} onChange={setOrderNotes} />

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="confirm-order"
                    checked={isConfirmed}
                    onCheckedChange={(checked) =>
                      setIsConfirmed(checked === true)
                    }
                  />
                  <label
                    htmlFor="confirm-order"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {stepsDictionary?.notes?.confirmLabel ??
                      "Mark as confirmed"}
                  </label>
                </div>

                <Button
                  onClick={handleCreateOrder}
                  disabled={isCreatingOrder || cartItems.length === 0}
                  className="w-full"
                  size="lg"
                >
                  {isCreatingOrder ? creatingButtonLabel : createButtonLabel}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Order Summary Section - Moved to Bottom */}
        {cartItems.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                {summaryDictionary?.title ?? "Order Summary"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Order Info */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">
                    {detailsDictionary?.title ?? "Order Details"}
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {detailsDictionary?.warehouse ?? "Warehouse:"}
                      </span>
                      <span className="font-medium">
                        {selectedWarehouse?.name ??
                          summaryFallbacks.warehouse ??
                          "Not selected"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {detailsDictionary?.customer ?? "Customer:"}
                      </span>
                      <span className="font-medium">
                        {customerInfo?.name ??
                          summaryFallbacks.customer ??
                          "Not entered"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {detailsDictionary?.city ?? "City:"}
                      </span>
                      <span className="font-medium">
                        {customerInfo?.city ??
                          summaryFallbacks.city ??
                          "Not selected"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Order Totals - Hide total value for sellers */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">
                    {totalsDictionary?.title ?? "Order Totals"}
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {totalsDictionary?.items ?? "Items:"}
                      </span>
                      <span className="font-medium">{totalItems}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {totalsDictionary?.deliveryFee ?? "Delivery Fee:"}
                      </span>
                      <span className="font-medium">
                        {formatAmount(deliveryFee)}
                      </span>
                    </div>
                    {/* Total value hidden for sellers - they only see their profit */}
                  </div>
                </div>

                {/* Seller Profit Analysis */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">
                    {profitDictionary?.title ?? "Your Profit"}
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {profitDictionary?.costPrice ?? "Cost Price:"}
                      </span>
                      <span className="font-medium">
                        {formatAmount(totalCostPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {profitDictionary?.sellingPrice ?? "Selling Price:"}
                      </span>
                      <span className="font-medium">
                        {formatAmount(totalSellingPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {profitDictionary?.deliveryCost ?? "Delivery Cost:"}
                      </span>
                      <span className="font-medium">
                        {formatAmount(deliveryFee)}
                      </span>
                    </div>
                    <div
                      className={cn(
                        "flex justify-between font-medium text-lg",
                        sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                      )}
                    >
                      <span>{profitDictionary?.profit ?? "Profit:"}</span>
                      <span>{formatProfitAmount(sellerProfit)}</span>
                    </div>
                  </div>
                </div>

                {/* Cart Items Preview */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">
                    {cartPreviewDictionary?.title ?? "Items in Cart"}
                  </h4>
                  <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto">
                    {cartItems.map((item) => (
                      <div
                        key={item.variantAssignmentId}
                        className="flex justify-between items-center p-2 bg-muted/50 rounded text-sm"
                      >
                        <div>
                          <span className="font-medium">{item.quantity}×</span>{" "}
                          {item.productName}
                        </div>
                        <span className="font-medium">
                          {formatAmount(item.customPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
