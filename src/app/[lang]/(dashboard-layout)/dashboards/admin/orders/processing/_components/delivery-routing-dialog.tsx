"use client"

import * as React from "react"
import { sendOrdersToDelivery } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { sendToInternalDelivery } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions"
import { toast } from "sonner"
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  Loader2,
  MapPin,
  Package,
  Search,
  Users,
  XCircle,
} from "lucide-react"

import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { formatPrice } from "@/lib/format"

interface DeliveryRoutingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orders: OrderWithRelations[]
  onComplete: () => void
}

type DeliveryType = "INTERNAL" | "EXTERNAL"
type ProcessingStep = "review" | "processing" | "results"

interface CategorizedOrder {
  order: OrderWithRelations
  suggestedType: DeliveryType
  selectedType: DeliveryType
  reason: string
  isLocalCity: boolean
  isInternalCompany: boolean
  warehouseName: string
}

interface ProcessingResult {
  type: DeliveryType
  processed: number
  errors: { orderNumber: string; message: string }[]
  trackingNumbers?: string[]
}

function categorizeOrders(orders: OrderWithRelations[]): CategorizedOrder[] {
  return orders.map((order) => {
    const isInternalCompany =
      order.fulfillmentWarehouse?.deliveryCompany?.isInternal === true

    const isLocalCity =
      order.deliveryFee?.warehouses?.some(
        (w) => w.warehouseId === order.fulfillmentWarehouseId
      ) ?? false

    const suggestedType: DeliveryType =
      isInternalCompany || isLocalCity ? "INTERNAL" : "EXTERNAL"

    const warehouseName = order.fulfillmentWarehouse?.name || "Unknown"

    let reason: string
    if (isInternalCompany) {
      reason = "Warehouse uses internal delivery"
    } else if (isLocalCity) {
      reason = `Same-city delivery (${order.deliveryFee?.city})`
    } else {
      reason = `Inter-city to ${order.deliveryFee?.city || "unknown"}`
    }

    return {
      order,
      suggestedType,
      selectedType: suggestedType,
      reason,
      isLocalCity,
      isInternalCompany,
      warehouseName,
    }
  })
}

/** Group orders by city for display */
function groupByCity(orders: CategorizedOrder[]) {
  const groups = new Map<
    string,
    { city: string; orders: CategorizedOrder[]; totalAmount: number }
  >()
  for (const item of orders) {
    const city = item.order.deliveryFee?.city || "Unknown"
    if (!groups.has(city)) {
      groups.set(city, { city, orders: [], totalAmount: 0 })
    }
    const group = groups.get(city)!
    group.orders.push(item)
    group.totalAmount += item.order.totalPrice
  }
  return Array.from(groups.values()).sort(
    (a, b) => b.orders.length - a.orders.length
  )
}

