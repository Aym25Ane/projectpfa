"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { Grid3X3, ListChecks, QrCode, User } from "lucide-react"

import type { POSPaymentMethod } from "@prisma/client"
import type {
  POSCartHoldWithItems,
  POSCustomer,
  POSPriceMode,
  POSProduct,
  ProductSearchParams,
} from "../types"

import { cn } from "@/lib/utils"

import { useCart } from "../_hooks/use-cart"
import { usePOSSale } from "../_hooks/use-pos-sale"
import { toast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import {
  cancelPOSCartHold,
  listPOSCartHolds,
  savePOSCartHold,
} from "../_lib/cart-hold-actions"
import { printPOSReceipt } from "../_lib/print-utils"
import { CartHoldDrawer } from "./cart-hold-drawer"
import { CustomerForm } from "./customer-form"
import { OrderTicket } from "./order-ticket"
import { PaymentMethodSelection } from "./payment-method-selection"
import { ProductBrowser } from "./product-browser"
import { QRScanner } from "./qr-scanner"
import { ShoppingCartComponent } from "./shopping-cart"

export function POSInterface() {
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = React.useState<"scan" | "grid">("scan")
  const [showCustomerForm, setShowCustomerForm] = React.useState(false)
  const [showPaymentSelection, setShowPaymentSelection] = React.useState(false)
  const [showOrderTicket, setShowOrderTicket] = React.useState(false)
  const [customer, setCustomer] = React.useState<POSCustomer | null>(null)
  const [loyaltyPointsToRedeem, setLoyaltyPointsToRedeem] = React.useState(0)
  const [priceMode, setPriceMode] = React.useState<POSPriceMode>("customer")
  const [cartHolds, setCartHolds] = React.useState<POSCartHoldWithItems[]>([])
  const [isHoldDrawerOpen, setIsHoldDrawerOpen] = React.useState(false)
  const [isSavingHold, setIsSavingHold] = React.useState(false)
  const [isLoadingHolds, setIsLoadingHolds] = React.useState(false)
  const [isQuickSaleProcessing, setIsQuickSaleProcessing] =
    React.useState(false)

  const {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    updatePrice,
    clearCart,
    applyPriceMode,
    replaceCart,
  } = useCart()

  // Regular checkout uses hook with toasts
  const { createSale, isCreating, createdSale } = usePOSSale()
  // Quick sale uses silent hook (handles its own toasts)
  const { createSale: createQuickSale } = usePOSSale({ silent: true })

  const refreshCartHolds = React.useCallback(async () => {
    setIsLoadingHolds(true)

    try {
      const response = await listPOSCartHolds()

      if (response.success && response.data) {
        setCartHolds(response.data)
      } else if (response.error) {
        toast({
          title: "Unable to load waiting list",
          description: response.error,
          variant: "destructive",
        })
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to load waiting list"
      toast({
        title: "Waiting list error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoadingHolds(false)
    }
  }, [])

  React.useEffect(() => {
    refreshCartHolds()
  }, [refreshCartHolds])

  React.useEffect(() => {
    const interval = window.setInterval(() => {
      refreshCartHolds()
    }, 60_000)

    return () => window.clearInterval(interval)
  }, [refreshCartHolds])

  const loadHoldIntoCart = React.useCallback(
    (hold: POSCartHoldWithItems) => {
      const mappedItems = hold.items.map((item) => ({
        id: `hold-${item.id}-${Date.now()}`,
        productId: item.productId,
        productVariantAssignmentId: item.productVariantAssignmentId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        price: item.unitPrice,
        customerPrice: item.customerPrice,
        bulkPrice: item.bulkPrice,
        totalPrice: item.unitPrice * item.quantity,
        availableQuantity: item.availableQuantity,
        warehouseStockId: item.warehouseStockId,
        imageUrl: item.imageUrl ?? undefined,
      }))

      replaceCart(mappedItems)
    },
    [replaceCart]
  )

  const handleResumeHold = React.useCallback(
    async (holdId: string) => {
      setIsLoadingHolds(true)

      try {
        const hold = cartHolds.find((item) => item.id === holdId)

        if (!hold) {
          toast({
            title: "Hold not found",
            description: "The selected hold is no longer available.",
            variant: "destructive",
          })
          await refreshCartHolds()
          return
        }

        loadHoldIntoCart(hold)

        const result = await cancelPOSCartHold(holdId)
        if (!result.success) {
          toast({
            title: "Unable to update waiting list",
            description: result.error ?? "Unexpected error",
            variant: "destructive",
          })
        } else {
          toast({
            title: `Hold ${hold.holdNumber} restored`,
            description: `${hold.items.length} items back in cart`,
          })
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to resume hold"
        toast({
          title: "Waiting list error",
          description: message,
          variant: "destructive",
        })
      } finally {
        setIsHoldDrawerOpen(false)
        await refreshCartHolds()
        setIsLoadingHolds(false)
      }
    },
    [cartHolds, loadHoldIntoCart, refreshCartHolds]
  )

  const handleCancelHold = React.useCallback(
    async (holdId: string) => {
      setIsLoadingHolds(true)

      try {
        const result = await cancelPOSCartHold(holdId)

        if (!result.success) {
          toast({
            title: "Unable to cancel hold",
            description: result.error ?? "Unexpected error",
            variant: "destructive",
          })
        } else {
          toast({
            title: "Hold cancelled",
            description: `Hold ${result.data?.holdNumber ?? ""} released`,
          })
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to cancel hold"
        toast({
          title: "Unable to cancel hold",
          description: message,
          variant: "destructive",
        })
      } finally {
        setIsHoldDrawerOpen(false)
        await refreshCartHolds()
        setIsLoadingHolds(false)
      }
    },
    [refreshCartHolds]
  )

  const handleHoldCart = React.useCallback(async () => {
    if (!cart.items.length) {
      toast({
        title: "Nothing to hold",
        description: "Add products to the cart first.",
      })
      return
    }

    setIsSavingHold(true)

    const response = await savePOSCartHold({
      expiresInMinutes: 30,
      items: cart.items.map((item) => ({
        productId: item.productId,
        productVariantAssignmentId: item.productVariantAssignmentId,
        warehouseStockId: item.warehouseStockId,
        quantity: item.quantity,
        unitPrice: item.price,
        customerPrice: item.customerPrice,
        bulkPrice: item.bulkPrice,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        imageUrl: item.imageUrl,
      })),
    })

    setIsSavingHold(false)

    if (!response.success) {
      toast({
        title: "Unable to save hold",
        description: response.error ?? "Unexpected error",
        variant: "destructive",
      })
      await refreshCartHolds()
      return
    }

    toast({
      title: "Cart on hold",
      description: `Hold ${response.data?.holdNumber ?? ""} is ready`,
    })

    clearCart()
    await refreshCartHolds()
  }, [cart.items, clearCart, refreshCartHolds])

  // Parse search params for ProductBrowser
  const productSearchParams: ProductSearchParams = React.useMemo(() => {
    return {
      search: searchParams.get("search") || undefined,
      categoryId: searchParams.get("categoryId")
        ? parseInt(searchParams.get("categoryId")!)
        : undefined,
      page: searchParams.get("page")
        ? parseInt(searchParams.get("page")!)
        : undefined,
      perPage: searchParams.get("perPage")
        ? parseInt(searchParams.get("perPage")!)
        : undefined,
    }
  }, [searchParams])

  // Handle adding products to cart from ProductBrowser
  const handleAddToCart = React.useCallback(
    (product: POSProduct, variantAssignmentId: number, quantity: number) => {
      // Find the variant assignment
      const variantAssignment = product.productVariantAssignments.find(
        (assignment) => assignment.id === variantAssignmentId
      )

      if (!variantAssignment) {
        console.error("Variant assignment not found")
        return
      }

      // Find the warehouse stock
      const warehouseStock = variantAssignment.warehouseStocks[0]
      if (!warehouseStock) {
        console.error("Warehouse stock not found")
        return
      }

      // Get variant display name
      const variant = variantAssignment.productVariant
      const variantName =
        [
          variant.color?.name && `Color: ${variant.color.name}`,
          variant.size?.name && `Size: ${variant.size.name}`,
          variant.customType?.name &&
            variant.customValue &&
            `${variant.customType.name}: ${variant.customValue}`,
        ]
          .filter(Boolean)
          .join(" • ") || variant.sku

      // Add to cart using the existing cart format
      const basePrice =
        priceMode === "bulk" ? product.sellingPrice : product.posPrice

      addToCart({
        productId: product.id,
        productVariantAssignmentId: variantAssignment.id,
        productName: product.name,
        variantName,
        sku: variant.sku,
        quantity,
        price: basePrice,
        customerPrice: product.posPrice,
        bulkPrice: product.sellingPrice,
        availableQuantity:
          warehouseStock.quantity - warehouseStock.reservedQuantity,
        warehouseStockId: warehouseStock.id,
        imageUrl: product.images?.[0],
      })
    },
    [addToCart, priceMode]
  )

  // Derived values from cart
  const totalItems = cart.totalItems
  const totalPrice = cart.totalPrice
  const items = cart.items

  // Reset state for new order
  const onNewOrder = React.useCallback(() => {
    setShowOrderTicket(false)
    setShowPaymentSelection(false)
    setShowCustomerForm(false)
    setCustomer(null)
    setLoyaltyPointsToRedeem(0)
    clearCart()
    setActiveTab("scan")
    refreshCartHolds()
  }, [clearCart, refreshCartHolds])

  const handleCheckout = React.useCallback(() => {
    if (items.length === 0) return
    setShowCustomerForm(true)
  }, [items.length])

  const handleCustomerSubmit = React.useCallback(
    async (customerData: POSCustomer, pointsToRedeem?: number) => {
      setCustomer(customerData)
      setLoyaltyPointsToRedeem(pointsToRedeem || 0)
      setShowCustomerForm(false)
      // Show payment method selection instead of creating order immediately
      setShowPaymentSelection(true)
    },
    []
  )

  // Handle payment method selection and create sale
  const handlePaymentMethodSelect = React.useCallback(
    async (paymentMethod: POSPaymentMethod) => {
      if (!customer) return
      if (paymentMethod === "LOAN" && !customer.id) {
        return
      }

      setShowPaymentSelection(false)

      // Create sale with selected payment method (no mapping needed - types match database)
      // Only apply loyalty points for registered customers (those with an id)
      const isWalkIn = !customer.id
      const result = await createSale({
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
        },
        items: items.map((item) => ({
          productId: item.productId,
          productVariantAssignmentId: item.productVariantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          unitPrice: item.price,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
        })),
        paymentMethod,
        // Walk-in customers (no id) don't use loyalty points
        loyaltyPointsToUse:
          !isWalkIn && loyaltyPointsToRedeem > 0
            ? loyaltyPointsToRedeem
            : undefined,
        notes: "POS Sale",
      })

      if (result.success) {
        setShowOrderTicket(true)
        refreshCartHolds()
      }
    },
    [items, createSale, customer, loyaltyPointsToRedeem, refreshCartHolds]
  )

  const handleCustomerSkip = React.useCallback(async () => {
    // Create default customer for walk-in (using format: phone number based on warehouse)
    // Walk-in customers have no id, so they won't get loyalty points
    const defaultCustomer: POSCustomer = {
      phone: "000-000-0000", // Default format as requested
      name: "Walk-in Customer",
      // No id - this indicates a walk-in customer who doesn't earn/use loyalty points
    }

    setCustomer(defaultCustomer)
    setLoyaltyPointsToRedeem(0) // Walk-in customers don't get loyalty points
    setShowCustomerForm(false)
    // Show payment method selection instead of creating order immediately
    setShowPaymentSelection(true)
  }, [])

  // Quick Sale: Walk-in customer + Cash payment + Auto-print receipt
  const handleQuickSale = React.useCallback(async () => {
    if (items.length === 0) return

    setIsQuickSaleProcessing(true)

    // Create sale with walk-in customer and cash payment (using silent hook)
    const result = await createQuickSale({
      customer: {
        name: "Walk-in Customer",
        phone: "000-000-0000",
      },
      items: items.map((item) => ({
        productId: item.productId,
        productVariantAssignmentId: item.productVariantAssignmentId,
        warehouseStockId: item.warehouseStockId,
        quantity: item.quantity,
        unitPrice: item.price,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
      })),
      paymentMethod: "CASH",
      notes: "Vente Rapide",
    })

    setIsQuickSaleProcessing(false)

    if (result.success && result.data) {
      // Auto-print receipt
      const printerWidth =
        (localStorage.getItem("thermal-printer-width") as "58mm" | "80mm") ||
        "80mm"
      const printed = printPOSReceipt(result.data, printerWidth)

      if (!printed) {
        toast({
          title: "Impression échouée",
          description: "Impossible d'ouvrir la fenêtre d'impression",
          variant: "destructive",
        })
      }

      // Reset for new order
      clearCart()
      refreshCartHolds()

      toast({
        title: "Vente créée",
        description: `Vente #${result.data.saleNumber} - ${result.data.totalAmount.toFixed(2)} DH`,
      })
    } else {
      toast({
        title: "Erreur",
        description: result.error || "Échec de la création de la vente",
        variant: "destructive",
      })
    }
  }, [items, createQuickSale, clearCart, refreshCartHolds])

  // Open cash drawer - placeholder for future implementation
  const handleOpenDrawer = React.useCallback(() => {
    toast({
      title: "Tiroir caisse",
      description: "Fonctionnalité bientôt disponible",
    })
  }, [])

  const handlePriceModeChange = React.useCallback(
    (mode: POSPriceMode) => {
      setPriceMode(mode)
      applyPriceMode(mode)
    },
    [applyPriceMode]
  )

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-3 border-b bg-card/50 px-4 py-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Price mode
            </p>
            <p className="text-sm font-medium">
              {priceMode === "customer"
                ? "Customer (POS) pricing"
                : "Bulk (seller) pricing"}
            </p>
          </div>
          <div className="inline-flex rounded-full border bg-background p-1">
            <Button
              type="button"
              variant={priceMode === "customer" ? "default" : "ghost"}
              size="sm"
              className="rounded-full"
              onClick={() => handlePriceModeChange("customer")}
            >
              Customer
            </Button>
            <Button
              type="button"
              variant={priceMode === "bulk" ? "default" : "ghost"}
              size="sm"
              className="rounded-full"
              onClick={() => handlePriceModeChange("bulk")}
            >
              Bulk
            </Button>
          </div>
        </div>
        {/* Scanner/Content Area */}
        <div className="flex-1 flex items-center justify-center overflow-hidden">
          {activeTab === "scan" ? (
            <div className="w-full max-w-md px-6">
              <QRScanner
                onScanSuccess={() => {}}
                cart={cart}
                addToCart={addToCart}
                priceMode={priceMode}
              />
            </div>
          ) : (
            <div className="w-full h-full p-4 overflow-auto">
              <ProductBrowser
                searchParams={productSearchParams}
                priceMode={priceMode}
                onAddToCart={handleAddToCart}
              />
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <div className="border-t bg-card/50 shrink-0">
          <div className="flex">
            <Button
              variant="ghost"
              className={cn(
                "flex-1 rounded-none h-16 flex-col gap-1 border-r",
                activeTab === "scan" &&
                  "bg-slate-900 text-white hover:bg-slate-800"
              )}
              onClick={() => setActiveTab("scan")}
            >
              <QrCode className="h-5 w-5" />
              <span className="text-xs font-medium">QR Scan</span>
            </Button>

            <Button
              variant="ghost"
              className={cn(
                "flex-1 rounded-none h-16 flex-col gap-1 border-r",
                activeTab === "grid" &&
                  "bg-slate-900 text-white hover:bg-slate-800"
              )}
              onClick={() => setActiveTab("grid")}
            >
              <Grid3X3 className="h-5 w-5" />
              <span className="text-xs font-medium">Browse</span>
            </Button>

            <Button
              variant="ghost"
              className="flex-1 rounded-none h-16 flex-col gap-1 border-r relative"
              onClick={() => setIsHoldDrawerOpen(true)}
            >
              <div className="relative">
                <ListChecks className="h-5 w-5" />
                {cartHolds.length > 0 && (
                  <div className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-semibold">
                    {cartHolds.length}
                  </div>
                )}
              </div>
              <span className="text-xs font-medium">Waiting list</span>
            </Button>

            <Button
              variant="ghost"
              className="flex-1 rounded-none h-16 flex-col gap-1"
              onClick={() => setShowCustomerForm(true)}
            >
              <User className="h-5 w-5" />
              <span className="text-xs font-medium">Customer</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Cart Sidebar - Always visible */}
      <div className="w-[22rem] xl:w-[26rem] border-l bg-card/30">
        <ShoppingCartComponent
          onCheckout={handleCheckout}
          onQuickSale={handleQuickSale}
          onOpenDrawer={handleOpenDrawer}
          isProcessing={isCreating}
          isQuickSaleProcessing={isQuickSaleProcessing}
          isSavingHold={isSavingHold}
          cart={cart}
          removeFromCart={removeFromCart}
          updateQuantity={updateQuantity}
          updatePrice={updatePrice}
          onClearCart={clearCart}
          onHoldCart={handleHoldCart}
          onOpenHoldDrawer={() => setIsHoldDrawerOpen(true)}
          holdCount={cartHolds.length}
        />
      </div>

      {/* Customer Form Modal */}
      {showCustomerForm && (
        <CustomerForm
          onSubmit={handleCustomerSubmit}
          onSkip={handleCustomerSkip}
          onCancel={() => setShowCustomerForm(false)}
          isLoading={isCreating}
          cartTotal={totalPrice}
        />
      )}

      {/* Payment Method Selection Modal */}
      {showPaymentSelection && customer && (
        <PaymentMethodSelection
          customer={customer}
          cartTotal={totalPrice}
          cartItemCount={totalItems}
          loyaltyPointsToRedeem={loyaltyPointsToRedeem}
          onPaymentMethodSelect={handlePaymentMethodSelect}
          onBack={() => {
            setShowPaymentSelection(false)
            setShowCustomerForm(true)
          }}
          isProcessing={isCreating}
        />
      )}

      {/* Order Ticket Modal */}
      {showOrderTicket && createdSale && (
        <OrderTicket order={createdSale} onClose={onNewOrder} />
      )}

      <CartHoldDrawer
        open={isHoldDrawerOpen}
        onOpenChange={setIsHoldDrawerOpen}
        holds={cartHolds}
        isLoading={isLoadingHolds}
        onResume={handleResumeHold}
        onCancel={handleCancelHold}
      />
    </div>
  )
}
