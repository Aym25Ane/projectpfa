"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { createDeliveryNoteBL } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { formatDeliveryCopy } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { toast } from "sonner"
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  Plus,
  Truck,
  Zap,
} from "lucide-react"

import type { NewInternalParcelForBL } from "../_lib/internal-bl-actions"
import type { NewParcelForBL } from "../_lib/queries"
import type { SelfGenNewParcelForBL } from "../_lib/self-generated-bl-actions"

import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PermissionGate } from "@/components/auth/permission-gate"
import { createInternalDeliveryNoteBL } from "../_lib/internal-bl-actions"
import { createSelfGeneratedBLForDeliveryOrders } from "../_lib/self-generated-bl-actions"

interface UnifiedAddBLContentProps {
  externalParcelCount: number
  externalParcels: NewParcelForBL[]
  internalParcelCount: number
  internalParcels: NewInternalParcelForBL[]
  selfGenParcelCount: number
  selfGenParcels: SelfGenNewParcelForBL[]
  locale: string
  dictionary: Record<string, any>
}

type DeliveryType = "external" | "internal" | "self-generated"

export function UnifiedAddBLContent({
  externalParcelCount,
  externalParcels,
  internalParcelCount,
  internalParcels,
  selfGenParcelCount,
  selfGenParcels,
  dictionary,
}: UnifiedAddBLContentProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = React.useState<DeliveryType>(
    selfGenParcelCount > 0
      ? "self-generated"
      : internalParcelCount > 0
        ? "internal"
        : "external"
  )
  const [showParcelList, setShowParcelList] = React.useState(false)
  const [selectedExternalIds, setSelectedExternalIds] = React.useState<
    Set<string>
  >(new Set())
  const [selectedInternalIds, setSelectedInternalIds] = React.useState<
    Set<string>
  >(new Set())
  const [selectedSelfGenIds, setSelectedSelfGenIds] = React.useState<
    Set<string>
  >(new Set())
  const [isPending, startTransition] = React.useTransition()
  const [createdBL, setCreatedBL] = React.useState<{
    ref: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
    count: number
    type: DeliveryType
  } | null>(null)

  // External delivery validation
  const selectedExternalParcels = externalParcels.filter((p) =>
    selectedExternalIds.has(p.id)
  )
  const selectedExternalCompanies = new Set(
    selectedExternalParcels.map((p) => p.company?.id)
  )
  const canCreateExternalBL =
    selectedExternalIds.size > 0 && selectedExternalCompanies.size <= 1

  // Internal delivery validation
  const selectedInternalParcels = internalParcels.filter((p) =>
    selectedInternalIds.has(p.id)
  )
  const selectedInternalWarehouses = new Set(
    selectedInternalParcels.map((p) => p.warehouseId)
  )
  const canCreateInternalBL =
    selectedInternalIds.size > 0 && selectedInternalWarehouses.size <= 1

  // Self-generated delivery validation
  const selectedSelfGenParcels = selfGenParcels.filter((p) =>
    selectedSelfGenIds.has(p.id)
  )
  const selectedSelfGenCompanies = new Set(
    selectedSelfGenParcels.map((p) => p.company?.id)
  )
  const selectedSelfGenWarehouses = new Set(
    selectedSelfGenParcels.map((p) => p.warehouseId)
  )
  const canCreateSelfGenBL =
    selectedSelfGenIds.size > 0 &&
    selectedSelfGenCompanies.size <= 1 &&
    selectedSelfGenWarehouses.size <= 1

  const handleSelectAllExternal = () => {
    if (selectedExternalIds.size === externalParcels.length) {
      setSelectedExternalIds(new Set())
    } else {
      setSelectedExternalIds(new Set(externalParcels.map((p) => p.id)))
    }
  }

  const handleSelectExternal = (id: string) => {
    const newSelected = new Set(selectedExternalIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedExternalIds(newSelected)
  }

  const handleSelectAllInternal = () => {
    if (selectedInternalIds.size === internalParcels.length) {
      setSelectedInternalIds(new Set())
    } else {
      setSelectedInternalIds(new Set(internalParcels.map((p) => p.id)))
    }
  }

  const handleSelectInternal = (id: string) => {
    const newSelected = new Set(selectedInternalIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedInternalIds(newSelected)
  }

  const handleSelectAllSelfGen = () => {
    if (selectedSelfGenIds.size === selfGenParcels.length) {
      setSelectedSelfGenIds(new Set())
    } else {
      setSelectedSelfGenIds(new Set(selfGenParcels.map((p) => p.id)))
    }
  }

  const handleSelectSelfGen = (id: string) => {
    const newSelected = new Set(selectedSelfGenIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedSelfGenIds(newSelected)
  }

  const handleCreateExternalBL = () => {
    if (!canCreateExternalBL) return

    startTransition(async () => {
      const result = await createDeliveryNoteBL({
        deliveryOrderIds: Array.from(selectedExternalIds),
      })

      if (!result.success) {
        toast.error(result.error ?? dictionary.createFailed ?? "Failed to create BL")
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({ ref: deliveryNoteRef, pdfUrls, count, type: "external" })
      toast.success(
        formatDeliveryCopy(
          dictionary.createSuccess ??
            "BL {ref} created successfully with {count} parcel(s)",
          { ref: deliveryNoteRef, count }
        )
      )
      setSelectedExternalIds(new Set())
    })
  }

  const handleCreateInternalBL = () => {
    if (!canCreateInternalBL) return

    startTransition(async () => {
      const result = await createInternalDeliveryNoteBL({
        internalDeliveryIds: Array.from(selectedInternalIds),
      })

      if (!result.success) {
        toast.error(
          result.error ??
            dictionary.createInternalFailed ??
            "Failed to create internal BL"
        )
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({ ref: deliveryNoteRef, pdfUrls, count, type: "internal" })
      toast.success(
        formatDeliveryCopy(
          dictionary.createInternalSuccess ??
            "Internal BL {ref} created successfully with {count} parcel(s)",
          { ref: deliveryNoteRef, count }
        )
      )
      setSelectedInternalIds(new Set())
    })
  }

  const handleCreateSelfGenBL = () => {
    if (!canCreateSelfGenBL) return

    startTransition(async () => {
      const result = await createSelfGeneratedBLForDeliveryOrders({
        deliveryOrderIds: Array.from(selectedSelfGenIds),
      })

      if (!result.success) {
        toast.error(
          result.error ??
            dictionary.createSelfGeneratedFailed ??
            "Failed to create self-generated BL"
        )
        return
      }

      const { deliveryNoteRef, pdfUrls, count } = result.data!
      setCreatedBL({
        ref: deliveryNoteRef,
        pdfUrls,
        count,
        type: "self-generated",
      })
      toast.success(
        formatDeliveryCopy(
          dictionary.createSuccess ??
            "BL {ref} created successfully with {count} parcel(s)",
          { ref: deliveryNoteRef, count }
        )
      )
      setSelectedSelfGenIds(new Set())
    })
  }

  const handleDialogClose = () => {
    setCreatedBL(null)
    setShowParcelList(false)
    router.refresh()
  }

  const totalParcelCount =
    externalParcelCount + internalParcelCount + selfGenParcelCount

  if (!showParcelList) {
    // Initial view: Show counts and Add BL button
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-6">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2">
              <Package className="h-6 w-6 text-primary" />
              {dictionary.title ?? "New Parcels Ready for BL"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-3 gap-4">
              {/* External Delivery Card */}
              <div
                className={cn(
                  "rounded-lg border p-4 text-center",
                  externalParcelCount > 0
                    ? "border-blue-200 bg-blue-50/50"
                    : "border-muted"
                )}
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Truck className="h-5 w-5 text-blue-600" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {dictionary.external ?? "External"}
                  </span>
                </div>
                <div className="text-3xl font-bold text-blue-600">
                  {externalParcelCount}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dictionary.externalHint ?? "API-based BL"}
                </p>
              </div>

              {/* Self-Generated Card */}
              <div
                className={cn(
                  "rounded-lg border p-4 text-center",
                  selfGenParcelCount > 0
                    ? "border-orange-200 bg-orange-50/50"
                    : "border-muted"
                )}
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Zap className="h-5 w-5 text-orange-600" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {dictionary.selfGenerated ?? "Self-Gen"}
                  </span>
                </div>
                <div className="text-3xl font-bold text-orange-600">
                  {selfGenParcelCount}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dictionary.selfGeneratedHint ?? "Self-generated BL"}
                </p>
              </div>

              {/* Internal Delivery Card */}
              <div
                className={cn(
                  "rounded-lg border p-4 text-center",
                  internalParcelCount > 0
                    ? "border-green-200 bg-green-50/50"
                    : "border-muted"
                )}
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Building2 className="h-5 w-5 text-green-600" />
                  <span className="text-sm font-medium text-muted-foreground">
                    {dictionary.internal ?? "Internal"}
                  </span>
                </div>
                <div className="text-3xl font-bold text-green-600">
                  {internalParcelCount}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {dictionary.internalHint ?? "Internal delivery BL"}
                </p>
              </div>
            </div>

            {/* Total */}
            <div className="text-center py-4 border-t">
              <p className="text-sm text-muted-foreground mb-2">
                {dictionary.totalReady ?? "Total Ready"}
              </p>
              <div className="text-5xl font-bold text-primary">
                {totalParcelCount}
              </div>
              <p className="text-muted-foreground mt-2">
                {totalParcelCount === 0
                  ? dictionary.noneReady ??
                    "No new parcels available for BL creation"
                  : totalParcelCount === 1
                    ? dictionary.readySingle ??
                      "parcel ready to be added to a Bon de Livraison"
                    : dictionary.readyPlural ??
                      "parcels ready to be added to a Bon de Livraison"}
              </p>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={totalParcelCount === 0}
              onClick={() => setShowParcelList(true)}
            >
              <Plus className="mr-2 h-5 w-5" />
              {dictionary.addButton ?? "Add New BL"}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Parcel selection view with tabs
  return (
    <div className="space-y-4">
      {/* Success Dialog */}
      <Dialog open={!!createdBL} onOpenChange={() => handleDialogClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              {formatDeliveryCopy(
                dictionary.successTitle ?? "{type}BL Created Successfully",
                {
                  type:
                    createdBL?.type === "internal"
                      ? (dictionary.successTypeInternal ?? "Internal ")
                      : "",
                }
              )}
            </DialogTitle>
            <DialogDescription>
              {createdBL &&
                formatDeliveryCopy(
                  dictionary.successDescription ??
                    "Bon de Livraison {ref} has been created with {count} parcel(s).",
                  {
                    ref: createdBL.ref,
                    count: createdBL.count,
                  }
                )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm font-medium">
              {dictionary.downloadOptions ?? "Download Options:"}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.standard, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                {dictionary.standardPdf ?? "Standard PDF (BL)"}
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.labelsA4, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                {dictionary.labelsA4 ?? "Labels A4"}
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() =>
                  window.open(createdBL?.pdfUrls.labels10x10, "_blank")
                }
              >
                <Download className="mr-2 h-4 w-4" />
                {dictionary.labels10x10 ?? "Labels 10x10cm"}
                <ExternalLink className="ml-auto h-3 w-3" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleDialogClose}>
              {dictionary.done ?? "Done"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Header with back button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            {dictionary.selectionTitle ?? "Select Parcels for BL"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {dictionary.selectionDescription ??
              "Choose parcels to include in the Bon de Livraison"}
          </p>
        </div>
        <Button variant="outline" onClick={() => setShowParcelList(false)}>
          {dictionary.back ?? "Back"}
        </Button>
      </div>

      {/* Tabs for External/Self-Generated/Internal */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as DeliveryType)}
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="external" className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            {dictionary.external ?? "External"} ({externalParcelCount})
          </TabsTrigger>
          <TabsTrigger
            value="self-generated"
            className="flex items-center gap-2"
          >
            <Zap className="h-4 w-4" />
            {dictionary.selfGenerated ?? "Self-Gen"} ({selfGenParcelCount})
          </TabsTrigger>
          <TabsTrigger value="internal" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            {dictionary.internal ?? "Internal"} ({internalParcelCount})
          </TabsTrigger>
        </TabsList>

        {/* External Parcels Tab */}
        <TabsContent value="external" className="space-y-4">
          {/* Actions bar */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {formatDeliveryCopy(
                dictionary.selectedSummary ??
                  "{selected} of {total} parcel(s) selected",
                {
                  selected: selectedExternalIds.size,
                  total: externalParcels.length,
                }
              )}
            </p>
            <PermissionGate permission="delivery:manage">
              <Button
                onClick={handleCreateExternalBL}
                disabled={isPending || !canCreateExternalBL}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                {formatDeliveryCopy(
                  dictionary.createExternal ??
                    "Create External BL ({count})",
                  { count: selectedExternalIds.size }
                )}
              </Button>
            </PermissionGate>
          </div>

          {/* Validation message */}
          {selectedExternalCompanies.size > 1 && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {dictionary.mixedCompanies ??
                "Selected parcels belong to different delivery companies. Please select parcels from the same company."}
            </div>
          )}

          {/* External Parcel table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedExternalIds.size === externalParcels.length &&
                        externalParcels.length > 0
                      }
                      onCheckedChange={handleSelectAllExternal}
                      aria-label={dictionary.selectAll ?? "Select all"}
                    />
                  </TableHead>
                  <TableHead>{dictionary.table?.tracking ?? "Tracking"}</TableHead>
                  <TableHead>{dictionary.table?.order ?? "Order"}</TableHead>
                  <TableHead>
                    {dictionary.table?.recipient ?? "Recipient"}
                  </TableHead>
                  <TableHead>{dictionary.table?.city ?? "City"}</TableHead>
                  <TableHead>{dictionary.table?.company ?? "Company"}</TableHead>
                  <TableHead className="text-right">
                    {dictionary.table?.cod ?? "COD Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {externalParcels.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      {dictionary.table?.emptyExternal ??
                        "No external parcels available for BL"}
                    </TableCell>
                  </TableRow>
                ) : (
                  externalParcels.map((parcel) => (
                    <TableRow
                      key={parcel.id}
                      className={
                        selectedExternalIds.has(parcel.id) ? "bg-muted/50" : ""
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedExternalIds.has(parcel.id)}
                          onCheckedChange={() =>
                            handleSelectExternal(parcel.id)
                          }
                          aria-label={formatDeliveryCopy(
                            dictionary.selectParcel ?? "Select {value}",
                            { value: parcel.trackingNumber ?? parcel.id }
                          )}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {parcel.trackingNumber}
                      </TableCell>
                      <TableCell>{parcel.order?.orderNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {parcel.recipientName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {parcel.recipientPhone}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{parcel.recipientCity}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{parcel.company?.name}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPrice(parcel.codAmount || 0)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Self-Generated Parcels Tab */}
        <TabsContent value="self-generated" className="space-y-4">
          {/* Actions bar */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {formatDeliveryCopy(
                dictionary.selectedSummary ??
                  "{selected} of {total} parcel(s) selected",
                {
                  selected: selectedSelfGenIds.size,
                  total: selfGenParcels.length,
                }
              )}
            </p>
            <PermissionGate permission="bl:manage">
              <Button
                onClick={handleCreateSelfGenBL}
                disabled={isPending || !canCreateSelfGenBL}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                {formatDeliveryCopy(
                  dictionary.createSelfGenerated ?? "Generate BL ({count})",
                  { count: selectedSelfGenIds.size }
                )}
              </Button>
            </PermissionGate>
          </div>

          {/* Validation messages */}
          {selectedSelfGenCompanies.size > 1 && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {dictionary.mixedCompanies ??
                "Selected parcels belong to different delivery companies. Please select parcels from the same company."}
            </div>
          )}
          {selectedSelfGenWarehouses.size > 1 && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {dictionary.mixedWarehouses ??
                "Selected parcels belong to different warehouses. Please select parcels from the same warehouse."}
            </div>
          )}

          {/* Self-Gen Parcel table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedSelfGenIds.size === selfGenParcels.length &&
                        selfGenParcels.length > 0
                      }
                      onCheckedChange={handleSelectAllSelfGen}
                      aria-label={dictionary.selectAll ?? "Select all"}
                    />
                  </TableHead>
                  <TableHead>{dictionary.table?.tracking ?? "Tracking"}</TableHead>
                  <TableHead>{dictionary.table?.order ?? "Order"}</TableHead>
                  <TableHead>
                    {dictionary.table?.recipient ?? "Recipient"}
                  </TableHead>
                  <TableHead>{dictionary.table?.city ?? "City"}</TableHead>
                  <TableHead>{dictionary.table?.company ?? "Company"}</TableHead>
                  <TableHead>
                    {dictionary.table?.warehouse ?? "Warehouse"}
                  </TableHead>
                  <TableHead className="text-right">
                    {dictionary.table?.cod ?? "COD Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selfGenParcels.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      {dictionary.table?.emptySelfGenerated ??
                        "No parcels available for self-generated BL"}
                    </TableCell>
                  </TableRow>
                ) : (
                  selfGenParcels.map((parcel) => (
                    <TableRow
                      key={parcel.id}
                      className={
                        selectedSelfGenIds.has(parcel.id) ? "bg-muted/50" : ""
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedSelfGenIds.has(parcel.id)}
                          onCheckedChange={() => handleSelectSelfGen(parcel.id)}
                          aria-label={formatDeliveryCopy(
                            dictionary.selectParcel ?? "Select {value}",
                            { value: parcel.trackingNumber ?? parcel.id }
                          )}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {parcel.trackingNumber}
                      </TableCell>
                      <TableCell>{parcel.order?.orderNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {parcel.recipientName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {parcel.recipientPhone}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{parcel.recipientCity}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="border-orange-200 text-orange-700"
                        >
                          {parcel.company?.name}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {parcel.warehouse?.name}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPrice(parcel.codAmount || 0)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* Internal Parcels Tab */}
        <TabsContent value="internal" className="space-y-4">
          {/* Actions bar */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {formatDeliveryCopy(
                dictionary.selectedSummary ??
                  "{selected} of {total} parcel(s) selected",
                {
                  selected: selectedInternalIds.size,
                  total: internalParcels.length,
                }
              )}
            </p>
            <PermissionGate permission="bl:manage">
              <Button
                onClick={handleCreateInternalBL}
                disabled={isPending || !canCreateInternalBL}
              >
                {isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                {formatDeliveryCopy(
                  dictionary.createInternal ??
                    "Create Internal BL ({count})",
                  { count: selectedInternalIds.size }
                )}
              </Button>
            </PermissionGate>
          </div>

          {/* Validation message */}
          {selectedInternalWarehouses.size > 1 && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {dictionary.mixedWarehouses ??
                "Selected parcels belong to different warehouses. Please select parcels from the same warehouse."}
            </div>
          )}

          {/* Internal Parcel table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedInternalIds.size === internalParcels.length &&
                        internalParcels.length > 0
                      }
                      onCheckedChange={handleSelectAllInternal}
                      aria-label={dictionary.selectAll ?? "Select all"}
                    />
                  </TableHead>
                  <TableHead>
                    {dictionary.table?.deliveryNumber ?? "Delivery #"}
                  </TableHead>
                  <TableHead>{dictionary.table?.order ?? "Order"}</TableHead>
                  <TableHead>
                    {dictionary.table?.recipient ?? "Recipient"}
                  </TableHead>
                  <TableHead>{dictionary.table?.city ?? "City"}</TableHead>
                  <TableHead>
                    {dictionary.table?.warehouse ?? "Warehouse"}
                  </TableHead>
                  <TableHead className="text-right">
                    {dictionary.table?.cod ?? "COD Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {internalParcels.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      {dictionary.table?.emptyInternal ??
                        "No internal parcels available for BL"}
                    </TableCell>
                  </TableRow>
                ) : (
                  internalParcels.map((parcel) => (
                    <TableRow
                      key={parcel.id}
                      className={
                        selectedInternalIds.has(parcel.id) ? "bg-muted/50" : ""
                      }
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedInternalIds.has(parcel.id)}
                          onCheckedChange={() =>
                            handleSelectInternal(parcel.id)
                          }
                          aria-label={formatDeliveryCopy(
                            dictionary.selectParcel ?? "Select {value}",
                            { value: parcel.deliveryNumber }
                          )}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {parcel.deliveryNumber}
                      </TableCell>
                      <TableCell>{parcel.order?.orderNumber}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {parcel.order?.customer?.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {parcel.recipientPhone}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{parcel.recipientCity}</TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="bg-green-100 text-green-700"
                        >
                          {parcel.warehouse?.name}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPrice(parcel.codAmount || 0)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