/** Parse error messages – actions format: "Order <number>: <message>" */
function parseErrors(
  errorMessages: string[]
): { orderNumber: string; message: string }[] {
  return errorMessages.map((err) => {
    const match = err.match(/Order\s+(#?\w+[-\w]*):\s*(.+)/i)
    if (match) {
      return { orderNumber: match[1]!, message: match[2]! }
    }
    return { orderNumber: "—", message: err }
  })
}

export function DeliveryRoutingDialog({
  open,
  onOpenChange,
  orders,
  onComplete,
}: DeliveryRoutingDialogProps) {
  const [isPending, startTransition] = React.useTransition()
  const [categorizedOrders, setCategorizedOrders] = React.useState<
    CategorizedOrder[]
  >([])
  const [step, setStep] = React.useState<ProcessingStep>("review")
  const [results, setResults] = React.useState<ProcessingResult[]>([])
  const [expandedCities, setExpandedCities] = React.useState<Set<string>>(
    new Set()
  )
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedOrders, setSelectedOrders] = React.useState<Set<number>>(
    new Set()
  )
  // Track whether we've already initialized for this dialog session
  // to prevent revalidation from resetting results
  const initializedRef = React.useRef(false)

  // Categorize orders when dialog first opens
  React.useEffect(() => {
    if (open && orders.length > 0 && !initializedRef.current) {
      initializedRef.current = true
      const categorized = categorizeOrders(orders)
      setCategorizedOrders(categorized)
      setStep("review")
      setResults([])
      setSearchQuery("")
      setSelectedOrders(new Set())
      const allCities = new Set<string>()
      categorized.forEach((c) => {
        const city = c.order.deliveryFee?.city || "Unknown"
        const prefix = c.selectedType === "INTERNAL" ? "internal" : "external"
        allCities.add(`${prefix}-${city}`)
      })
      setExpandedCities(allCities)
    }
    if (!open) {
      initializedRef.current = false
    }
  }, [open, orders])

  const internalOrders = categorizedOrders.filter(
    (c) => c.selectedType === "INTERNAL"
  )
  const externalOrders = categorizedOrders.filter(
    (c) => c.selectedType === "EXTERNAL"
  )

  const internalTotal = internalOrders.reduce(
    (sum, c) => sum + c.order.totalPrice,
    0
  )
  const externalTotal = externalOrders.reduce(
    (sum, c) => sum + c.order.totalPrice,
    0
  )

  // Filter orders by search
  const filterOrders = React.useCallback(
    (items: CategorizedOrder[]) => {
      if (!searchQuery.trim()) return items
      const q = searchQuery.toLowerCase()
      return items.filter(
        (c) =>
          c.order.orderNumber.toLowerCase().includes(q) ||
          c.order.customer?.name?.toLowerCase().includes(q) ||
          c.order.deliveryFee?.city?.toLowerCase().includes(q) ||
          c.order.fulfillmentWarehouse?.name?.toLowerCase().includes(q)
      )
    },
    [searchQuery]
  )

  const filteredInternal = filterOrders(internalOrders)
  const filteredExternal = filterOrders(externalOrders)

  const toggleSelectOrder = (orderId: number) => {
    setSelectedOrders((prev) => {
      const next = new Set(prev)
      if (next.has(orderId)) next.delete(orderId)
      else next.add(orderId)
      return next
    })
  }

  const toggleSelectAll = (orderIds: number[]) => {
    setSelectedOrders((prev) => {
      const allSelected = orderIds.every((id) => prev.has(id))
      const next = new Set(prev)
      if (allSelected) {
        orderIds.forEach((id) => next.delete(id))
      } else {
        orderIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  const switchSelectedTo = (toType: DeliveryType) => {
    setCategorizedOrders((prev) =>
      prev.map((c) => {
        if (!selectedOrders.has(c.order.id)) return c
        if (c.isInternalCompany) return c
        return { ...c, selectedType: toType }
      })
    )
    setSelectedOrders(new Set())
  }

  const toggleOrderType = (orderId: number) => {
    setCategorizedOrders((prev) =>
      prev.map((c) =>
        c.order.id === orderId
          ? {
              ...c,
              selectedType:
                c.selectedType === "INTERNAL" ? "EXTERNAL" : "INTERNAL",
            }
          : c
      )
    )
  }

  const bulkSwitchType = (
    fromType: DeliveryType,
    toType: DeliveryType,
    cityFilter?: string
  ) => {
    setCategorizedOrders((prev) =>
      prev.map((c) => {
        if (c.selectedType !== fromType) return c
        if (c.isInternalCompany) return c
        if (cityFilter && c.order.deliveryFee?.city !== cityFilter) return c
        return { ...c, selectedType: toType }
      })
    )
  }

  const toggleCityExpanded = (city: string) => {
    setExpandedCities((prev) => {
      const next = new Set(prev)
      if (next.has(city)) next.delete(city)
      else next.add(city)
      return next
    })
  }

  const handleProcess = () => {
    startTransition(async () => {
      setStep("processing")
      const processResults: ProcessingResult[] = []

      if (internalOrders.length > 0) {
        const internalIds = internalOrders.map((c) => c.order.id)
        const result = await sendToInternalDelivery({ orderIds: internalIds })

        if (result.success && result.data) {
          processResults.push({
            type: "INTERNAL",
            processed: result.data.created,
            errors: parseErrors(result.data.errors),
          })
        } else {
          processResults.push({
            type: "INTERNAL",
            processed: 0,
            errors: [
              {
                orderNumber: "All",
                message:
                  result.error || "Failed to process internal deliveries",
              },
            ],
          })
        }
      }

      if (externalOrders.length > 0) {
        const externalIds = externalOrders.map((c) => c.order.id)
        const result = await sendOrdersToDelivery({ orderIds: externalIds })

        if (result.success && result.data) {
          processResults.push({
            type: "EXTERNAL",
            processed: result.data.created,
            errors: parseErrors(result.data.errors),
            trackingNumbers: result.data.trackingNumbers,
          })
        } else {
          processResults.push({
            type: "EXTERNAL",
            processed: 0,
            errors: [
              {
                orderNumber: "All",
                message:
                  result.error || "Failed to process external deliveries",
              },
            ],
          })
        }
      }

      setResults(processResults)
      setStep("results")

      const totalProcessed = processResults.reduce(
        (sum, r) => sum + r.processed,
        0
      )
      const totalErrors = processResults.reduce(
        (sum, r) => sum + r.errors.length,
        0
      )

      if (totalProcessed > 0 && totalErrors === 0) {
        toast.success(
          `${totalProcessed} order(s) sent to delivery successfully`
        )
      } else if (totalProcessed > 0 && totalErrors > 0) {
        toast.warning(
          `${totalProcessed} sent, ${totalErrors} issue(s) — check details`
        )
      } else if (totalErrors > 0) {
        toast.error(`All ${totalErrors} order(s) had issues — check details`)
      }
    })
  }

  const handleClose = () => {
    onOpenChange(false)
    const totalProcessed = results.reduce((sum, r) => sum + r.processed, 0)
    if (totalProcessed > 0) {
      onComplete()
    }
  }

  const totalProcessed = results.reduce((sum, r) => sum + r.processed, 0)
  const totalErrors = results.reduce((sum, r) => sum + r.errors.length, 0)

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value && step === "processing") return
        onOpenChange(value)
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[1280px] h-[calc(100vh-4rem)] flex flex-col p-0 gap-0 overflow-hidden">
        {/* ─── HEADER ──────────────────────────────────────────── */}
        <div className="shrink-0 px-6 pt-5 pb-3 flex items-center gap-3">
          <DialogHeader className="flex-1 space-y-0">
            <DialogTitle className="text-base font-semibold">
              Send to Delivery · {categorizedOrders.length} orders
            </DialogTitle>
            <DialogDescription className="sr-only">
              Route orders to internal or external delivery
            </DialogDescription>
          </DialogHeader>

          {step !== "review" && (
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2 rounded-full",
                  "bg-muted-foreground/40"
                )}
              />
              <span
                className={cn(
                  "size-2 rounded-full",
                  step === "processing"
                    ? "bg-primary animate-pulse"
                    : "bg-muted-foreground/40"
                )}
              />
              <span
                className={cn(
                  "size-2 rounded-full",
                  step === "results"
                    ? "bg-primary"
                    : "bg-muted-foreground/20"
                )}
              />
            </div>
          )}
        </div>

        <Separator className="shrink-0" />

        {/* ─── REVIEW STEP ─────────────────────────────────────── */}
        {step === "review" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="shrink-0 px-6 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b bg-muted/30">
              {/* Select all + Summary pills */}
              <div className="flex items-center gap-3">
                {/* Global select all */}
                {(() => {
                  const allSwitchableIds = categorizedOrders
                    .filter((c) => !c.isInternalCompany)
                    .map((c) => c.order.id)
                  const allSelected =
                    allSwitchableIds.length > 0 &&
                    allSwitchableIds.every((id) => selectedOrders.has(id))
                  const someSelected = allSwitchableIds.some((id) =>
                    selectedOrders.has(id)
                  )
                  return (
                    <div className="flex items-center gap-1.5">
                      <Checkbox
                        checked={
                          allSelected
                            ? true
                            : someSelected
                              ? "indeterminate"
                              : false
                        }
                        onCheckedChange={() =>
                          toggleSelectAll(allSwitchableIds)
                        }
                        aria-label="Select all orders"
                        className="h-4 w-4"
                      />
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        All
                      </span>
                    </div>
                  )
                })()}
                <Separator orientation="vertical" className="h-5" />
                <div
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                    internalOrders.length > 0
                      ? "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300"
                      : "border-dashed text-muted-foreground"
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Internal</span>
                  <span className="ml-0.5 tabular-nums font-semibold">
                    {internalOrders.length}
                  </span>
                  {internalOrders.length > 0 && (
                    <span className="text-[10px] text-muted-foreground ml-0.5">
                      · {formatPrice(internalTotal)}
                    </span>
                  )}
                </div>
                <div
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                    externalOrders.length > 0
                      ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                      : "border-dashed text-muted-foreground"
                  )}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>External</span>
                  <span className="ml-0.5 tabular-nums font-semibold">
                    {externalOrders.length}
                  </span>
                  {externalOrders.length > 0 && (
                    <span className="text-[10px] text-muted-foreground ml-0.5">
                      · {formatPrice(externalTotal)}
                    </span>
                  )}
                </div>
              </div>

              {/* Search */}
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search order, city, customer…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>

            {/* Warning: local orders routed externally */}
            {categorizedOrders.some(
              (c) => c.isLocalCity && c.selectedType === "EXTERNAL"
            ) && (
              <div className="shrink-0 px-6 py-2 bg-amber-50 dark:bg-amber-950/30 border-b">
                <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  Some local-city orders are routed externally — switch them if
                  needed.
                </div>
              </div>
            )}

            {/* Scrollable list */}
            <ScrollArea className="flex-1 min-h-0">
              <div className="px-6 py-4 space-y-5">
                {filteredInternal.length > 0 && (
                  <OrderSection
                    type="INTERNAL"
                    orders={filteredInternal}
                    allOrders={internalOrders}
                    expandedCities={expandedCities}
                    onToggleCityExpanded={toggleCityExpanded}
                    onToggleOrder={toggleOrderType}
                    onBulkSwitch={bulkSwitchType}
                    selectedOrders={selectedOrders}
                    onToggleSelect={toggleSelectOrder}
                    onToggleSelectAll={toggleSelectAll}
                  />
                )}

                {filteredExternal.length > 0 && (
                  <OrderSection
                    type="EXTERNAL"
                    orders={filteredExternal}
                    allOrders={externalOrders}
                    expandedCities={expandedCities}
                    onToggleCityExpanded={toggleCityExpanded}
                    onToggleOrder={toggleOrderType}
                    onBulkSwitch={bulkSwitchType}
                    selectedOrders={selectedOrders}
                    onToggleSelect={toggleSelectOrder}
                    onToggleSelectAll={toggleSelectAll}
                  />
                )}

                {filteredInternal.length === 0 &&
                  filteredExternal.length === 0 && (
                    <div className="text-center py-16 text-muted-foreground text-sm">
                      {searchQuery
                        ? "No orders match your search"
                        : "No orders to process"}
                    </div>
                  )}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* ─── PROCESSING STEP ─────────────────────────────────── */}
        {step === "processing" && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
              <div>
                <p className="font-medium">Sending orders to delivery…</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Processing{" "}
                  {internalOrders.length > 0 &&
                    `${internalOrders.length} internal`}
                  {internalOrders.length > 0 &&
                    externalOrders.length > 0 &&
                    " and "}
                  {externalOrders.length > 0 &&
                    `${externalOrders.length} external`}{" "}
                  order(s)
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ─── RESULTS STEP ────────────────────────────────────── */}
        {step === "results" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Summary banner */}
            <div
              className={cn(
                "shrink-0 mx-6 mt-4 rounded-lg border p-4",
                totalErrors === 0
                  ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30"
                  : totalProcessed > 0
                    ? "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
                    : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
              )}
            >
              <div className="flex items-center gap-3">
                {totalErrors === 0 ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                ) : totalProcessed > 0 ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600 shrink-0" />
                )}
                <div>
                  <p className="font-semibold text-sm">
                    {totalErrors === 0
                      ? `All ${totalProcessed} order(s) sent successfully`
                      : totalProcessed > 0
                        ? `${totalProcessed} sent, ${totalErrors} issue(s)`
                        : `Failed to send ${totalErrors} order(s)`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {results
                      .filter((r) => r.processed > 0)
                      .map(
                        (r) =>
                          `${r.processed} ${r.type === "INTERNAL" ? "internal" : "external"}`
                      )
                      .join(", ") || "No orders were processed"}
                  </p>
                </div>
              </div>
            </div>

            <ScrollArea className="flex-1 min-h-0">
              <div className="px-6 py-4 space-y-3">
                {results.map((result) => (
                  <div
                    key={result.type}
                    className="rounded-lg border overflow-hidden"
                  >
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/50">
                      {result.type === "INTERNAL" ? (
                        <Users className="h-4 w-4 text-green-600" />
                      ) : (
                        <Building2 className="h-4 w-4 text-blue-600" />
                      )}
                      <span className="font-medium text-sm">
                        {result.type === "INTERNAL"
                          ? "Internal Delivery"
                          : "External Delivery"}
                      </span>
                      <div className="ml-auto flex items-center gap-2">
                        {result.processed > 0 && (
                          <Badge
                            variant="secondary"
                            className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                          >
                            <Check className="mr-1 h-3 w-3" />
                            {result.processed} sent
                          </Badge>
                        )}
                        {result.errors.length > 0 && (
                          <Badge
                            variant="secondary"
                            className="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                          >
                            <XCircle className="mr-1 h-3 w-3" />
                            {result.errors.length} failed
                          </Badge>
                        )}
                      </div>
                    </div>

                    {result.errors.length > 0 && (
                      <div className="border-t px-4 py-2.5 bg-red-50/50 dark:bg-red-950/20 space-y-1.5">
                        {result.errors.map((err, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 text-xs"
                          >
                            <AlertCircle className="h-3.5 w-3.5 mt-0.5 text-red-500 shrink-0" />
                            <div>
                              <span className="font-mono font-medium text-red-700 dark:text-red-400">
                                {err.orderNumber}
                              </span>
                              <span className="text-red-600 dark:text-red-300 ml-1.5">
                                — {err.message}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {result.processed > 0 &&
                      result.trackingNumbers &&
                      result.trackingNumbers.length > 0 && (
                        <div className="border-t px-4 py-2">
                          <p className="text-xs text-muted-foreground">
                            Tracking:{" "}
                            {result.trackingNumbers.slice(0, 5).join(", ")}
                            {result.trackingNumbers.length > 5 &&
                              ` +${result.trackingNumbers.length - 5} more`}
                          </p>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* ─── FOOTER ──────────────────────────────────────────── */}
        <div className="shrink-0 border-t bg-background px-6 py-3 flex items-center gap-2">
          {step === "review" && (
            <>
              {/* Selection actions (left side) */}
              {selectedOrders.size > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {selectedOrders.size} selected
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5 border-green-200 text-green-700 hover:bg-green-50 dark:border-green-800 dark:text-green-300 dark:hover:bg-green-950/40"
                    onClick={() => switchSelectedTo("INTERNAL")}
                  >
                    <Users className="h-3 w-3" />
                    → Internal
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40"
                    onClick={() => switchSelectedTo("EXTERNAL")}
                  >
                    <Building2 className="h-3 w-3" />
                    → External
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => setSelectedOrders(new Set())}
                  >
                    Clear
                  </Button>
                </div>
              )}

              <div className="ml-auto flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleProcess}
                  disabled={isPending || categorizedOrders.length === 0}
                >
                  <Package className="mr-2 h-4 w-4" />
                  Send {categorizedOrders.length} Order(s)
                </Button>
              </div>
            </>
          )}
          {step === "processing" && (
            <Button size="sm" disabled className="ml-auto">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing…
            </Button>
          )}
          {step === "results" && (
            <Button size="sm" onClick={handleClose} className="ml-auto">
              {totalProcessed > 0 ? "Done" : "Close"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Order Section ──────────────────────────────────────────────────────────

interface OrderSectionProps {
  type: DeliveryType
  orders: CategorizedOrder[]
  allOrders: CategorizedOrder[]
  expandedCities: Set<string>
  onToggleCityExpanded: (city: string) => void
  onToggleOrder: (orderId: number) => void
  onBulkSwitch: (
    fromType: DeliveryType,
    toType: DeliveryType,
    cityFilter?: string
  ) => void
  selectedOrders: Set<number>
  onToggleSelect: (orderId: number) => void
  onToggleSelectAll: (orderIds: number[]) => void
}

function OrderSection({
  type,
  orders,
  allOrders,
  expandedCities,
  onToggleCityExpanded,
  onToggleOrder,
  onBulkSwitch,
  selectedOrders,
  onToggleSelect,
  onToggleSelectAll,
}: OrderSectionProps) {
  const prefix = type === "INTERNAL" ? "internal" : "external"
  const targetType: DeliveryType =
    type === "INTERNAL" ? "EXTERNAL" : "INTERNAL"
  const hasSwitchable =
    type === "INTERNAL"
      ? allOrders.some((c) => !c.isInternalCompany)
      : allOrders.some((c) => c.isLocalCity)

  return (
    <div className="space-y-2">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          {type === "INTERNAL" ? (
            <Users className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Building2 className="h-3.5 w-3.5 text-blue-600" />
          )}
          {type === "INTERNAL" ? "Internal" : "External"} Delivery
        </h4>
        {hasSwitchable && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[11px] px-2 text-muted-foreground"
            onClick={() => onBulkSwitch(type, targetType)}
          >
            <ArrowLeftRight className="mr-1 h-3 w-3" />
            {type === "INTERNAL"
              ? "Move all to External"
              : "Move locals to Internal"}
          </Button>
        )}
      </div>

      {/* City groups */}
      <div className="space-y-2">
        {groupByCity(orders).map(
          ({ city, orders: cityOrders, totalAmount }) => (
            <CityGroup
              key={`${prefix}-${city}`}
              city={city}
              orders={cityOrders}
              totalAmount={totalAmount}
              type={type}
              isExpanded={expandedCities.has(`${prefix}-${city}`)}
              onToggleExpand={() =>
                onToggleCityExpanded(`${prefix}-${city}`)
              }
              onToggleOrder={onToggleOrder}
              onBulkSwitch={(toType) => onBulkSwitch(type, toType, city)}
              selectedOrders={selectedOrders}
              onToggleSelect={onToggleSelect}
              onToggleSelectAll={onToggleSelectAll}
            />
          )
        )}
      </div>
    </div>
  )
}

// ─── City Group Sub-Component ───────────────────────────────────────────────

interface CityGroupProps {
  city: string
  orders: CategorizedOrder[]
  totalAmount: number
  type: DeliveryType
  isExpanded: boolean
  onToggleExpand: () => void
  onToggleOrder: (orderId: number) => void
  onBulkSwitch: (toType: DeliveryType) => void
  selectedOrders: Set<number>
  onToggleSelect: (orderId: number) => void
  onToggleSelectAll: (orderIds: number[]) => void
}

function CityGroup({
  city,
  orders,
  totalAmount,
  type,
  isExpanded,
  onToggleExpand,
  onToggleOrder,
  onBulkSwitch,
  selectedOrders,
  onToggleSelect,
  onToggleSelectAll,
}: CityGroupProps) {
  const switchableOrders = orders.filter((c) => !c.isInternalCompany)
  const switchableIds = switchableOrders.map((c) => c.order.id)
  const targetType: DeliveryType =
    type === "INTERNAL" ? "EXTERNAL" : "INTERNAL"
  const hasLocalOrders = orders.some((c) => c.isLocalCity)

  return (
    <div className="rounded-lg border bg-card overflow-hidden">
      {/* City header */}
      <button
        type="button"
        className="flex items-center w-full gap-2 px-3 py-2.5 text-left hover:bg-muted/50 transition-colors"
        onClick={onToggleExpand}
      >
        {isExpanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="text-sm font-medium">{city}</span>

        {hasLocalOrders && type === "EXTERNAL" && (
          <Badge
            variant="outline"
            className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-700 dark:text-amber-400"
          >
            Local
          </Badge>
        )}

        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          {orders.length} order(s) · {formatPrice(totalAmount)}
        </span>
      </button>

      {/* Expanded table */}
      {isExpanded && (
        <div className="border-t">
          {/* Column header */}
          <div className="grid grid-cols-[28px_1.5fr_1fr_minmax(70px,110px)_minmax(60px,90px)_32px] gap-3 px-3 py-1.5 bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground font-medium select-none items-center">
            <Checkbox
              checked={
                switchableIds.length > 0 &&
                switchableIds.every((id) => selectedOrders.has(id))
                  ? true
                  : switchableIds.some((id) => selectedOrders.has(id))
                    ? "indeterminate"
                    : false
              }
              onCheckedChange={() =>
                onToggleSelectAll(switchableIds)
              }
              aria-label="Select all switchable orders in this city"
              className="h-3.5 w-3.5"
            />
            <span>Order</span>
            <span>Warehouse</span>
            <span className="text-right">Amount</span>
            <span className="text-center">Type</span>
            <span />
          </div>

          {/* Rows */}
          <div className="divide-y divide-border/50">
            {orders.map(
              ({ order, isInternalCompany, isLocalCity, reason }) => (
                <div
                  key={order.id}
                  className={cn(
                    "grid grid-cols-[28px_1.5fr_1fr_minmax(70px,110px)_minmax(60px,90px)_32px] gap-3 items-center px-3 py-2 text-xs transition-colors",
                    selectedOrders.has(order.id)
                      ? "bg-primary/5"
                      : "hover:bg-muted/20"
                  )}
                >
                  {/* Checkbox */}
                  <div className="flex justify-center">
                    {!isInternalCompany ? (
                      <Checkbox
                        checked={selectedOrders.has(order.id)}
                        onCheckedChange={() => onToggleSelect(order.id)}
                        aria-label={`Select order ${order.orderNumber}`}
                        className="h-3.5 w-3.5"
                      />
                    ) : (
                      <span />
                    )}
                  </div>

                  {/* Order */}
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="font-mono font-medium shrink-0">
                      #{order.orderNumber}
                    </span>
                    <span className="text-muted-foreground truncate">
                      {order.customer?.name}
                    </span>
                  </div>

                  {/* Warehouse */}
                  <span className="text-muted-foreground truncate text-[11px]">
                    {order.fulfillmentWarehouse?.name}
                  </span>

                  {/* Price */}
                  <span className="text-right font-medium tabular-nums">
                    {formatPrice(order.totalPrice)}
                  </span>

                  {/* Route badge */}
                  <div className="flex justify-center">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          {isInternalCompany ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 border-green-300 text-green-700 dark:text-green-400"
                            >
                              Internal
                            </Badge>
                          ) : isLocalCity ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-700 dark:text-amber-400"
                            >
                              Same City
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0"
                            >
                              Inter-city
                            </Badge>
                          )}
                        </TooltipTrigger>
                        <TooltipContent side="left">
                          <p className="text-xs">{reason}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>

                  {/* Toggle */}
                  <div className="flex justify-center">
                    {!isInternalCompany ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => onToggleOrder(order.id)}
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="left">
                            <p className="text-xs">
                              Switch to{" "}
                              {type === "INTERNAL" ? "External" : "Internal"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : (
                      <span />
                    )}
                  </div>
                </div>
              )
            )}
          </div>

          {/* Bulk switch for city */}
          {switchableOrders.length > 1 && (
            <div className="border-t px-3 py-1.5 bg-muted/20 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[11px] px-2 text-muted-foreground"
                onClick={(e) => {
                  e.stopPropagation()
                  onBulkSwitch(targetType)
                }}
              >
                <ArrowLeftRight className="mr-1 h-2.5 w-2.5" />
                Switch all to{" "}
                {targetType === "INTERNAL" ? "Internal" : "External"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
