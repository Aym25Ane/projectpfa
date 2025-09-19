"use client"

import { useState, useTransition, useEffect } from "react"
import { toast } from "sonner"
import { AlertTriangle, Plus, Trash2, Eye, EyeOff, RefreshCw, Loader2, Shield, Package } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { MultiSelect } from "@/components/ui/multi-select"

import { getAvailableVariantsAction, addVariantToProductAction, removeVariantFromProductAction, toggleVariantActiveAction } from "../_lib/actions"
import type { ProductWithRelations } from "../types"

interface VariantManagementSectionProps {
  product: ProductWithRelations
  onVariantsChange: () => void // Callback to refresh parent form
}

export function VariantManagementSection({ product, onVariantsChange }: VariantManagementSectionProps) {
  const [isPending, startTransition] = useTransition()
  const [availableVariants, setAvailableVariants] = useState<any[]>([])
  const [selectedNewVariants, setSelectedNewVariants] = useState<string[]>([])
  const [loadingAvailable, setLoadingAvailable] = useState(false)
  const [showAddSection, setShowAddSection] = useState(false)

  // Process current assignments with safety information
  const currentVariants = product.productVariantAssignments.map(assignment => ({
    id: assignment.id,
    productVariantId: assignment.productVariantId,
    productVariant: assignment.productVariant,
    isActive: assignment.isActive,
    // Safety check - variant cannot be deleted if it has barcodes
    canDelete: assignment._count.barcodes === 0,
    hasRelations: assignment._count.barcodes > 0 || 
                 assignment._count.warehouseStocks > 0 || 
                 assignment._count.purchases > 0 || 
                 assignment._count.orderItems > 0 || 
                 assignment._count.stockMovements > 0,
    relationCounts: {
      barcodes: assignment._count.barcodes,
      mainStock: assignment.mainStock ? 1 : 0,
      warehouseStocks: assignment._count.warehouseStocks,
      purchases: assignment._count.purchases,
      orderItems: assignment._count.orderItems,
      stockMovements: assignment._count.stockMovements,
    }
  }))

  const safeToDeleteCount = currentVariants.filter(v => v.canDelete).length
  const protectedCount = currentVariants.filter(v => !v.canDelete).length

  // Fetch available variants that can be added (not already assigned)
  const fetchAvailableVariants = async () => {
    setLoadingAvailable(true)
    try {
      const result = await getAvailableVariantsAction({
        variantType: product.variantType,
        excludeProductId: product.id
      })
      
      if (result.success && result.data) {
        setAvailableVariants(result.data)
      } else {
        setAvailableVariants([])
        if (result.error) {
          toast.error(result.error)
        }
      }
    } catch (error) {
      console.error("Error fetching available variants:", error)
      setAvailableVariants([])
      toast.error("Failed to fetch available variants")
    } finally {
      setLoadingAvailable(false)
    }
  }

  // Load available variants on mount
  useEffect(() => {
    fetchAvailableVariants()
  }, [product.variantType, product.id])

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
              variantId: variantId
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
          toast.success(`Successfully added ${successCount} variant(s)`)
          setSelectedNewVariants([])
          setShowAddSection(false)
          await fetchAvailableVariants() // Refresh available variants
          onVariantsChange() // Refresh parent form
        }

        if (errorCount > 0) {
          toast.error(`Failed to add ${errorCount} variant(s)`)
        }
      } catch (error) {
        console.error("Error in bulk add variants:", error)
        toast.error("An unexpected error occurred")
      }
    })
  }

  const handleRemoveVariant = async (assignmentId: number, canDelete: boolean) => {
    if (!canDelete) {
      toast.error("Cannot remove variant with existing barcodes or relationships")
      return
    }

    startTransition(async () => {
      try {
        const result = await removeVariantFromProductAction({
          productId: product.id,
          assignmentId: assignmentId
        })

        if (result.success) {
          toast.success("Variant removed successfully")
          await fetchAvailableVariants() // Refresh available variants
          onVariantsChange() // Refresh parent form
        } else {
          toast.error(result.error || "Failed to remove variant")
        }
      } catch (error) {
        console.error("Error removing variant:", error)
        toast.error("An unexpected error occurred")
      }
    })
  }

  const handleToggleActive = async (assignmentId: number, currentActive: boolean) => {
    startTransition(async () => {
      try {
        const result = await toggleVariantActiveAction({
          assignmentId: assignmentId,
          isActive: !currentActive
        })

        if (result.success) {
          toast.success(`Variant ${!currentActive ? 'activated' : 'deactivated'} successfully`)
          onVariantsChange() // Refresh parent form
        } else {
          toast.error(result.error || "Failed to update variant")
        }
      } catch (error) {
        console.error("Error toggling variant:", error)
        toast.error("An unexpected error occurred")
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
      description = "Default Variant"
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
    return "Default Variant"
  }

  // Format relation summary
  const formatRelationSummary = (relations: any) => {
    const items = []
    if (relations.barcodes > 0) items.push(`${relations.barcodes} barcodes`)
    if (relations.mainStock > 0) items.push(`main stock`)
    if (relations.warehouseStocks > 0) items.push(`${relations.warehouseStocks} warehouse`)
    if (relations.purchases > 0) items.push(`${relations.purchases} purchases`)
    if (relations.orderItems > 0) items.push(`${relations.orderItems} orders`)
    if (relations.stockMovements > 0) items.push(`${relations.stockMovements} movements`)
    return items.length > 0 ? items.join(", ") : "No relations"
  }


  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100">Total Variants</h3>
          <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
            {currentVariants.length}
          </p>
        </div>
        
        <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg">
          <h3 className="font-semibold text-green-900 dark:text-green-100">Safe to Remove</h3>
          <p className="text-2xl font-bold text-green-700 dark:text-green-300">
            {safeToDeleteCount}
          </p>
        </div>
        
        <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg">
          <h3 className="font-semibold text-red-900 dark:text-red-100">Protected</h3>
          <p className="text-2xl font-bold text-red-700 dark:text-red-300">
            {protectedCount}
          </p>
        </div>

        <div className="bg-purple-50 dark:bg-purple-950 p-4 rounded-lg">
          <h3 className="font-semibold text-purple-900 dark:text-purple-100">Available to Add</h3>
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
            <strong>Safety Notice:</strong> {protectedCount} variant(s) have existing barcodes or business relationships and cannot be deleted. They can only be deactivated.
          </AlertDescription>
        </Alert>
      )}

      {/* Current Variants Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Current Variants</CardTitle>
              <CardDescription>
                Manage variants assigned to this product. Protected variants cannot be removed.
              </CardDescription>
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
                Refresh
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setShowAddSection(!showAddSection)}
              >
                <Plus className="h-4 w-4 mr-2" />
                {showAddSection ? "Cancel" : "Add Variants"}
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
                  <h3 className="text-lg font-medium">Add New Variants</h3>
                  <span className="text-sm text-muted-foreground">
                    {selectedNewVariants.length} selected
                  </span>
                </div>
                
                {loadingAvailable ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin mr-2" />
                    <span>Loading available variants...</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <MultiSelect
                      options={variantSelectOptions}
                      selected={selectedNewVariants}
                      onChange={setSelectedNewVariants}
                      placeholder={
                        availableVariants.length === 0 
                          ? "No variants available for selected type" 
                          : "Search and select variants to add"
                      }
                      className="w-full"
                    />
                    
                    {availableVariants.length === 0 && (
                      <div className="text-sm text-muted-foreground p-4 bg-muted rounded-md border border-dashed">
                        <div className="text-center">
                          <p className="font-medium">No variants available to add.</p>
                          <p className="mt-1">All compatible variants are already assigned to this product.</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedNewVariants.length > 0 && (
                  <div className="flex items-center justify-between pt-2 border-t">
                    <span className="text-sm text-muted-foreground">
                      {selectedNewVariants.length} variant(s) selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedNewVariants([])}
                      >
                        Clear Selection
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
                        Add {selectedNewVariants.length} Variant(s)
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
              <p className="font-medium">No variants assigned yet</p>
              <p className="text-sm">Click Add Variants to start adding variants to this product.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Variant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Protection</TableHead>
                  <TableHead>Relations</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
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
                              style={{ backgroundColor: variant.productVariant.color.hexCode }}
                            />
                          )}
                          <span className="font-medium">{variant.productVariant.name}</span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          SKU: {variant.productVariant.sku}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {formatVariantDescription(variant.productVariant)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={variant.isActive ? "default" : "secondary"}>
                        {variant.isActive ? (
                          <>
                            <Eye className="h-3 w-3 mr-1" />
                            Active
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3 mr-1" />
                            Inactive
                          </>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {!variant.canDelete ? (
                        <Badge variant="destructive">
                          <Shield className="h-3 w-3 mr-1" />
                          Protected
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          Removable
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
                          onClick={() => handleToggleActive(variant.id, variant.isActive)}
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
                            onClick={() => handleRemoveVariant(variant.id, variant.canDelete)}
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
                            title="Cannot remove - has barcodes or relations"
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
