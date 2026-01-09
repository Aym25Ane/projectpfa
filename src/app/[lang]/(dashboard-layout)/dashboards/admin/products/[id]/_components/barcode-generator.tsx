"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  BarChart3,
  CheckCircle2,
  Copy,
  Filter,
  Printer,
  QrCode,
  RefreshCw,
} from "lucide-react"

import type { ProductDetailData } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { generateProductBarcodes } from "../_lib/actions"
import { BarcodeRenderer } from "./barcode-renderer"

interface BarcodeData {
  id: string
  code: string
  type: "QR_CODE"
  variantId: number
  assignmentId: number
  colorName: string
  sizeName: string
  customTypeName: string
  customValue: string
  createdAt: Date
}

interface BarcodeGeneratorProps {
  product: ProductDetailData
}

export function BarcodeGenerator({ product }: BarcodeGeneratorProps) {
  const [selectedAssignments, setSelectedAssignments] = React.useState<
    Set<number>
  >(new Set())
  const [printQuantities, setPrintQuantities] = React.useState<
    Record<number, number>
  >({})
  const [selectedPrintItems, setSelectedPrintItems] = React.useState<
    Set<number>
  >(new Set())
  const [generatedBarcodes, setGeneratedBarcodes] = React.useState<
    BarcodeData[]
  >([])
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)

  const [printFilters, setPrintFilters] = React.useState<{
    color: string
    size: string
    customType: string
    customValue: string
  }>({
    color: "ALL",
    size: "ALL",
    customType: "ALL",
    customValue: "ALL",
  })

  const [quickSetQuantity, setQuickSetQuantity] = React.useState<number>(1)

  // Get variant assignments with QR code status
  const variants = React.useMemo(() => {
    return product.productVariantAssignments.map((assignment) => ({
      id: assignment.productVariant.id,
      assignmentId: assignment.id,
      colorName: assignment.productVariant.color?.name || "Unknown",
      sizeName: assignment.productVariant.size?.name || "Unknown",
      customTypeName: assignment.productVariant.customType?.name || "Unknown",
      customValue: assignment.productVariant.customValue || "",
      colorHex: assignment.productVariant.color?.hexCode || "#ccc",
      assignment,
      hasQRCode: assignment.barcodes.length > 0,
    }))
  }, [product.productVariantAssignments])

  // Load existing QR codes from database
  const loadExistingBarcodes = React.useCallback(() => {
    const existingBarcodes: BarcodeData[] = []

    product.productVariantAssignments.forEach((assignment) => {
      const variant = assignment.productVariant
      assignment.barcodes.forEach((barcode) => {
        existingBarcodes.push({
          id: `existing-${barcode.id}`,
          code: barcode.barcodeValue,
          type: "QR_CODE",
          variantId: variant.id,
          assignmentId: assignment.id,
          colorName: variant.color?.name || "Unknown",
          sizeName: variant.size?.name || "Unknown",
          customTypeName: variant.customType?.name || "Unknown",
          customValue: variant.customValue || "",
          createdAt: barcode.createdAt,
        })
      })
    })

    setGeneratedBarcodes(existingBarcodes)
    setIsLoading(false)
  }, [product.productVariantAssignments])

  // Load existing barcodes on component mount
  React.useEffect(() => {
    loadExistingBarcodes()
  }, [loadExistingBarcodes])

  const toggleAssignment = (assignmentId: number) => {
    const newSelected = new Set(selectedAssignments)
    if (newSelected.has(assignmentId)) {
      newSelected.delete(assignmentId)
    } else {
      newSelected.add(assignmentId)
    }
    setSelectedAssignments(newSelected)
  }

  const toggleSelectAll = () => {
    if (
      selectedAssignments.size === variants.filter((v) => !v.hasQRCode).length
    ) {
      // All selectable variants are selected, so deselect all
      setSelectedAssignments(new Set())
    } else {
      // Select all variants that don't have QR codes
      const selectableVariants = variants.filter((v) => !v.hasQRCode)
      setSelectedAssignments(
        new Set(selectableVariants.map((v) => v.assignmentId))
      )
    }
  }

  const selectableVariantsCount = variants.filter((v) => !v.hasQRCode).length
  const isAllSelected =
    selectedAssignments.size === selectableVariantsCount &&
    selectableVariantsCount > 0

  const generateBarcodes = async () => {
    if (selectedAssignments.size === 0) {
      toast.error("Please select at least one variant assignment")
      return
    }

    setIsGenerating(true)
    let totalGenerated = 0

    try {
      for (const assignmentId of selectedAssignments) {
        const variant = variants.find((v) => v.assignmentId === assignmentId)

        if (!variant) continue

        const result = await generateProductBarcodes({
          productId: product.id,
          productVariantId: variant.id,
          quantity: 1, // Always generate only one QR code per assignment
        })

        if (result.success && typeof result.barcodes === "number") {
          totalGenerated += result.barcodes
        } else {
          toast.error(
            result.error || "Failed to generate QR code for some variants"
          )
        }
      }

      if (totalGenerated > 0) {
        toast.success(`Generated ${totalGenerated} QR code(s) successfully`)
        loadExistingBarcodes()
      } else {
        toast.success("All selected variants already have QR codes")
      }

      setSelectedAssignments(new Set())
    } catch (error) {
      console.error("Error generating QR codes:", error)
      toast.error("Failed to generate QR codes")
    } finally {
      setIsGenerating(false)
    }
  }

  const updatePrintQuantity = (assignmentId: number, quantity: number) => {
    if (quantity > 0) {
      setPrintQuantities((prev) => ({ ...prev, [assignmentId]: quantity }))
    } else {
      setPrintQuantities((prev) => {
        const updated = { ...prev }
        delete updated[assignmentId]
        return updated
      })
    }
  }

  const togglePrintItem = (assignmentId: number) => {
    setSelectedPrintItems((prev) => {
      const newSelected = new Set(prev)
      if (newSelected.has(assignmentId)) {
        newSelected.delete(assignmentId)
      } else {
        newSelected.add(assignmentId)
      }
      return newSelected
    })
  }

  const filteredBarcodes = React.useMemo(() => {
    const filtered = generatedBarcodes.filter((barcode) => {
      if (product.variantType === "COLOR_SIZE") {
        const matchColor =
          printFilters.color === "ALL" ||
          barcode.colorName === printFilters.color
        const matchSize =
          printFilters.size === "ALL" || barcode.sizeName === printFilters.size
        return matchColor && matchSize
      }

      if (product.variantType === "CUSTOM") {
        const matchType =
          printFilters.customType === "ALL" ||
          barcode.customTypeName === printFilters.customType
        const matchValue =
          printFilters.customValue === "ALL" ||
          barcode.customValue === printFilters.customValue
        return matchType && matchValue
      }

      // VariantType.NONE
      return true
    })

    // Stable, predictable ordering
    return filtered.sort((a, b) => a.assignmentId - b.assignmentId)
  }, [generatedBarcodes, printFilters, product.variantType])

  const filteredAssignmentIds = React.useMemo(() => {
    return new Set(filteredBarcodes.map((b) => b.assignmentId))
  }, [filteredBarcodes])

  const selectedFilteredCount = React.useMemo(() => {
    let count = 0
    selectedPrintItems.forEach((id) => {
      if (filteredAssignmentIds.has(id)) count += 1
    })
    return count
  }, [filteredAssignmentIds, selectedPrintItems])

  const isAllFilteredSelected =
    filteredBarcodes.length > 0 &&
    selectedFilteredCount === filteredBarcodes.length

  const isSomeFilteredSelected =
    selectedFilteredCount > 0 && !isAllFilteredSelected

  const toggleSelectAllFiltered = (checked: boolean) => {
    setSelectedPrintItems((prev) => {
      const next = new Set(prev)
      if (checked) {
        filteredAssignmentIds.forEach((id) => next.add(id))
      } else {
        filteredAssignmentIds.forEach((id) => next.delete(id))
      }
      return next
    })
  }

  // When filters change, keep selection scoped to the filtered view.
  // This ensures "Select all" truly represents the current filter.
  React.useEffect(() => {
    setSelectedPrintItems((prev) => {
      if (prev.size === 0) return prev
      const next = new Set<number>()
      prev.forEach((id) => {
        if (filteredAssignmentIds.has(id)) next.add(id)
      })
      return next
    })
  }, [filteredAssignmentIds])

  const setQuantityForSelectedVariants = () => {
    const targetIds = Array.from(selectedPrintItems).filter((id) =>
      filteredAssignmentIds.has(id)
    )

    if (targetIds.length === 0) {
      toast.error("Select at least one variant in the current view")
      return
    }

    const quantity = Math.max(1, Math.min(500, quickSetQuantity || 1))

    setPrintQuantities((prev) => {
      const next = { ...prev }
      targetIds.forEach((id) => {
        next[id] = quantity
      })
      return next
    })

    toast.success(`Quantity set for ${targetIds.length} variant(s)`)
  }

  const printSelectedLabels = () => {
    // If items are selected, print only those. Otherwise print current filtered list.
    const itemsToPrint =
      selectedPrintItems.size > 0
        ? generatedBarcodes.filter((barcode) =>
            selectedPrintItems.has(barcode.assignmentId)
          )
        : filteredBarcodes

    const labelsToPrint: Array<{ barcode: BarcodeData; quantity: number }> = []

    itemsToPrint.forEach((barcode) => {
      const quantity = printQuantities[barcode.assignmentId] || 1
      labelsToPrint.push({ barcode, quantity })
    })

    if (labelsToPrint.length === 0) {
      toast.error("No labels to print")
      return
    }

    // Create print content with repeated labels based on quantity
    const labelsHtml = labelsToPrint
      .map(({ barcode, quantity }) => {
        return Array.from(
          { length: quantity },
          () => `
        <div class="label">
          <div class="label-content">
            <div class="qr-section">
              <div class="qr-placeholder" data-code="${barcode.code}"></div>
            </div>
            <div class="info-section">
              <div class="product-name">${product.name}</div>
              <div class="size-display">${barcode.sizeName}</div>
              <div class="color-display">${barcode.colorName}</div>
            </div>
          </div>
        </div>
      `
        ).join("")
      })
      .join("")

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Product Labels - ${product.name}</title>
          <style>
            @page {
              size: 50mm 25mm;
              margin: 0;
            }
            
            body {
              margin: 0;
              padding: 0;
              font-family: 'Arial Black', Arial, sans-serif;
              background: white;
            }
            
            .label {
              width: 50mm;
              height: 25mm;
              page-break-after: always;
              box-sizing: border-box;
              background: white;
              display: flex;
              align-items: center;
              justify-content: center;
              border: 1px solid #ddd;
            }
            
            .label-content {
              display: flex;
              width: 100%;
              height: 100%;
              align-items: center;
              justify-content: space-between;
              padding: 1mm;
              box-sizing: border-box;
            }
            
            .qr-section {
              width: 48%;
              height: 100%;
              display: flex;
              align-items: center;
              justify-content: center;
              background: white;
            }
            
            .qr-placeholder {
              width: 21mm;
              height: 21mm;
              background: white;
              border: 1px solid #000;
              position: relative;
            }
            
            .info-section {
              width: 50%;
              height: 100%;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              text-align: center;
              padding-left: 1mm;
              box-sizing: border-box;
            }
            
            .product-name {
              font-size: 8px;
              font-weight: bold;
              color: #000;
              line-height: 1;
              margin-bottom: 1mm;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              width: 100%;
              text-shadow: 0.3px 0.3px 0px rgba(0,0,0,0.2);
            }
            
            .size-display {
              font-size: 16px;
              font-weight: 900;
              font-family: 'Arial Black', Arial, sans-serif;
              color: #000;
              line-height: 1;
              margin-bottom: 0.5mm;
              text-transform: uppercase;
              letter-spacing: 0.8px;
              text-shadow: 1px 1px 0px rgba(0,0,0,0.4);
            }
            
            .color-display {
              font-size: 9px;
              font-weight: bold;
              font-family: Arial, sans-serif;
              color: #000;
              line-height: 1;
              text-transform: uppercase;
              letter-spacing: 0.4px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              width: 100%;
              text-shadow: 0.3px 0.3px 0px rgba(0,0,0,0.2);
            }
            
            @media print {
              body { margin: 0; }
              .label { border: none; }
              .qr-placeholder { border-color: #000; }
            }
          </style>
          <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
        </head>
        <body>
          ${labelsHtml}
          <script>
            document.addEventListener('DOMContentLoaded', function() {
              const qrPlaceholders = document.querySelectorAll('.qr-placeholder');
              
              qrPlaceholders.forEach(function(placeholder) {
                const code = placeholder.getAttribute('data-code');
                
                try {
                  const qr = qrcode(0, 'M');
                  qr.addData(code);
                  qr.make();
                  
                  const moduleCount = qr.getModuleCount();
                  const cellSize = Math.floor(Math.min(placeholder.offsetWidth, placeholder.offsetHeight) / moduleCount);
                  
                  let svgContent = '<svg width="100%" height="100%" viewBox="0 0 ' + (moduleCount * cellSize) + ' ' + (moduleCount * cellSize) + '" xmlns="http://www.w3.org/2000/svg">';
                  svgContent += '<rect width="100%" height="100%" fill="white"/>';
                  
                  for (let row = 0; row < moduleCount; row++) {
                    for (let col = 0; col < moduleCount; col++) {
                      if (qr.isDark(row, col)) {
                        svgContent += '<rect x="' + (col * cellSize) + '" y="' + (row * cellSize) + '" width="' + cellSize + '" height="' + cellSize + '" fill="black"/>';
                      }
                    }
                  }
                  svgContent += '</svg>';
                  
                  placeholder.innerHTML = svgContent;
                } catch (error) {
                  console.error('QR generation error:', error);
                  placeholder.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:8px;color:red;">QR Error</div>';
                }
              });
              
              setTimeout(function() {
                window.print();
                window.close();
              }, 1000);
            });
          </script>
        </body>
      </html>
    `

    const printWindow = window.open("", "_blank", "width=800,height=600")
    if (!printWindow) {
      toast.error("Please allow pop-ups to use direct printing")
      return
    }

    printWindow.document.write(printContent)
    printWindow.document.close()

    const totalLabels = labelsToPrint.reduce(
      (sum, item) => sum + item.quantity,
      0
    )
    const selectedText =
      selectedPrintItems.size > 0
        ? ` (${selectedPrintItems.size} selected items)`
        : ""
    toast.success(
      `Print dialog opened for ${totalLabels} labels${selectedText}!`
    )
  }

  return (
    <div className="space-y-6">
      {/* Loading State */}
      {isLoading && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-center space-x-2">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Loading existing QR codes...</span>
            </div>
          </CardContent>
        </Card>
      )}

      {!isLoading && (
        <>
          {/* Instructions */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <QrCode className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium mb-1">
                    QR Code Generation for {product.name}
                  </p>
                  <p className="text-muted-foreground">
                    Generate one unique QR code per product variant assignment.
                    Each QR code contains a unique identifier for inventory
                    tracking. Print quantities are determined at the print
                    stage.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Generation Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <QrCode className="mr-2 h-5 w-5" />
                Generate QR Codes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-medium">
                    Select Variant Assignments ({variants.length} total)
                  </Label>
                  {selectableVariantsCount > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={toggleSelectAll}
                      className="text-xs"
                    >
                      {isAllSelected ? (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Deselect All
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Select All ({selectableVariantsCount})
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {/* Assignment List */}
                <div className="max-h-80 overflow-y-auto border rounded-lg">
                  <div className="grid grid-cols-1 gap-1">
                    {variants.map((variant) => (
                      <div
                        key={variant.assignmentId}
                        className={`flex items-center justify-between p-3 border-b last:border-b-0  ${selectedAssignments.has(variant.assignmentId) ? "bg-blue-50" : ""}`}
                      >
                        <div className="flex items-center space-x-3 flex-1">
                          <Checkbox
                            checked={selectedAssignments.has(
                              variant.assignmentId
                            )}
                            onCheckedChange={() =>
                              toggleAssignment(variant.assignmentId)
                            }
                            disabled={variant.hasQRCode}
                          />
                          <div className="flex items-center space-x-2 min-w-0 flex-1">
                            <div
                              className="w-4 h-4 rounded-full border flex-shrink-0"
                              style={{ backgroundColor: variant.colorHex }}
                            />
                            <span className="font-medium text-sm truncate">
                              {variant.colorName}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {variant.sizeName}
                            </Badge>
                            {variant.hasQRCode && (
                              <Badge variant="secondary" className="text-xs">
                                Has QR Code
                              </Badge>
                            )}
                            {selectedAssignments.has(variant.assignmentId) && (
                              <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {variants.length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      <Filter className="mx-auto h-8 w-8 mb-2" />
                      <p>No variant assignments found</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Generate Section */}
              <div className="flex flex-col space-y-3 pt-4 border-t">
                <div className="flex justify-between items-center">
                  <div className="text-sm text-muted-foreground">
                    {selectedAssignments.size > 0 ? (
                      <>
                        <span className="font-medium text-blue-600">
                          {selectedAssignments.size}
                        </span>{" "}
                        assignment(s) selected •
                        <span className="font-medium text-green-600">
                          {selectedAssignments.size}
                        </span>{" "}
                        unique QR code(s) to generate
                      </>
                    ) : (
                      "Select variant assignments to generate QR codes"
                    )}
                  </div>
                </div>

                <Button
                  onClick={generateBarcodes}
                  disabled={selectedAssignments.size === 0 || isGenerating}
                  size="lg"
                  className="w-full"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Generating QR Codes...
                    </>
                  ) : (
                    <>
                      <QrCode className="mr-2 h-4 w-4" />
                      Generate {selectedAssignments.size} QR Code
                      {selectedAssignments.size !== 1 ? "s" : ""}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Generated QR Codes */}
          {generatedBarcodes.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center">
                    <BarChart3 className="mr-2 h-5 w-5" />
                    Generated QR Codes ({generatedBarcodes.length})
                  </CardTitle>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadExistingBarcodes}
                      disabled={isLoading}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Refresh
                    </Button>
                    <Button onClick={printSelectedLabels} variant="default">
                      <Printer className="mr-2 h-4 w-4" />
                      {selectedPrintItems.size > 0
                        ? `Print Selected (${selectedPrintItems.size})`
                        : "Print All Labels"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Print Quantities */}
                <div className="mb-6 p-4 border rounded-lg bg-muted/50">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">
                        Print Quantities (Labels per QR Code)
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Set how many label copies to print for each QR code.
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="select-all-print-items"
                          checked={
                            isAllFilteredSelected
                              ? true
                              : isSomeFilteredSelected
                                ? "indeterminate"
                                : false
                          }
                          onCheckedChange={(value) =>
                            toggleSelectAllFiltered(value === true)
                          }
                          disabled={filteredBarcodes.length === 0}
                        />
                        <Label
                          htmlFor="select-all-print-items"
                          className="text-sm cursor-pointer"
                        >
                          Select all (shown {filteredBarcodes.length})
                        </Label>
                      </div>
                      {selectedFilteredCount > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {selectedFilteredCount} selected
                        </Badge>
                      )}

                      {selectedFilteredCount > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-xs"
                          onClick={() => toggleSelectAllFiltered(false)}
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Filters */}
                  {(product.variantType === "COLOR_SIZE" ||
                    product.variantType === "CUSTOM") && (
                    <div className="mb-4 p-3 bg-muted rounded border">
                      <div className="flex flex-wrap items-center gap-3">
                        {product.variantType === "COLOR_SIZE" && (
                          <>
                            <div className="flex items-center gap-2">
                              <Label className="text-xs">Color</Label>
                              <Select
                                value={printFilters.color}
                                onValueChange={(value) =>
                                  setPrintFilters((prev) => ({
                                    ...prev,
                                    color: value,
                                  }))
                                }
                              >
                                <SelectTrigger className="w-40 h-8 text-xs">
                                  <SelectValue placeholder="All" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ALL">All</SelectItem>
                                  {Array.from(
                                    new Set(
                                      generatedBarcodes.map((b) => b.colorName)
                                    )
                                  )
                                    .filter((name) => name !== "Unknown")
                                    .sort()
                                    .map((name) => (
                                      <SelectItem key={name} value={name}>
                                        {name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="flex items-center gap-2">
                              <Label className="text-xs">Size</Label>
                              <Select
                                value={printFilters.size}
                                onValueChange={(value) =>
                                  setPrintFilters((prev) => ({
                                    ...prev,
                                    size: value,
                                  }))
                                }
                              >
                                <SelectTrigger className="w-40 h-8 text-xs">
                                  <SelectValue placeholder="All" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ALL">All</SelectItem>
                                  {Array.from(
                                    new Set(
                                      generatedBarcodes.map((b) => b.sizeName)
                                    )
                                  )
                                    .filter((name) => name !== "Unknown")
                                    .sort()
                                    .map((name) => (
                                      <SelectItem key={name} value={name}>
                                        {name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </>
                        )}

                        {product.variantType === "CUSTOM" && (
                          <>
                            <div className="flex items-center gap-2">
                              <Label className="text-xs">Type</Label>
                              <Select
                                value={printFilters.customType}
                                onValueChange={(value) =>
                                  setPrintFilters((prev) => ({
                                    ...prev,
                                    customType: value,
                                    customValue:
                                      value === "ALL"
                                        ? "ALL"
                                        : prev.customValue,
                                  }))
                                }
                              >
                                <SelectTrigger className="w-48 h-8 text-xs">
                                  <SelectValue placeholder="All" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ALL">All</SelectItem>
                                  {Array.from(
                                    new Set(
                                      generatedBarcodes.map(
                                        (b) => b.customTypeName || "Unknown"
                                      )
                                    )
                                  )
                                    .filter((name) => name !== "Unknown")
                                    .sort()
                                    .map((name) => (
                                      <SelectItem key={name} value={name}>
                                        {name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="flex items-center gap-2">
                              <Label className="text-xs">Value</Label>
                              <Select
                                value={printFilters.customValue}
                                onValueChange={(value) =>
                                  setPrintFilters((prev) => ({
                                    ...prev,
                                    customValue: value,
                                  }))
                                }
                              >
                                <SelectTrigger className="w-48 h-8 text-xs">
                                  <SelectValue placeholder="All" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ALL">All</SelectItem>
                                  {Array.from(
                                    new Set(
                                      generatedBarcodes
                                        .filter((b) => {
                                          return (
                                            printFilters.customType === "ALL" ||
                                            b.customTypeName ===
                                              printFilters.customType
                                          )
                                        })
                                        .map((b) => b.customValue)
                                        .filter(Boolean)
                                    )
                                  )
                                    .sort()
                                    .map((value) => (
                                      <SelectItem key={value} value={value}>
                                        {value}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Quick set for selected variant */}
                  <div className="mb-4 p-3 bg-muted rounded border">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <Label className="text-xs font-medium">
                          Quick set (selected)
                        </Label>
                        <Input
                          type="number"
                          min="1"
                          max="500"
                          value={quickSetQuantity}
                          onChange={(e) =>
                            setQuickSetQuantity(parseInt(e.target.value) || 1)
                          }
                          className="w-24 h-8 text-xs"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={setQuantityForSelectedVariants}
                          disabled={selectedFilteredCount === 0}
                        >
                          Apply
                        </Button>
                      </div>

                      <div className="text-xs text-muted-foreground">
                        {filteredBarcodes.length > 0 && (
                          <>
                            Showing {filteredBarcodes.length}
                            {selectedFilteredCount > 0
                              ? ` • Selected: ${selectedFilteredCount}`
                              : ""}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Individual Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredBarcodes.map((barcode) => (
                      <div
                        key={barcode.id}
                        className={`flex items-center justify-between p-2 rounded border ${
                          selectedPrintItems.has(barcode.assignmentId)
                            ? "bg-accent border-accent-foreground/20"
                            : "bg-background border-border"
                        }`}
                      >
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            checked={selectedPrintItems.has(
                              barcode.assignmentId
                            )}
                            onCheckedChange={() =>
                              togglePrintItem(barcode.assignmentId)
                            }
                          />
                          <div
                            className="w-3 h-3 rounded-full border flex-shrink-0"
                            style={{
                              backgroundColor:
                                variants.find(
                                  (v) => v.assignmentId === barcode.assignmentId
                                )?.colorHex || "#ccc",
                            }}
                          />
                          <span className="text-sm">
                            {product.variantType === "COLOR_SIZE" && (
                              <>
                                <span className="font-medium">
                                  {barcode.colorName}
                                </span>
                                <span className="text-muted-foreground">
                                  {" "}
                                  •{" "}
                                </span>
                                <span>{barcode.sizeName}</span>
                              </>
                            )}
                            {product.variantType === "CUSTOM" && (
                              <>
                                <span className="font-medium">
                                  {barcode.customTypeName}
                                </span>
                                <span className="text-muted-foreground">
                                  :{" "}
                                </span>
                                <span>{barcode.customValue || "—"}</span>
                              </>
                            )}
                            {product.variantType === "NONE" && <>No Variant</>}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Label className="text-xs text-muted-foreground hidden sm:inline">
                            Qty
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            max="500"
                            value={printQuantities[barcode.assignmentId] || 1}
                            onChange={(e) =>
                              updatePrintQuantity(
                                barcode.assignmentId,
                                parseInt(e.target.value) || 1
                              )
                            }
                            className="w-20 h-8 text-xs"
                          />
                        </div>
                      </div>
                    ))}

                    {filteredBarcodes.length === 0 && (
                      <div className="col-span-full p-6 rounded border bg-background text-center text-sm text-muted-foreground">
                        No QR codes match the current filters.
                      </div>
                    )}
                  </div>

                  {/* Print Summary */}
                  <div className="mt-3 p-3 bg-accent/50 rounded border">
                    <div className="flex justify-between items-center text-sm">
                      <div>
                        <strong>Total labels to print: </strong>
                        {(selectedPrintItems.size > 0
                          ? generatedBarcodes.filter((b) =>
                              selectedPrintItems.has(b.assignmentId)
                            )
                          : filteredBarcodes
                        ).reduce(
                          (sum, barcode) =>
                            sum + (printQuantities[barcode.assignmentId] || 1),
                          0
                        )}
                      </div>
                      {selectedFilteredCount > 0 && (
                        <Badge variant="outline">
                          {selectedFilteredCount} / {filteredBarcodes.length}{" "}
                          selected
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* QR Code Previews */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredBarcodes.map((barcode) => (
                    <div
                      key={barcode.id}
                      className="bg-white p-6 space-y-3 rounded-lg shadow-sm border"
                    >
                      {/* Preview of thermal label layout */}
                      <div className="flex justify-center bg-gray-50 p-4 rounded border-2 border-dashed border-gray-300">
                        <div
                          className="bg-white border border-gray-400 p-2 rounded"
                          style={{ width: "200px", height: "100px" }}
                        >
                          <div className="flex h-full">
                            {/* QR Code section (left half) */}
                            <div className="w-1/2 flex items-center justify-center">
                              <BarcodeRenderer
                                code={barcode.code}
                                type={barcode.type}
                                width={80}
                                height={80}
                                displayValue={false}
                                className="bg-white"
                              />
                            </div>
                            {/* Info section (right half) */}
                            <div className="w-1/2 flex flex-col justify-center items-center text-center px-2">
                              <div className="text-xs font-bold text-black leading-none mb-1">
                                {product.name.substring(0, 8)}...
                              </div>
                              <div className="text-xl font-black text-black leading-none mb-1">
                                {barcode.sizeName}
                              </div>
                              <div className="text-sm font-bold text-black leading-none">
                                {barcode.colorName}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Label info */}
                      <div className="text-center space-y-1">
                        <div className="text-sm font-semibold text-gray-900">
                          Label Preview (50mm x 25mm)
                        </div>
                        <div className="text-xs text-gray-600">
                          QR Code:{" "}
                          <span className="font-mono text-xs break-all">
                            {barcode.code}
                          </span>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {barcode.type}
                        </Badge>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          navigator.clipboard.writeText(barcode.code)
                          toast.success("QR code copied to clipboard")
                        }}
                      >
                        <Copy className="mr-2 h-3 w-3" />
                        Copy QR Code
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
