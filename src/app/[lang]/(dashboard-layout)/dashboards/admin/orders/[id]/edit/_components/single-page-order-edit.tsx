"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { previewOrderRoute } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions"
import { toast } from "sonner"
import {
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  GitBranch,
  Grid3X3,
  Loader2,
  Package,
  Scan,
  ShoppingCart,
  User,
  Warehouse,
} from "lucide-react"

import type { CustomerInfo } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types"
import type { EditStepProps } from "../types"

import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CustomerInfoForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form"
import { OrderNotesForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-notes-form"
import { OrderProductDialog } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-dialog"
import { OrderProductGrid } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-grid"
import { OrderQRScanner } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-qr-scanner"
import { editOrder } from "../_lib/actions"
import { EditOrderCartTable } from "./edit-order-cart-table"

export function SinglePageOrderEdit({
  orderId,
  order,
  isWarehouseContext = false,
  isSellerContext = false,
  dictionary,
  createDictionary,
}: EditStepProps) {
  const router = useRouter()

  // Determine base path based on context
  const basePath = isSellerContext
    ? "/dashboards/seller"
    : isWarehouseContext
      ? "/dashboards/warehouse"
      : "/dashboards/admin"

  // State
  const [customerInfo, setCustomerInfo] = React.useState<CustomerInfo | null>(
    () => ({
      id: order.customerId,
      name: order.customer.name || "",
      phone: order.customer.phone,
      address: order.address,
      city: order.destinationCityName || "",
      cityId: order.destinationCityId ?? undefined,
      notes: order.notes || "",
      deliveryFeeId: order.deliveryFeeId ?? undefined,
      deliveryFee: order.deliveryFeeAmount,
    })
  )

  // Track initial data to prevent infinite loops
  const initialCustomerDataRef = React.useRef<CustomerInfo | null>({
    id: order.customerId,
    name: order.customer.name || "",
    phone: order.customer.phone,
    address: order.address,
    city: order.destinationCityName || "",
    cityId: order.destinationCityId ?? undefined,
    notes: order.notes || "",
    deliveryFeeId: order.deliveryFeeId ?? undefined,
    deliveryFee: order.deliveryFeeAmount,
  })

  const [cartItems, setCartItems] = React.useState(() => {
    return order.orderItems.map((item: any) => ({
      id: `existing-${item.id}`,
      orderItemId: item.id,
      productId: item.productId,
      variantAssignmentId: item.productVariantAssignmentId,
      warehouseStockId: item.warehouseStockId,
      productName: item.productVariantAssignment.product.name,
      variantDetails:
        item.productVariantAssignment.productVariant?.name ||
        (dictionary?.noVariant ?? "No Variant"),
      productCode: item.productVariantAssignment.product.code,
      customPrice: item.price,
      // sellingPrice = admin's price to seller (seller's cost)
      sellingPrice:
        item.costPrice ??
        item.productVariantAssignment.product.sellingPrice ??
        item.price,
      quantity: item.quantity,
      availableStock:
        item.warehouseStock.quantity -
        item.warehouseStock.reservedQuantity +
        item.quantity,
      imageUrl: item.productVariantAssignment.product.images?.[0],
      addedAt: new Date(item.createdAt || Date.now()),
      addMethod: "EXISTING" as const,
      isExisting: true,
      isModified: false,
      isRemoved: false,
    }))
  })

  const [isProductsVisible, setIsProductsVisible] = React.useState(true)
  const [isCustomerOpen, setIsCustomerOpen] = React.useState(false)
  const [orderNotes, setOrderNotes] = React.useState(order.notes || "")
  const [isSavingOrder, setIsSavingOrder] = React.useState(false)

  // Product selection state
  const [activeTab, setActiveTab] = React.useState<"scanner" | "manual">(
    isSellerContext ? "manual" : "scanner"
  )
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  const addedToastTemplate = dictionary?.toasts?.added
  const removedToastMessage = dictionary?.toasts?.removed

  // Derived state
  const isCustomerInfoComplete =
    customerInfo &&
    customerInfo.name &&
    customerInfo.phone &&
    customerInfo.address &&
    customerInfo.city
  const activeCartItems = cartItems.filter((item) => !item.isRemoved)
  const totalItems = activeCartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  )
  const totalValue = activeCartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const deliveryFee = customerInfo?.deliveryFee || 0

  // For seller context: calculate cost price and profit
  const totalCostPrice = activeCartItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )
  const sellerProfit = totalValue - totalCostPrice - deliveryFee

  // Convert cart items to OrderCartItem format for compatibility with order creation components
  const orderCartItems = React.useMemo(() => {
    return activeCartItems.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantAssignmentId: item.variantAssignmentId,
      warehouseStockId: item.warehouseStockId,
      productName: item.productName,
      variantDetails: item.variantDetails,
      productCode: item.productCode,
      buyPrice: item.customPrice, // Use custom price as buy price for compatibility
      sellingPrice: item.sellingPrice,
      customPrice: item.customPrice,
      quantity: item.quantity,
      availableStock: item.availableStock,
      imageUrl: item.imageUrl,
      addedAt: item.addedAt,
      addMethod: (item.addMethod === "EXISTING" ? "MANUAL" : item.addMethod) as
        | "SCANNER"
        | "MANUAL",
    }))
  }, [activeCartItems])

  const routeItems = React.useMemo(
    () =>
      orderCartItems.map((item) => ({
        variantAssignmentId: item.variantAssignmentId,
        quantity: item.quantity,
      })),
    [orderCartItems]
  )

  // Check if there are changes
  const hasChanges = React.useMemo(() => {
    // Check cart changes
    const cartHasChanges =
      cartItems.some((item) => item.isModified || item.isRemoved) ||
      cartItems.some((item) => !item.isExisting)

    // Check customer info changes
    const customerHasChanges =
      customerInfo &&
      (customerInfo.name !== (order.customer.name || "") ||
        customerInfo.phone !== order.customer.phone ||
        customerInfo.address !== order.address ||
        customerInfo.notes !== (order.notes || ""))

    // Check notes changes
    const notesHasChanges = orderNotes !== (order.notes || "")

    return cartHasChanges || customerHasChanges || notesHasChanges
  }, [cartItems, customerInfo, orderNotes, order])

  // Handle customer info completion - FIXED to prevent infinite loops
  const handleCustomerInfoComplete = React.useCallback(
    async (info: CustomerInfo) => {
      setCustomerInfo(info)
    },
    []
  )

  // Handle adding item to cart
  const handleAddToCart = React.useCallback(
    (item: any) => {
      setCartItems((prev) => {
        const existingIndex = prev.findIndex(
          (cartItem) =>
            !cartItem.isRemoved &&
            cartItem.variantAssignmentId === item.variantAssignmentId
        )

        if (existingIndex >= 0) {
          // Update existing item
          const updated = [...prev]
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + item.quantity,
            customPrice: item.customPrice || updated[existingIndex].customPrice,
            isModified: true,
          }
          return updated
        } else {
          // Add new item
          const newCartItem = {
            id: `new-${Date.now()}-${Math.random()}`,
            orderItemId: undefined,
            productId: item.productId,
            variantAssignmentId: item.variantAssignmentId,
            warehouseStockId: item.warehouseStockId,
            productName: item.productName,
            variantDetails: item.variantDetails,
            productCode: item.productCode,
            customPrice: item.customPrice || item.sellingPrice,
            sellingPrice: item.sellingPrice || item.customPrice,
            quantity: item.quantity,
            availableStock: item.availableStock,
            imageUrl: item.imageUrl,
            addedAt: new Date(),
            addMethod: item.addMethod || ("MANUAL" as const),
            isExisting: false,
            isModified: false,
            isRemoved: false,
          }
          return [...prev, newCartItem]
        }
      })

      toast.success(
        addedToastTemplate?.replace("{product}", item.productName) ??
          `Added ${item.productName} to cart`
      )
    },
    [addedToastTemplate]
  )

  // Handle removing item from cart
  const handleRemoveFromCart = React.useCallback(
    (itemId: string) => {
      setCartItems((prev) => {
        return prev
          .map((item) => {
            if (item.id === itemId) {
              if (item.isExisting) {
                // Mark existing items as removed
                return {
                  ...item,
                  isRemoved: true,
                  isModified: true,
                }
              } else {
                // Remove new items completely
                return null
              }
            }
            return item
          })
          .filter(Boolean) as any[]
      })

      toast.success(removedToastMessage ?? "Item removed from cart")
    },
    [removedToastMessage]
  )

  // Handle updating cart item
  const handleUpdateCartItem = React.useCallback(
    (itemId: string, updates: any) => {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, ...updates, isModified: true } : item
        )
      )
    },
    []
  )

  // Handle updating cart item price
  const handleUpdatePrice = React.useCallback(
    (itemId: string, price: number) => {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, customPrice: price, isModified: true }
            : item
        )
      )
    },
    []
  )

  // Handle saving order
  const handleSaveOrder = async () => {
    if (!customerInfo || activeCartItems.length === 0) {
      toast.error(
        dictionary?.toasts?.missingInfo ??
          "Please complete all required fields before saving the order."
      )
      return
    }

    setIsSavingOrder(true)
    try {
      if (!customerInfo.cityId) {
        toast.error(
          dictionary?.toasts?.deliveryError ??
            "Could not calculate delivery fee for selected city"
        )
        setIsSavingOrder(false)
        return
      }

      const routePreview = await previewOrderRoute({
        destinationCityId: customerInfo.cityId,
        preferredWarehouseId: order.fulfillmentWarehouseId,
        sellerScoped: false,
        items: orderCartItems.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
        })),
      })

      if (!routePreview.success || !routePreview.route) {
        toast.error(
          routePreview.error ??
            dictionary?.toasts?.deliveryError ??
            "Could not resolve delivery route for selected city"
        )
        setIsSavingOrder(false)
        return
      }

      if (routePreview.route.warehouseId !== order.fulfillmentWarehouseId) {
        toast.error(
          dictionary?.toasts?.deliveryError ??
            "Selected city is not eligible for this order warehouse"
        )
        setIsSavingOrder(false)
        return
      }

      // Prepare data for the edit order action
      const existingItems = activeCartItems.filter(
        (item) => item.isExisting && item.isModified
      )
      const newItems = activeCartItems.filter((item) => !item.isExisting)
      const removedItems = cartItems.filter((item) => item.isRemoved)

      const editData = {
        id: orderId,
        customerId: customerInfo.id ?? order.customerId,
        customerInfo: {
          name: customerInfo.name,
          phone: customerInfo.phone,
          address: customerInfo.address,
          city: customerInfo.city,
          notes: customerInfo.notes || "",
        },
        existingItems: existingItems.map((item) => ({
          id: item.orderItemId,
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.customPrice,
          totalPrice: item.customPrice * item.quantity,
        })),
        newItems: newItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.customPrice,
        })),
        removedItemIds: removedItems
          .map((item) => item.orderItemId)
          .filter(Boolean),
        destinationCityId: routePreview.route.destinationCityId,
        deliveryFeeId: routePreview.route.deliveryFeeId,
        deliveryFeeAmount: routePreview.route.deliveryFeeAmount,
        pricingPolicyId: routePreview.route.pricingPolicyId,
        pricingSource: routePreview.route.pricingSource,
        paymentMethod: order.paymentMethod,
        status: order.status as "NOT_CONFIRMED" | "CONFIRMED" | "PROCESSING",
        paymentStatus: order.paymentStatus,
        notes: orderNotes,
      }

      const result = await editOrder(editData)

      if (result.success) {
        toast.success(
          result.message ||
            (dictionary?.toasts?.success ?? "Order updated successfully")
        )
        // Redirect based on order status
        if (order.status === "PROCESSING") {
          router.push(`${basePath}/orders/processing`)
        } else {
          router.push(`${basePath}/orders/new-orders`)
        }
      } else {
        toast.error(
          result.error ||
            (dictionary?.toasts?.error ?? "Failed to update order")
        )
      }
    } catch (error) {
      console.error("Error saving order changes:", error)
      toast.error(
        dictionary?.toasts?.genericError ??
          "An error occurred while saving changes"
      )
    } finally {
      setIsSavingOrder(false)
    }
  }

  // Handle item scanned
  const handleItemScanned = (item: any) => {
    handleAddToCart(item)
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

  // Fix tabs onChange type issue
  const handleTabChange = (value: string) => {
    if (value === "scanner" || value === "manual") {
      setActiveTab(value)
    }
  }

  // Format items badge
  const formatItemsBadge = (count: number) => {
    const template =
      count === 1
        ? dictionary?.cart?.itemsBadge?.singular
        : dictionary?.cart?.itemsBadge?.plural
    return template
      ? template.replace("{count}", String(count))
      : count === 1
        ? `${count} item`
        : `${count} items`
  }

  return (
    <div className="space-y-3">
      {/* ── Warehouse — compact inline bar (read-only) ── */}
      <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
        <div className="shrink-0 rounded-lg bg-primary/10 p-2">
          <Warehouse className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {order.fulfillmentWarehouse.name}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {order.fulfillmentWarehouse.address},{" "}
            {order.fulfillmentWarehouse.city}
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0 text-xs">
          {dictionary?.warehouse?.fixed ?? "Fixed"}
        </Badge>
      </div>

      {/* ── Split Group Notice ── */}
      {order.splitGroup && order.splitGroup.orders.length > 1 && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950">
          <div className="shrink-0 rounded-lg bg-blue-100 p-2 dark:bg-blue-900">
            <GitBranch className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
              Split Order Group ({order.splitGroup.orders.length} orders)
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {order.splitGroup.orders.map((sibling) => (
                <Button
                  key={sibling.id}
                  variant={sibling.id === orderId ? "default" : "outline"}
                  size="sm"
                  asChild
                  className="h-6 gap-1 text-xs"
                >
                  <Link href={`${basePath}/orders/${sibling.id}/edit`}>
                    {sibling.orderNumber}
                    <span className="text-[10px] opacity-70">
                      ({sibling.fulfillmentWarehouse.name})
                    </span>
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Customer — collapsible, keeps form mounted via CSS ── */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <button
          type="button"
          onClick={() => setIsCustomerOpen((prev) => !prev)}
          className="flex w-full items-center justify-between p-4 text-left touch-manipulation"
        >
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "shrink-0 rounded-full p-1.5 transition-colors",
                isCustomerInfoComplete
                  ? "bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400"
                  : "bg-primary/10 text-primary"
              )}
            >
              {isCustomerInfoComplete ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </div>
            <span className="text-sm font-semibold">
              {dictionary?.customer?.title ?? "Customer Information"}
            </span>
            {isCustomerInfoComplete && !isCustomerOpen && (
              <Badge
                variant="secondary"
                className="gap-1 border-0 bg-green-100 text-xs text-green-700 dark:bg-green-500/20 dark:text-green-400"
              >
                <CheckCircle2 className="h-3 w-3" />
                {customerInfo?.name}
              </Badge>
            )}
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
              isCustomerOpen && "rotate-180"
            )}
          />
        </button>

        {/* Collapsed summary — shows customer details at a glance */}
        {isCustomerInfoComplete && !isCustomerOpen && (
          <div className="border-t px-4 py-2.5 text-sm text-muted-foreground space-y-1">
            <div className="flex items-center gap-4">
              <span className="font-medium text-foreground">
                {customerInfo?.name}
              </span>
              <span className="tabular-nums" dir="ltr">
                {customerInfo?.phone}
              </span>
            </div>
            <p className="text-xs truncate">
              {customerInfo?.address}
              {customerInfo?.city ? ` — ${customerInfo.city}` : ""}
            </p>
          </div>
        )}

        <div
          className={cn(
            "transition-all duration-200 ease-in-out",
            isCustomerOpen
              ? "max-h-[2000px] opacity-100"
              : "max-h-0 overflow-hidden opacity-0"
          )}
        >
          <div className="border-t px-4 pb-4 pt-3">
            <CustomerInfoForm
              warehouseId={order.fulfillmentWarehouseId}
              routeItems={routeItems}
              onCustomerInfoComplete={handleCustomerInfoComplete}
              disabled={false}
              initialData={initialCustomerDataRef.current}
              dictionary={createDictionary?.customerForm}
            />
          </div>
        </div>
      </section>

      {/* ── Products ── */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2.5 p-4">
          <div className="shrink-0 rounded-full bg-primary/10 p-1.5 text-primary">
            <Package className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">
            {dictionary?.products?.title ?? "Products"}
          </span>
          {totalItems > 0 && (
            <Badge className="border-0 bg-primary/10 text-xs text-primary hover:bg-primary/20">
              {formatItemsBadge(totalItems)}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsProductsVisible(!isProductsVisible)}
            className="ml-auto h-7 gap-1.5 text-xs text-muted-foreground"
          >
            {isProductsVisible ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                {dictionary?.products?.hide ?? "Hide"}
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                {dictionary?.products?.show ?? "Show"}
              </>
            )}
          </Button>
        </div>
        {isProductsVisible && (
          <div className="border-t px-4 pb-4 pt-3">
            {isSellerContext ? (
              // Seller context: Show only manual selection without tabs
              <OrderProductGrid
                warehouseId={order.fulfillmentWarehouseId}
                cartItems={orderCartItems}
                onViewProductDetails={handleViewProductDetails}
                dictionary={createDictionary?.productSelection}
              />
            ) : (
              // Admin/Warehouse context: Show tabs with scanner and manual selection
              <Tabs
                value={activeTab}
                onValueChange={handleTabChange}
                className="w-full"
              >
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger
                    value="scanner"
                    className="flex items-center gap-2"
                  >
                    <Scan className="h-4 w-4" />
                    {dictionary?.tabs?.scanner ?? "QR Scanner"}
                  </TabsTrigger>
                  <TabsTrigger
                    value="manual"
                    className="flex items-center gap-2"
                  >
                    <Grid3X3 className="h-4 w-4" />
                    {dictionary?.tabs?.manual ?? "Manual Selection"}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="scanner" className="mt-6">
                  <OrderQRScanner
                    warehouseId={order.fulfillmentWarehouseId}
                    onItemScanned={handleItemScanned}
                    cartItems={orderCartItems}
                    isProcessing={false}
                    dictionary={dictionary?.qrScanner}
                  />
                </TabsContent>

                <TabsContent value="manual" className="mt-6">
                  <OrderProductGrid
                    warehouseId={order.fulfillmentWarehouseId}
                    cartItems={orderCartItems}
                    onViewProductDetails={handleViewProductDetails}
                    dictionary={createDictionary?.productSelection}
                  />
                </TabsContent>
              </Tabs>
            )}

            {/* Product Details Dialog */}
            <OrderProductDialog
              productId={selectedProductId}
              warehouseId={order.fulfillmentWarehouseId}
              isOpen={isProductDialogOpen}
              onClose={handleCloseProductDialog}
              cartItems={orderCartItems}
              onAddToCart={handleAddToCart}
              dictionary={createDictionary?.productDialog}
            />
          </div>
        )}
      </section>

      {/* ── Cart ── */}
      {activeCartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-orange-100 p-1.5 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {dictionary?.cart?.title ?? "Order Items"}
            </span>
            <Badge className="border-0 bg-orange-100 text-xs text-orange-700 hover:bg-orange-200 dark:bg-orange-500/20 dark:text-orange-400">
              {formatItemsBadge(totalItems)}
            </Badge>
            {hasChanges && (
              <Badge
                variant="outline"
                className="ml-auto border-amber-200 text-xs text-amber-600"
              >
                {dictionary?.cart?.changesPending ?? "Changes Pending"}
              </Badge>
            )}
          </div>
          <div className="border-t px-4 pb-4 pt-3">
            <EditOrderCartTable
              items={cartItems}
              onUpdateQuantity={(itemId, quantity) =>
                handleUpdateCartItem(itemId, { quantity })
              }
              onUpdatePrice={handleUpdatePrice}
              onRemoveItem={handleRemoveFromCart}
              dictionary={dictionary?.editCartTable}
            />
          </div>
        </section>
      )}

      {/* ── Notes + Summary + Save ── */}
      {activeCartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card p-4 space-y-4">
          <OrderNotesForm
            value={orderNotes}
            onChange={setOrderNotes}
            dictionary={createDictionary?.notesForm}
          />

          <Separator />

          {/* Summary — grid layout matching order creation */}
          <div className="grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
            {isSellerContext ? (
              <>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.cost ?? "Cost"}
                  </span>
                  <p className="font-semibold tabular-nums">
                    {formatPrice(totalCostPrice)}
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.delivery ?? "Delivery"}
                  </span>
                  <p className="font-semibold tabular-nums">
                    {formatPrice(deliveryFee)}
                  </p>
                </div>
                <div
                  className={cn(
                    "rounded-lg p-2.5",
                    sellerProfit >= 0
                      ? "bg-green-50 dark:bg-green-500/10"
                      : "bg-red-50 dark:bg-red-500/10"
                  )}
                >
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.profit ?? "Profit"}
                  </span>
                  <p
                    className={cn(
                      "font-semibold tabular-nums",
                      sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                    )}
                  >
                    {sellerProfit >= 0 ? "+" : ""}
                    {formatPrice(sellerProfit)}
                  </p>
                </div>
                <div className="rounded-lg bg-primary/5 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.total ?? "Total"}
                  </span>
                  <p className="font-bold tabular-nums text-primary">
                    {formatPrice(totalValue)}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.items ?? "Items"}
                  </span>
                  <p className="font-semibold tabular-nums">{totalItems}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.delivery ?? "Delivery"}
                  </span>
                  <p className="font-semibold tabular-nums">
                    {formatPrice(deliveryFee)}
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.changes ?? "Changes"}
                  </span>
                  <p className="font-semibold tabular-nums">
                    <span className="text-amber-600">
                      {
                        cartItems.filter(
                          (item) => item.isModified && !item.isRemoved
                        ).length
                      }
                    </span>
                    {" / "}
                    <span className="text-green-600">
                      {cartItems.filter((item) => !item.isExisting).length}
                    </span>
                    {" / "}
                    <span className="text-red-600">
                      {cartItems.filter((item) => item.isRemoved).length}
                    </span>
                  </p>
                </div>
                <div className="rounded-lg bg-primary/5 p-2.5">
                  <span className="text-xs text-muted-foreground">
                    {dictionary?.summary?.total ?? "Total"}
                  </span>
                  <p className="font-bold tabular-nums text-primary">
                    {formatPrice(totalValue)}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Save button */}
          <Button
            onClick={handleSaveOrder}
            disabled={isSavingOrder || activeCartItems.length === 0}
            size="lg"
            className="w-full touch-manipulation"
          >
            {isSavingOrder ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {dictionary?.buttons?.saving ?? "Saving Changes..."}
              </>
            ) : (
              (dictionary?.buttons?.save?.replace(
                "{total}",
                formatPrice(totalValue)
              ) ?? `Save Order Changes (${formatPrice(totalValue)})`)
            )}
          </Button>
        </section>
      )}
    </div>
  )
}
