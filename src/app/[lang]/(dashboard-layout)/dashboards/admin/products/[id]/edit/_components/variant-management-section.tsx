"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import { toast } from "sonner"
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react"

import { VariantType } from "@prisma/client"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { ProductWithRelations } from "../types"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { MultiSelect } from "@/components/ui/multi-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  addVariantToProductAction,
  getAvailableVariantsAction,
  removeVariantFromProductAction,
  toggleVariantActiveAction,
  updateProductVariantType,
} from "../_lib/actions"

interface VariantManagementSectionProps {
  product: ProductWithRelations
  variantType?: string
  onVariantsChange: () => void
  dictionary: AdminDashboardDictionary["products"]
  locale: LocaleType
}

export function VariantManagementSection({
  product,
  variantType: variantTypeProp,
  onVariantsChange,
  dictionary,
}: VariantManagementSectionProps) {
  const [isPending, startTransition] = useTransition()
  const [isUpdatingType, startUpdateTypeTransition] = useTransition()
  const [localVariantType, setLocalVariantType] = useState(
    variantTypeProp ?? (product.variantType as string)
  )

  useEffect(() => {
    setLocalVariantType(variantTypeProp ?? (product.variantType as string))
  }, [variantTypeProp, product.variantType])
  const [availableVariants, setAvailableVariants] = useState<any[]>([])
  const [selectedNewVariants, setSelectedNewVariants] = useState<string[]>([])
  const [loadingAvailable, setLoadingAvailable] = useState(false)
  const [showAddSection, setShowAddSection] = useState(false)
  const vmDict = dictionary.edit.variantManagement
  const createDict = dictionary.create
  const editDict = dictionary.edit
  const formatCountMessage = (template: string, count: number) =>
    template.replace("{count}", count.toString())

  // Process current assignments with safety information
  const currentVariants = product.productVariantAssignments.map(
    (assignment) => ({
      id: assignment.id,
      productVariantId: assignment.productVariantId,
      productVariant: assignment.productVariant,
      isActive: assignment.isActive,
      canDelete:
        assignment._count.warehouseStocks === 0 &&
        assignment._count.purchases === 0 &&
        assignment._count.orderItems === 0 &&
        assignment._count.stockMovements === 0,
      hasRelations:
        assignment._count.warehouseStocks > 0 ||
        assignment._count.purchases > 0 ||
        assignment._count.orderItems > 0 ||
        assignment._count.stockMovements > 0,
      relationCounts: {
        barcodes: assignment._count.barcodes,
        warehouseStocks: assignment._count.warehouseStocks,
        purchases: assignment._count.purchases,
        orderItems: assignment._count.orderItems,
        stockMovements: assignment._count.stockMovements,
      },
    })
  )

  const canChangeVariantType = currentVariants.length === 0

  const safeToDeleteCount = currentVariants.filter((v) => v.canDelete).length
  const protectedCount = currentVariants.filter((v) => !v.canDelete).length

  const activeVariantType = localVariantType

  const fetchAvailableVariants = useCallback(async () => {
    setLoadingAvailable(true)
    try {
      const result = await getAvailableVariantsAction({
        variantType: activeVariantType,
        excludeProductId: product.id,
      })

      if (result.success && result.data) {
        setAvailableVariants(result.data)
      } else {
        setAvailableVariants([])
        toast.error(result.error ?? vmDict.toasts.fetchError)
      }
    } catch (error) {
      console.error("Error fetching available variants:", error)
      setAvailableVariants([])
      toast.error(vmDict.toasts.fetchError)
    } finally {
      setLoadingAvailable(false)
    }
  }, [activeVariantType, product.id, vmDict.toasts.fetchError])

  // Load available variants on mount
  useEffect(() => {
    fetchAvailableVariants()
  }, [fetchAvailableVariants])

  const handleAddVariants = async () => {
    if (selectedNewVariants.length === 0) return

    startTransition(async () => {
      try {
        let successCount = 0
        let errorCount = 0

        for (const variantIdString of selectedNewVariants) {
          const variantId = parseInt(variantIdString)

          try {
            const result = await addVariantToProductAction({
              productId: product.id,
              variantId: variantId,
            })

            if (result.success) {
              successCount++
            } else {
              errorCount++
              console.error("Failed to add variant:", result.error)
            }
          } catch (error) {
            errorCount++
            console.error("Error adding variant:", error)
          }
        }

        if (successCount > 0) {
          toast.success(
            formatCountMessage(vmDict.toasts.addSuccess, successCount)
          )
          setSelectedNewVariants([])
          setShowAddSection(false)
          await fetchAvailableVariants() // Refresh available variants
          onVariantsChange() // Refresh parent form
        }

        if (errorCount > 0) {
          toast.error(formatCountMessage(vmDict.toasts.addError, errorCount))
        }
      } catch (error) {
        console.error("Error in bulk add variants:", error)
        toast.error(vmDict.toasts.unexpectedError)
      }
    })
  }

  const handleRemoveVariant = async (
    assignmentId: number,
    canDelete: boolean
  ) => {
    if (!canDelete) {
      toast.error(vmDict.toasts.cannotRemoveProtected)
      return
    }

    startTransition(async () => {
      try {
        const result = await removeVariantFromProductAction({
          productId: product.id,
          assignmentId: assignmentId,
        })

        if (result.success) {
          toast.success(vmDict.toasts.removeSuccess)
          await fetchAvailableVariants() // Refresh available variants
          onVariantsChange() // Refresh parent form
        } else {
          toast.error(result.error || vmDict.toasts.removeError)
        }
      } catch (error) {
        console.error("Error removing variant:", error)
        toast.error(vmDict.toasts.unexpectedError)
      }
    })
  }

  const handleToggleActive = async (
    assignmentId: number,
    currentActive: boolean
  ) => {
    startTransition(async () => {
      try {
        const result = await toggleVariantActiveAction({
          assignmentId: assignmentId,
          isActive: !currentActive,
        })

        if (result.success) {
          toast.success(
            currentActive
              ? vmDict.toasts.toggleSuccessDeactivate
              : vmDict.toasts.toggleSuccessActivate
          )
          onVariantsChange() // Refresh parent form
        } else {
          toast.error(result.error || vmDict.toasts.toggleError)
        }
      } catch (error) {
        console.error("Error toggling variant:", error)
        toast.error(vmDict.toasts.unexpectedError)
      }
    })
  }

  // Create variant options for MultiSelect
  const variantSelectOptions = availableVariants.map((variant) => {
    let description = ""
    if (variant.color || variant.size) {
      const parts = []
      if (variant.color) parts.push(variant.color.name)
      if (variant.size) parts.push(variant.size.name)
      description = parts.join(" - ")
    } else if (variant.customType && variant.customValue) {
      description = `${variant.customType.name}: ${variant.customValue}`
    } else {
      description = vmDict.table.defaultVariant
    }

    return {
      value: variant.id.toString(),
      label: variant.name,
      description: `${variant.sku} - ${description}`,
      color: variant.color?.hexCode || undefined,
    }
  })

  // Filter available variants based on search - not needed anymore with MultiSelect
  // const filteredAvailableVariants = availableVariants

  // Format variant description
  const formatVariantDescription = (variant: any) => {
    if (variant.color || variant.size) {
      const parts = []
      if (variant.color) parts.push(variant.color.name)
      if (variant.size) parts.push(variant.size.name)
      return parts.join(" - ")
    } else if (variant.customType && variant.customValue) {
      return `${variant.customType.name}: ${variant.customValue}`
    }
    return vmDict.table.defaultVariant
  }

  // Format relation summary
  const formatRelationSummary = (relations: any) => {
    const items = []
    if (relations.barcodes > 0)
      items.push(`${relations.barcodes} ${vmDict.relationLabels.barcodes}`)
    if (relations.warehouseStocks > 0)
      items.push(
        `${relations.warehouseStocks} ${vmDict.relationLabels.warehouseStocks}`
      )
    if (relations.purchases > 0)
      items.push(`${relations.purchases} ${vmDict.relationLabels.purchases}`)
    if (relations.orderItems > 0)
      items.push(`${relations.orderItems} ${vmDict.relationLabels.orderItems}`)
    if (relations.stockMovements > 0)
      items.push(
        `${relations.stockMovements} ${vmDict.relationLabels.stockMovements}`
      )
    return items.length > 0 ? items.join(", ") : vmDict.relationLabels.none
  }

  const handleVariantTypeChange = (newType: string) => {
    startUpdateTypeTransition(async () => {
      const result = await updateProductVariantType({
        productId: product.id,
        variantType: newType,
      })

      if (result.success) {
        setLocalVariantType(newType)
        toast.success(result.message)
        onVariantsChange()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Variant Type Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {createDict.settings.variantTypeLabel}
            {!canChangeVariantType && (
              <Badge variant="secondary" className="text-xs">
                <Shield className="h-3 w-3 mr-1" />
                {editDict.basicInfo.protectedBadge}
              </Badge>
            )}
          </CardTitle>
          {!canChangeVariantType && (
            <CardDescription className="text-amber-600">
              {editDict.basicInfo.variantTypeLockedDescription}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Select
              value={localVariantType}
              onValueChange={handleVariantTypeChange}
              disabled={!canChangeVariantType || isUpdatingType}
            >
              <SelectTrigger className="w-64">
                {isUpdatingType ? (
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating...</span>
                  </div>
                ) : (
                  <SelectValue />
                )}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={VariantType.NONE}>
                  {createDict.settings.variantTypes.none}
                </SelectItem>
                <SelectItem value={VariantType.COLOR_SIZE}>
                  {createDict.settings.variantTypes.colorSize}
                </SelectItem>
                <SelectItem value={VariantType.CUSTOM}>
                  {createDict.settings.variantTypes.custom}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100">
            {vmDict.summary.total}
          </h3>
          <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
            {currentVariants.length}
          </p>
        </div>

        <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
          <h3 className="font-semibold text-green-900 dark:text-green-100">
            {vmDict.summary.safe}
          </h3>
          <p className="text-2xl font-bold text-green-700 dark:text-green-300">
            {safeToDeleteCount}
          </p>
        </div>

        <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg">
          <h3 className="font-semibold text-red-900 dark:text-red-100">
            {vmDict.summary.protected}
          </h3>
          <p className="text-2xl font-bold text-red-700 dark:text-red-300">
            {protectedCount}
          </p>
        </div>

        <div className="bg-purple-50 dark:bg-purple-950 p-4 rounded-lg">
          <h3 className="font-semibold text-purple-900 dark:text-purple-100">
            {vmDict.summary.available}
          </h3>
          <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">
            {availableVariants.length}
          </p>
        </div>
      </div>

      {/* Safety Warning */}
      {protectedCount > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>{vmDict.safetyNotice.title}</strong>{" "}
            {formatCountMessage(vmDict.safetyNotice.message, protectedCount)}
          </AlertDescription>
        </Alert>
      )}

      {/* Current Variants Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{vmDict.table.title}</CardTitle>
              <CardDescription>{vmDict.table.description}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchAvailableVariants}
                disabled={loadingAvailable}
              >
                {loadingAvailable ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                {vmDict.addSection.toggleOpen.open}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setShowAddSection(!showAddSection)}
              >
                <Plus className="h-4 w-4 mr-2" />
                {showAddSection
                  ? vmDict.addSection.toggleOpen.close
                  : vmDict.addSection.toggleOpen.open}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Add Variants Section */}
          {showAddSection && (
            <div className="mb-6 p-4 border rounded-lg bg-muted/50">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium">
                    {vmDict.addSection.title}
                  </h3>
                  <span className="text-sm text-muted-foreground">
                    {formatCountMessage(
                      vmDict.addSection.selectedCount,
                      selectedNewVariants.length
                    )}
                  </span>
                </div>

                {loadingAvailable ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin mr-2" />
                    <span>{vmDict.addSection.loading}</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <MultiSelect
                      options={variantSelectOptions}
                      selected={selectedNewVariants}
                      onChange={setSelectedNewVariants}
                      placeholder={
                        availableVariants.length === 0
                          ? vmDict.addSection.emptyPlaceholder
                          : vmDict.addSection.multiSelectPlaceholder
                      }
                      className="w-full"
                    />

                    {availableVariants.length === 0 && (
                      <div className="text-sm text-muted-foreground p-4 bg-muted rounded-md border border-dashed">
                        <div className="text-center">
                          <p className="font-medium">
                            {vmDict.addSection.emptyHelperTitle}
                          </p>
                          <p className="mt-1">
                            {vmDict.addSection.emptyHelperDescription}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedNewVariants.length > 0 && (
                  <div className="flex items-center justify-between pt-2 border-t">
                    <span className="text-sm text-muted-foreground">
                      {formatCountMessage(
                        vmDict.addSection.selectedCount,
                        selectedNewVariants.length
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedNewVariants([])}
                      >
                        {vmDict.addSection.clearSelection}
                      </Button>
                      <Button
                        type="button"
                        onClick={handleAddVariants}
                        disabled={isPending || selectedNewVariants.length === 0}
                        size="sm"
                      >
                        {isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Plus className="h-4 w-4 mr-2" />
                        )}
                        {formatCountMessage(
                          vmDict.addSection.addButton,
                          selectedNewVariants.length
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Current Variants Table */}
          {currentVariants.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">{vmDict.table.noVariants.title}</p>
              <p className="text-sm">{vmDict.table.noVariants.description}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{vmDict.table.headers.variant}</TableHead>
                  <TableHead>{vmDict.table.headers.status}</TableHead>
                  <TableHead>{vmDict.table.headers.protection}</TableHead>
                  <TableHead>{vmDict.table.headers.relations}</TableHead>
                  <TableHead className="text-right">
                    {vmDict.table.headers.actions}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentVariants.map((variant) => (
                  <TableRow key={variant.id}>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {variant.productVariant.color?.hexCode && (
                            <div
                              className="w-4 h-4 rounded-full border border-border"
                              style={{
                                backgroundColor:
                                  variant.productVariant.color.hexCode,
                              }}
                            />
                          )}
                          <span className="font-medium">
                            {variant.productVariant.name}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {vmDict.table.skuLabel}: {variant.productVariant.sku}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatVariantDescription(variant.productVariant)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={variant.isActive ? "default" : "secondary"}
                      >
                        {variant.isActive ? (
                          <>
                            <Eye className="h-3 w-3 mr-1" />
                            {vmDict.table.status.active}
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3 mr-1" />
                            {vmDict.table.status.inactive}
                          </>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {!variant.canDelete ? (
                        <Badge variant="destructive">
                          <Shield className="h-3 w-3 mr-1" />
                          {vmDict.table.protection.protected}
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          {vmDict.table.protection.removable}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {formatRelationSummary(variant.relationCounts)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleToggleActive(variant.id, variant.isActive)
                          }
                          disabled={isPending}
                        >
                          {variant.isActive ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>

                        {variant.canDelete ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleRemoveVariant(variant.id, variant.canDelete)
                            }
                            disabled={isPending}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled
                            title={vmDict.addSection.deleteDisabledTooltip}
                          >
                            <Trash2 className="h-4 w-4 opacity-50" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
