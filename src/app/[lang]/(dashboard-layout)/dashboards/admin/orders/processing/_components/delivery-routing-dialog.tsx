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
  Truck,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  // Track whether we've already initialized for this dialog session
  // to prevent revalidation from resetting results
  const initializedRef = React.useRef(false)

  // Categorize orders when dialog first opens
  // Uses a ref to prevent server action revalidation from resetting state
  React.useEffect(() => {
    if (open && orders.length > 0 && !initializedRef.current) {
      initializedRef.current = true
      const categorized = categorizeOrders(orders)
      setCategorizedOrders(categorized)
      setStep("review")
      setResults([])
      // Auto-expand all cities for visibility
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
        if (c.isInternalCompany) return c // Can't switch internal-only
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

      // Process internal deliveries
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

      // Process external deliveries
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

      // Summary toast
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
        // Prevent closing during processing; allow only on review or results via button
        if (!value && step === "processing") return
        onOpenChange(value)
      }}
    >
      <DialogContent className="w-[820px] max-h-[85vh] flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            Send to Delivery
            <Badge variant="secondary" className="ml-2">
              {categorizedOrders.length} order(s)
            </Badge>
          </DialogTitle>
          <DialogDescription>
            {step === "review" &&
              "Review routing decisions before sending orders to delivery."}
            {step === "processing" && "Processing orders…"}
            {step === "results" &&
              "Processing complete — review results below."}
          </DialogDescription>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1",
              step === "review"
                ? "bg-primary text-primary-foreground"
                : "bg-muted"
            )}
          >
            1. Review
          </span>
          <ChevronRight className="h-3 w-3" />
          <span
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1",
              step === "processing"
                ? "bg-primary text-primary-foreground"
                : step === "results"
                  ? "bg-muted"
                  : "bg-muted text-muted-foreground/50"
            )}
          >
            2. Send
          </span>
          <ChevronRight className="h-3 w-3" />
          <span
            className={cn(
              "flex items-center gap-1 rounded-full px-2.5 py-1",
              step === "results"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground/50"
            )}
          >
            3. Results
          </span>
        </div>

        <Separator />

        {/* ─── REVIEW STEP ─────────────────────────────────────── */}
        {step === "review" && (
          <div className="flex-1 min-h-0 space-y-4">
            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3">
              {/* Internal card */}
              <div
                className={cn(
                  "rounded-lg border-2 p-3 transition-colors",
                  internalOrders.length > 0
                    ? "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/30"
                    : "border-dashed border-muted"
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-green-600" />
                  <span className="font-semibold text-sm">Internal</span>
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                  >
                    {internalOrders.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Our delivery personnel
                </p>
                {internalOrders.length > 0 && (
                  <p className="mt-1 text-sm font-medium">
                    {formatPrice(internalTotal)} COD
                  </p>
                )}
              </div>

              {/* External card */}
              <div
                className={cn(
                  "rounded-lg border-2 p-3 transition-colors",
                  externalOrders.length > 0
                    ? "border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/30"
                    : "border-dashed border-muted"
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  <span className="font-semibold text-sm">External</span>
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                  >
                    {externalOrders.length}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Delivery company API
                </p>
                {externalOrders.length > 0 && (
                  <p className="mt-1 text-sm font-medium">
                    {formatPrice(externalTotal)} COD
                  </p>
                )}
              </div>
            </div>

            {/* Order list grouped by city */}
            <ScrollArea className="flex-1 max-h-[45vh]">
              <div className="space-y-2 pr-3">
                {/* Internal section */}
                {internalOrders.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between sticky top-0 bg-background z-10 py-1">
                      <h4 className="text-sm font-semibold flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-green-600" />
                        Internal Delivery
                      </h4>
                      {internalOrders.some((c) => !c.isInternalCompany) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs"
                          onClick={() => bulkSwitchType("INTERNAL", "EXTERNAL")}
                        >
                          <ArrowLeftRight className="mr-1 h-3 w-3" />
                          Move all to External
                        </Button>
                      )}
                    </div>
                    {groupByCity(internalOrders).map(
                      ({ city, orders: cityOrders, totalAmount }) => (
                        <CityGroup
                          key={`internal-${city}`}
                          city={city}
                          orders={cityOrders}
                          totalAmount={totalAmount}
                          type="INTERNAL"
                          isExpanded={expandedCities.has(`internal-${city}`)}
                          onToggleExpand={() =>
                            toggleCityExpanded(`internal-${city}`)
                          }
                          onToggleOrder={toggleOrderType}
                          onBulkSwitch={(toType) =>
                            bulkSwitchType("INTERNAL", toType, city)
                          }
                        />
                      )
                    )}
                  </div>
                )}

                {internalOrders.length > 0 && externalOrders.length > 0 && (
                  <Separator className="my-2" />
                )}

                {/* External section */}
                {externalOrders.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between sticky top-0 bg-background z-10 py-1">
                      <h4 className="text-sm font-semibold flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-blue-600" />
                        External Delivery
                      </h4>
                      {externalOrders.some((c) => c.isLocalCity) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs"
                          onClick={() => bulkSwitchType("EXTERNAL", "INTERNAL")}
                        >
                          <ArrowLeftRight className="mr-1 h-3 w-3" />
                          Move locals to Internal
                        </Button>
                      )}
                    </div>
                    {groupByCity(externalOrders).map(
                      ({ city, orders: cityOrders, totalAmount }) => (
                        <CityGroup
                          key={`external-${city}`}
                          city={city}
                          orders={cityOrders}
                          totalAmount={totalAmount}
                          type="EXTERNAL"
                          isExpanded={expandedCities.has(`external-${city}`)}
                          onToggleExpand={() =>
                            toggleCityExpanded(`external-${city}`)
                          }
                          onToggleOrder={toggleOrderType}
                          onBulkSwitch={(toType) =>
                            bulkSwitchType("EXTERNAL", toType, city)
                          }
                        />
                      )
                    )}
                  </div>
                )}

                {categorizedOrders.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No orders to process
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Hint: local-city orders routed externally */}
            {categorizedOrders.some(
              (c) => c.isLocalCity && c.selectedType === "EXTERNAL"
            ) && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs dark:border-amber-900 dark:bg-amber-950">
                <div className="flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 mt-0.5 text-amber-600 shrink-0" />
                  <p className="text-amber-800 dark:text-amber-200">
                    Some orders go to cities covered by the warehouse for local
                    delivery but are routed externally. You can switch them to
                    internal if needed.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── PROCESSING STEP ─────────────────────────────────── */}
        {step === "processing" && (
          <div className="flex-1 flex items-center justify-center py-12">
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
          <div className="flex-1 min-h-0 space-y-4">
            {/* Results summary banner */}
            <div
              className={cn(
                "rounded-lg border-2 p-4",
                totalErrors === 0
                  ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30"
                  : totalProcessed > 0
                    ? "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
                    : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
              )}
            >
              <div className="flex items-center gap-3">
                {totalErrors === 0 ? (
                  <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
                ) : totalProcessed > 0 ? (
                  <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0" />
                ) : (
                  <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                )}
                <div>
                  <p className="font-semibold">
                    {totalErrors === 0
                      ? `All ${totalProcessed} order(s) sent successfully!`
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

            {/* Per-type result details */}
            <ScrollArea className="max-h-[40vh]">
              <div className="space-y-3 pr-3">
                {results.map((result) => (
                  <div
                    key={result.type}
                    className="rounded-lg border overflow-hidden"
                  >
                    {/* Header */}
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

                    {/* Error details — THE KEY IMPROVEMENT */}
                    {result.errors.length > 0 && (
                      <div className="border-t">
                        <div className="px-4 py-2.5 bg-red-50/50 dark:bg-red-950/20">
                          <p className="text-xs font-medium text-red-700 dark:text-red-400 mb-2">
                            Failed Orders:
                          </p>
                          <div className="space-y-1.5">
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
                        </div>
                      </div>
                    )}

                    {/* Tracking numbers */}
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

        <Separator />

        {/* Footer */}
        <DialogFooter className="gap-2 sm:gap-0">
          {step === "review" && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleProcess}
                disabled={isPending || categorizedOrders.length === 0}
              >
                <Package className="mr-2 h-4 w-4" />
                Send {categorizedOrders.length} Order(s)
              </Button>
            </>
          )}
          {step === "processing" && (
            <Button disabled>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing…
            </Button>
          )}
          {step === "results" && (
            <Button onClick={handleClose}>
              {totalProcessed > 0 ? "Done" : "Close"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
}: CityGroupProps) {
  const hasLocalOrders = orders.some((c) => c.isLocalCity)
  const switchableOrders = orders.filter((c) => !c.isInternalCompany)
  const targetType: DeliveryType =
    type === "INTERNAL" ? "EXTERNAL" : "INTERNAL"

  return (
    <div
      className={cn(
        "rounded-lg border transition-colors",
        type === "INTERNAL"
          ? "border-green-100 dark:border-green-900/50"
          : "border-blue-100 dark:border-blue-900/50"
      )}
    >
      {/* City header — collapsible */}
      <button
        type="button"
        className="flex items-center w-full gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors rounded-t-lg"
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
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-700 dark:text-amber-400"
                >
                  Local
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs">
                  This city is covered by the warehouse for local delivery
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        <span className="ml-auto text-xs text-muted-foreground">
          {orders.length} order(s) · {formatPrice(totalAmount)}
        </span>
      </button>

      {/* Expanded order list */}
      {isExpanded && (
        <div className="border-t">
          {/* Bulk action row for this city */}
          {switchableOrders.length > 0 && (
            <div className="px-3 py-1.5 bg-muted/30 border-b flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">
                {switchableOrders.length} switchable order(s)
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-5 text-[11px] px-2"
                onClick={(e) => {
                  e.stopPropagation()
                  onBulkSwitch(targetType)
                }}
              >
                <ArrowLeftRight className="mr-1 h-2.5 w-2.5" />
                Switch to {targetType === "INTERNAL" ? "Internal" : "External"}
              </Button>
            </div>
          )}

          <div className="divide-y">
            {orders.map(
              ({ order, isInternalCompany, isLocalCity, reason }) => (
                <div
                  key={order.id}
                  className="flex items-center gap-3 px-3 py-2 text-xs hover:bg-muted/30 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium">
                        #{order.orderNumber}
                      </span>
                      <span className="text-muted-foreground truncate">
                        {order.customer?.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-muted-foreground">
                      <span>{order.fulfillmentWarehouse?.name}</span>
                      <span>·</span>
                      <span className="font-medium text-foreground">
                        {formatPrice(order.totalPrice)}
                      </span>
                    </div>
                  </div>

                  {/* Reason badge */}
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        {isInternalCompany ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-green-300 text-green-700 dark:text-green-400 shrink-0"
                          >
                            Internal Only
                          </Badge>
                        ) : isLocalCity ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-amber-300 text-amber-700 dark:text-amber-400 shrink-0"
                          >
                            Same City
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[10px] shrink-0"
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

                  {/* Toggle button */}
                  {!isInternalCompany && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 shrink-0"
                      onClick={() => onToggleOrder(order.id)}
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  )
}
