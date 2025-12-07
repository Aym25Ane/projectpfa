"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { Grid3X3, QrCode, ShoppingCart, User } from "lucide-react"

import type { POSPaymentMethod } from "@prisma/client"
import type { POSCustomer, POSProduct, ProductSearchParams } from "../types"

import { cn } from "@/lib/utils"

import { useCart } from "../_hooks/use-cart"
import { usePOSSale } from "../_hooks/use-pos-sale"
import { Button } from "@/components/ui/button"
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

  const {
    cart,
    addToCart,
    removeFromCart,
    updateQuantity,
    updatePrice,
    clearCart,
  } = useCart()
  const { createSale, isCreating, createdSale } = usePOSSale()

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
      addToCart({
        productId: product.id,
        productVariantAssignmentId: variantAssignment.id,
        productName: product.name,
        variantName,
        sku: variant.sku,
        quantity,
        price: product.posPrice, // Use POS price for warehouse sales
        availableQuantity:
          warehouseStock.quantity - warehouseStock.reservedQuantity,
        warehouseStockId: warehouseStock.id,
        imageUrl: product.images?.[0],
      })
    },
    [addToCart]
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
  }, [clearCart])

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

      setShowPaymentSelection(false)

      // Create sale with selected payment method (no mapping needed - types match database)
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
        loyaltyPointsToUse:
          loyaltyPointsToRedeem > 0 ? loyaltyPointsToRedeem : undefined,
        notes: "POS Sale",
      })

      if (result.success) {
        setShowOrderTicket(true)
      }
    },
    [items, createSale, customer, loyaltyPointsToRedeem]
  )

  const handleCustomerSkip = React.useCallback(async () => {
    // Create default customer for walk-in (using format: phone number based on warehouse)
    const defaultCustomer: POSCustomer = {
      phone: "000-000-0000", // Default format as requested
      name: "Walk-in Customer",
    }

    setCustomer(defaultCustomer)
    setShowCustomerForm(false)
    // Show payment method selection instead of creating order immediately
    setShowPaymentSelection(true)
  }, [])

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Scanner/Content Area */}
        <div className="flex-1 flex items-center justify-center overflow-hidden">
          {activeTab === "scan" ? (
            <div className="w-full max-w-md px-6">
              <QRScanner
                onScanSuccess={() => {}}
                cart={cart}
                addToCart={addToCart}
              />
            </div>
          ) : (
            <div className="w-full h-full p-4 overflow-auto">
              <ProductBrowser
                searchParams={productSearchParams}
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
              onClick={handleCheckout}
              disabled={items.length === 0}
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {totalItems > 0 && (
                  <div className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-semibold">
                    {totalItems}
                  </div>
                )}
              </div>
              <span className="text-xs font-medium">Cart</span>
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
      <div className="w-80 xl:w-96 border-l bg-card/30">
        <ShoppingCartComponent
          onCheckout={handleCheckout}
          isProcessing={isCreating}
          cart={cart}
          removeFromCart={removeFromCart}
          updateQuantity={updateQuantity}
          updatePrice={updatePrice}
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
    </div>
  )
}
