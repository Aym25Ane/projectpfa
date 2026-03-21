"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createOrder } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions"
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Package,
  ShoppingCart,
  User,
  Warehouse,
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
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { CustomerInfoForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form"
import { OrderCartTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-cart-table"
import { OrderNotesForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-notes-form"
import { OrderProductDialog } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-dialog"
import { OrderProductGrid } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-grid"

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

  // ── Core State ──
  const [selectedWarehouseId, setSelectedWarehouseId] = React.useState<number>()
  const [customerInfo, setCustomerInfo] = React.useState<CustomerInfo | null>(
    null
  )
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>([])
  const [orderNotes, setOrderNotes] = React.useState("")
  const [isConfirmed, setIsConfirmed] = React.useState(false)
  const [forceConfirmed, setForceConfirmed] = React.useState(false)
  const [forceReasons, setForceReasons] = React.useState<string[]>([])
  const [ackForceConfirmed, setAckForceConfirmed] = React.useState(false)
  const [isCreatingOrder, setIsCreatingOrder] = React.useState(false)

  // ── Product Dialog State ──
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  // ── Section visibility ──
  const [isCustomerOpen, setIsCustomerOpen] = React.useState(true)

  // ── Refs ──
  const productsRef = React.useRef<HTMLDivElement>(null)

  // ── Memos ──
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
    (value: number) => formatAmount(value, { signDisplay: "always" }),
    [formatAmount]
  )

  // ── Dictionary Refs ──
  const stepsDictionary = dictionary?.steps
  const summaryDictionary = dictionary?.summary
  const totalsDictionary = summaryDictionary?.totals
  const profitDictionary = summaryDictionary?.profit
  const buttonsDictionary = dictionary?.buttons
  const customerFormDictionary = dictionary?.customerForm
  const productSelectionDictionary = dictionary?.productSelection
  const productDialogDictionary = dictionary?.productDialog
  const cartTableDictionary = dictionary?.cartTable
  const notesFormDictionary = dictionary?.notesForm
  const forceConfirmDictionary = dictionary?.forceConfirm

  // ── Helpers ──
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
      (acc, [key, value]) => acc.replace(new RegExp(`{${key}}`, "g"), value),
      template
    )
  }

  // ── Auto-select first warehouse ──
  React.useEffect(() => {
    if (warehouses.length > 0 && !selectedWarehouseId) {
      setSelectedWarehouseId(warehouses[0].id)
    }
  }, [warehouses, selectedWarehouseId])

  // ── Derived State ──
  const isCustomerInfoComplete = !!(
    customerInfo &&
    customerInfo.name &&
    customerInfo.phone &&
    customerInfo.address &&
    customerInfo.city
  )

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const deliveryFee = customerInfo?.deliveryFee || 0

  const totalCostPrice = cartItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )
  const totalSellingPrice = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee

  const canShowProducts = !!(selectedWarehouseId && isCustomerInfoComplete)

  // ── Auto-collapse customer when products ready ──
  const [hasAutoCollapsed, setHasAutoCollapsed] = React.useState(false)
  React.useEffect(() => {
    if (canShowProducts && !hasAutoCollapsed) {
      setHasAutoCollapsed(true)
      setIsCustomerOpen(false)
      setTimeout(() => {
        productsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }, 150)
    }
  }, [canShowProducts, hasAutoCollapsed])

  // ── Handlers ──
  const handleWarehouseSelect = (warehouseId: number) => {
    setSelectedWarehouseId(warehouseId)
    setCartItems([])
  }

  const handleCustomerInfoComplete = React.useCallback((info: CustomerInfo) => {
    setCustomerInfo(info)
    const isForce = info.riskDecision === "FORCE_CONFIRMED"
    setForceConfirmed(isForce)
    setForceReasons(info.riskReasons ?? [])
    if (isForce) {
      setIsConfirmed(false)
    } else {
      setAckForceConfirmed(false)
    }
  }, [])

  const handleAddToCart = (item: OrderCartItem) => {
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (c) => c.variantAssignmentId === item.variantAssignmentId
      )
      if (idx >= 0) {
        const updated = [...prev]
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + item.quantity,
          customPrice: item.customPrice,
        }
        return updated
      }
      return [...prev, item]
    })
  }

  const handleRemoveFromCart = (variantAssignmentId: number) => {
    setCartItems((prev) =>
      prev.filter((item) => item.variantAssignmentId !== variantAssignmentId)
    )
  }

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

  const handleViewProductDetails = (productId: number) => {
    setSelectedProductId(productId)
    setIsProductDialogOpen(true)
  }

  const handleCloseProductDialog = () => {
    setSelectedProductId(null)
    setIsProductDialogOpen(false)
  }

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

    if (forceConfirmed && !ackForceConfirmed) {
      toast({
        title:
          dictionary?.toasts?.forceConfirmAckRequired?.title ??
          "Acknowledgement required",
        description:
          dictionary?.toasts?.forceConfirmAckRequired?.description ??
          "Please acknowledge Force Confirmed liability before creating this order.",
        variant: "destructive",
      })
      return
    }

    setIsCreatingOrder(true)
    try {
      const orderData = {
        warehouseId: selectedWarehouseId,
        customerId: customerInfo.id,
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
          sellingPrice: item.customPrice,
        })),
        deliveryFeeId: customerInfo.deliveryFeeId || 1,
        deliveryFeeAmount: customerInfo.deliveryFee || 0,
        paymentMethod: "CASH_ON_DELIVERY" as const,
        status: forceConfirmed
          ? ("FORCE_CONFIRMED" as const)
          : isConfirmed
            ? ("CONFIRMED" as const)
            : ("NOT_CONFIRMED" as const),
        notes: orderNotes || undefined,
      }

      const result = await createOrder(orderData)

      if (result.success) {
        const orderNumber = result.orderNumber ?? "#"
        const totalItemsCreated = result.totalItems ?? totalItems
        toast({
          title:
            dictionary?.toasts?.success?.title ?? "Order Created Successfully",
          description:
            formatTemplate(dictionary?.toasts?.success?.description, {
              orderNumber,
              itemCount: totalItemsCreated.toString(),
            }) ??
            `Order ${orderNumber} has been created with ${totalItemsCreated} items.`,
        })
        router.push(localizedOrdersPath)
      } else {
        throw new Error(result.error || "Failed to create order")
      }
    } catch (error) {
      console.error("Failed to create order:", error)
      toast({
        title: dictionary?.toasts?.error?.title ?? "Order Creation Failed",
        description:
          error instanceof Error && error.message
            ? error.message
            : (dictionary?.toasts?.error?.defaultDescription ??
              "An unexpected error occurred"),
        variant: "destructive",
      })
    } finally {
      setIsCreatingOrder(false)
    }
  }

  // ── Computed Labels ──
  const formattedTotalValue = formatAmount(totalSellingPrice)
  const createButtonLabel =
    buttonsDictionary?.create?.replace("{total}", formattedTotalValue) ??
    `Create Order (${formattedTotalValue})`
  const creatingButtonLabel = buttonsDictionary?.creating ?? "Creating Order…"

  return (
    <div className="space-y-3">
      {/* ── Warehouse — compact inline bar ── */}
      <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
        <div className="shrink-0 rounded-lg bg-primary/10 p-2">
          <Warehouse className="h-4 w-4 text-primary" />
        </div>
        <Select
          value={selectedWarehouseId?.toString() || ""}
          onValueChange={(value) => handleWarehouseSelect(parseInt(value))}
        >
          <SelectTrigger className="h-9 w-auto min-w-[180px] border-0 bg-transparent shadow-none focus:ring-0">
            <SelectValue
              placeholder={
                dictionary?.warehouseSelector?.placeholder ?? "Choose warehouse"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {warehouses.map((warehouse) => (
              <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  <span>{warehouse.name}</span>
                  <span className="text-muted-foreground">
                    ({warehouse.city})
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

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
              {stepsDictionary?.customer?.title?.replace(/^\d+\.\s*/, "") ??
                "Customer Information"}
            </span>
            {isCustomerInfoComplete && (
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
        {/* Content stays mounted — hidden via CSS to preserve form state */}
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
              warehouseId={selectedWarehouseId}
              onCustomerInfoComplete={handleCustomerInfoComplete}
              disabled={!selectedWarehouseId}
              dictionary={customerFormDictionary}
              locale={locale}
            />
          </div>
        </div>
      </section>

      {/* ── Products ── */}
      <section ref={productsRef} className="scroll-mt-4">
        {canShowProducts ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-2.5 p-4">
              <div className="shrink-0 rounded-full bg-primary/10 p-1.5 text-primary">
                <Package className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold">
                {stepsDictionary?.products?.title?.replace(/^\d+\.\s*/, "") ??
                  "Products"}
              </span>
              {totalItems > 0 && (
                <Badge className="border-0 bg-primary/10 text-xs text-primary hover:bg-primary/20">
                  {formatItemsBadge(totalItems)}
                </Badge>
              )}
            </div>
            <div className="border-t px-4 pb-4 pt-3">
              <OrderProductGrid
                warehouseId={selectedWarehouseId!}
                cartItems={cartItems}
                onViewProductDetails={handleViewProductDetails}
                hideTotalValue
                dictionary={productSelectionDictionary}
                locale={locale}
              />
            </div>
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
          </div>
        ) : (
          <div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {stepsDictionary?.products?.requirements ??
                "Complete warehouse and customer info first"}
            </p>
          </div>
        )}
      </section>

      {/* ── Cart ── */}
      {cartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-orange-100 p-1.5 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {stepsDictionary?.cart?.title?.replace(/^\d+\.\s*/, "") ?? "Cart"}
            </span>
            <Badge className="border-0 bg-orange-100 text-xs text-orange-700 hover:bg-orange-200 dark:bg-orange-500/20 dark:text-orange-400">
              {formatItemsBadge(totalItems)}
            </Badge>
          </div>
          <div className="border-t px-4 pb-4 pt-3">
            <OrderCartTable
              items={cartItems}
              deliveryFee={deliveryFee}
              onRemoveItem={handleRemoveFromCart}
              onUpdateItem={handleUpdateCartItem}
              dictionary={cartTableDictionary}
            />
          </div>
        </section>
      )}

      {/* ── Notes + Summary + Create ── */}
      {cartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card p-4 space-y-4">
          <OrderNotesForm
            value={orderNotes}
            onChange={setOrderNotes}
            dictionary={notesFormDictionary}
          />

          <Separator />

          {/* Summary — grid layout prevents horizontal overflow */}
          <div className="grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
            <div className="rounded-lg bg-muted/50 p-2.5">
              <span className="text-xs text-muted-foreground">
                {totalsDictionary?.items ?? "Cost"}
              </span>
              <p className="font-semibold tabular-nums">
                {formatAmount(totalCostPrice)}
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-2.5">
              <span className="text-xs text-muted-foreground">
                {totalsDictionary?.deliveryFee ?? "Delivery"}
              </span>
              <p className="font-semibold tabular-nums">
                {formatAmount(deliveryFee)}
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
                {profitDictionary?.title ?? "Profit"}
              </span>
              <p
                className={cn(
                  "font-semibold tabular-nums",
                  sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                )}
              >
                {formatProfitAmount(sellerProfit)}
              </p>
            </div>
            <div className="rounded-lg bg-primary/5 p-2.5">
              <span className="text-xs text-muted-foreground">Total</span>
              <p className="font-bold tabular-nums text-primary">
                {formattedTotalValue}
              </p>
            </div>
          </div>

          {/* Confirm checkbox */}
          {forceConfirmed && (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900">
              <AlertDescription className="space-y-2">
                <p className="font-medium">
                  {forceConfirmDictionary?.alertTitle ??
                    "Force Confirmed order detected"}
                </p>
                {forceReasons.length > 0 ? (
                  <p className="text-xs">{forceReasons.join(" • ")}</p>
                ) : null}
                <p className="text-xs">
                  {forceConfirmDictionary?.liabilityNote ??
                    "If this client refuses delivery (رفض), the return fee will be charged to you."}
                </p>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="ack-force-confirmed"
                    checked={ackForceConfirmed}
                    onCheckedChange={(checked) =>
                      setAckForceConfirmed(checked === true)
                    }
                  />
                  <label
                    htmlFor="ack-force-confirmed"
                    className="text-xs font-medium"
                  >
                    {forceConfirmDictionary?.ackLabel ??
                      "I understand and accept seller liability for refusal returns."}
                  </label>
                </div>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex items-center gap-2">
            <Checkbox
              id="confirm-order"
              checked={isConfirmed}
              disabled={forceConfirmed}
              onCheckedChange={(checked) => setIsConfirmed(checked === true)}
            />
            <label
              htmlFor="confirm-order"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {forceConfirmed
                ? (forceConfirmDictionary?.statusForcedLabel ??
                  "Status set to Force Confirmed by risk policy")
                : (stepsDictionary?.notes?.confirmLabel ?? "Mark as confirmed")}
            </label>
          </div>

          {/* Create button */}
          <Button
            onClick={handleCreateOrder}
            disabled={
              isCreatingOrder ||
              cartItems.length === 0 ||
              (forceConfirmed && !ackForceConfirmed)
            }
            size="lg"
            className="w-full touch-manipulation"
          >
            {isCreatingOrder ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {creatingButtonLabel}
              </>
            ) : (
              createButtonLabel
            )}
          </Button>
        </section>
      )}
    </div>
  )
}
