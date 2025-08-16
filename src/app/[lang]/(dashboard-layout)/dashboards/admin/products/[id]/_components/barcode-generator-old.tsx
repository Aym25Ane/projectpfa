"use client"

import * as React from "react"
import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { 
  Download, 
  Printer, 
  QrCode, 
  BarChart3,
  Plus,
  Trash2,
  Copy,
  RefreshCw,
  FileText,
  Eye,
  Search,
  ChevronDown,
  Settings,
  CheckCircle2,
  Filter
} from "lucide-react"
import { generateProductBarcodes } from "../_lib/actions"
import { BarcodeRenderer, generateBarcodeCode, validateBarcodeFormat } from "./barcode-renderer"
import type { ProductDetailData } from "../types"

// Barcode types for different use cases
type BarcodeType = "EAN13" | "CODE128" | "QR_CODE" | "UPC_A" | "CODE39"

interface BarcodeData {
  id: string
  code: string
  type: BarcodeType
  variantId: number
  colorName: string
  sizeName: string
  quantity: number
  createdAt: Date
}

interface BarcodeGeneratorProps {
  product: ProductDetailData
}

interface BarcodeGeneratorProps {
  product: ProductDetailData
}

export function BarcodeGenerator({ product }: BarcodeGeneratorProps) {
  const [selectedAssignments, setSelectedAssignments] = React.useState<Set<number>>(new Set())
  const [printQuantities, setPrintQuantities] = React.useState<Record<number, number>>({}) // For print dialog only
  const barcodeType: BarcodeType = "QR_CODE"
  const [generatedBarcodes, setGeneratedBarcodes] = React.useState<BarcodeData[]>([])
  const [isGenerating, setIsGenerating] = React.useState(false)
  
  // UI states
  const [selectAll, setSelectAll] = React.useState<boolean>(false)
  const [variantFilter, setVariantFilter] = React.useState<string>("")
  const [colorFilter, setColorFilter] = React.useState<string>("all")
  const [sizeFilter, setSizeFilter] = React.useState<string>("all")
  const [printDialogOpen, setPrintDialogOpen] = React.useState(false)
  const [isCreatingPDF, setIsCreatingPDF] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)

  // Barcode print settings
  const [printSettings, setPrintSettings] = React.useState({
    labelWidth: 50,  // 50mm width for thermal printer
    labelHeight: 25, // 25mm height for thermal printer
    fontSize: 8,     // Smaller font for compact label
    includeProductName: false, // Skip product name to save space
    includeVariantInfo: true,  // Keep variant info (essential)
    margins: 0,      // No margins for thermal printer
    codesPerRow: 1   // One label per row for thermal printer
  })

  const variants = React.useMemo(() => {
    return product.productVariantAssignments.map(assignment => ({
      id: assignment.productVariant.id,
      assignmentId: assignment.id, // Assignment ID for QR code generation
      colorName: assignment.productVariant.color?.name || "Unknown",
      sizeName: assignment.productVariant.size?.name || "Unknown",
      colorHex: assignment.productVariant.color?.hexCode || "#ccc",
      assignment,
      hasQRCode: assignment.barcodes.length > 0 // Check if QR code already exists
    }))
  }, [product.productVariantAssignments])

  // Load existing barcodes from database
  const loadExistingBarcodes = React.useCallback(() => {
    const existingBarcodes: BarcodeData[] = []
    
    product.productVariantAssignments.forEach(assignment => {
      const variant = assignment.productVariant
      assignment.barcodes.forEach((barcode, index) => {
        // Determine barcode type based on the format of the barcode value
        let detectedType: BarcodeType = "CODE128" // Better default for alphanumeric codes
        const code = barcode.barcodeValue
        
        if (/^\d{13}$/.test(code)) {
          detectedType = "EAN13"
        } else if (/^\d{12}$/.test(code)) {
          detectedType = "UPC_A"
        } else if (code.startsWith('{') && code.includes('productId')) {
          detectedType = "QR_CODE"
        } else if (code.includes('-') && code.length > 20) {
          // Long codes with dashes are likely from our old system, use CODE128
          detectedType = "CODE128"
        } else if (/^[A-Z0-9\-. $\/+%]*$/.test(code) && code.length <= 20) {
          // Only use CODE39 for shorter, simple codes
          detectedType = "CODE39"
        }
        
        existingBarcodes.push({
          id: `existing-${barcode.id}`,
          code: code,
          type: "QR_CODE", // Force QR code for all barcodes
          variantId: variant.id,
          colorName: variant.color?.name || "Unknown",
          sizeName: variant.size?.name || "Unknown",
          quantity: 1,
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

  // Generate QR code data with all product information
  const generateQRCodeData = (productId: number, variantId: number, index: number): string => {
    // For most products, use the SAME QR code for the same variant
    // Only add index for items that need individual tracking
    const productCode = (productId % 1000).toString().padStart(3, '0')
    const variantCode = (variantId % 100).toString().padStart(2, '0')  
    
    // Option 1: Same QR for same variant (recommended for clothing)
    const standardCode = `${productCode}${variantCode}`
    
    // Option 2: Individual tracking (for high-value items)
    const individualCode = `${standardCode}${(index % 100).toString().padStart(2, '0')}`
    
    // For fashion/clothing, use standardCode (same QR for same variant)
    const finalCode = standardCode // Change to individualCode if needed
    
    // Create comprehensive QR code data
    return JSON.stringify({
      productId,
      variantId,
      code: finalCode,
      timestamp: Date.now(),
      type: "product_variant",
      // Add quantity handling for same-variant items
      trackingType: "quantity" // vs "individual"
    })
  }

  // Helper functions for UX improvements
  const getUniqueColors = () => {
    const colors = new Set(variants.map(v => v.colorName).filter(Boolean))
    return Array.from(colors).sort()
  }

  const getUniqueSizes = () => {
    const sizes = new Set(variants.map(v => v.sizeName).filter(Boolean))
    return Array.from(sizes).sort()
  }

  const getFilteredVariants = () => {
    return variants.filter(variant => {
      const matchesSearch = !variantFilter || 
        variant.colorName?.toLowerCase().includes(variantFilter.toLowerCase()) ||
        variant.sizeName?.toLowerCase().includes(variantFilter.toLowerCase())
      
      const matchesColor = colorFilter === "all" || variant.colorName === colorFilter
      const matchesSize = sizeFilter === "all" || variant.sizeName === sizeFilter
      
      return matchesSearch && matchesColor && matchesSize
    })
  }

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked)
    if (checked) {
      const filteredAssignmentIds = new Set(getFilteredVariants().map(v => v.assignmentId))
      setSelectedAssignments(filteredAssignmentIds)
    } else {
      setSelectedAssignments(new Set())
    }
  }

  const toggleAssignment = (assignmentId: number) => {
    const newSelected = new Set(selectedAssignments)
    if (newSelected.has(assignmentId)) {
      newSelected.delete(assignmentId)
    } else {
      newSelected.add(assignmentId)
    }
    setSelectedAssignments(newSelected)
  }

  const generateBarcodes = async () => {
    if (selectedAssignments.size === 0) {
      toast.error("Please select at least one variant assignment")
      return
    }

    setIsGenerating(true)
    let totalGenerated = 0

    try {
      for (const assignmentId of selectedAssignments) {
        const variant = variants.find(v => v.assignmentId === assignmentId)
        
        if (!variant) continue

        const result = await generateProductBarcodes({
          productId: product.id,
          productVariantId: variant.id,
          quantity: 1, // Always generate only one QR code per assignment
        })

        if (result.success && typeof result.barcodes === 'number') {
          totalGenerated += result.barcodes
        } else {
          toast.error(result.error || "Failed to generate QR code for some variants")
        }
      }

      if (totalGenerated > 0) {
        toast.success(`Generated ${totalGenerated} QR code(s) successfully`)
        // Reload existing barcodes to show the new ones
        loadExistingBarcodes()
      } else {
        toast.success("All selected variants already have QR codes")
      }
      
      // Reset selections
      setSelectedAssignments(new Set())
      
    } catch (error) {
      console.error("Error generating QR codes:", error)
      toast.error("Failed to generate QR codes")
    } finally {
      setIsGenerating(false)
    }
  }

  const generatePDF = async () => {
    if (generatedBarcodes.length === 0) {
      toast.error("No barcodes to generate PDF")
      return
    }

    setIsCreatingPDF(true)
    
    try {
      // Dynamic import to avoid SSR issues
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas')
      ])

      // Create a temporary container for rendering
      const container = document.createElement('div')
      container.style.position = 'absolute'
      container.style.left = '-9999px'
      container.style.top = '-9999px'
      container.style.width = '210mm' // A4 width
      container.style.backgroundColor = 'white'
      container.style.padding = `${printSettings.margins}mm`
      
      // Create the barcode grid
      const grid = document.createElement('div')
      grid.style.display = 'grid'
      grid.style.gridTemplateColumns = `repeat(${printSettings.codesPerRow}, 1fr)`
      grid.style.gap = '2mm' // Smaller gap for small labels
      grid.style.pageBreakInside = 'avoid'

      // Add title only if not single-label mode
      if (printSettings.codesPerRow > 1) {
        const title = document.createElement('h2')
        title.textContent = `${product.name} - Barcodes`
        title.style.margin = '0 0 5mm 0'
        title.style.textAlign = 'center'
        title.style.fontSize = '12px'
        container.appendChild(title)
      }

      // Generate barcode elements
      for (const barcode of generatedBarcodes) {
        const item = document.createElement('div')
        item.style.width = `${printSettings.labelWidth}mm`
        item.style.height = `${printSettings.labelHeight}mm`
        item.style.border = '1px solid #ddd'
        item.style.padding = '2mm'
        item.style.display = 'flex'
        item.style.flexDirection = 'column'
        item.style.alignItems = 'center'
        item.style.justifyContent = 'center'
        item.style.pageBreakInside = 'avoid'
        item.style.backgroundColor = 'white'

        // Product name
        if (printSettings.includeProductName) {
          const productInfo = document.createElement('div')
          productInfo.textContent = product.name
          productInfo.style.fontSize = `${printSettings.fontSize - 1}px`
          productInfo.style.textAlign = 'center'
          productInfo.style.color = '#666'
          productInfo.style.marginBottom = '1mm'
          item.appendChild(productInfo)
        }

        // Barcode placeholder (simplified for PDF)
        const barcodeArea = document.createElement('div')
        barcodeArea.style.width = '80%'
        barcodeArea.style.height = '15mm'
        barcodeArea.style.background = 'repeating-linear-gradient(90deg, #000 0px, #000 1px, #fff 1px, #fff 2px)'
        barcodeArea.style.margin = '1mm 0'
        item.appendChild(barcodeArea)

        // Barcode text
        const barcodeText = document.createElement('div')
        barcodeText.textContent = barcode.code
        barcodeText.style.fontSize = `${printSettings.fontSize}px`
        barcodeText.style.fontFamily = 'monospace'
        barcodeText.style.textAlign = 'center'
        barcodeText.style.margin = '1mm 0'
        item.appendChild(barcodeText)

        // Variant info
        if (printSettings.includeVariantInfo) {
          const variantInfo = document.createElement('div')
          variantInfo.textContent = `${barcode.colorName} - ${barcode.sizeName}`
          variantInfo.style.fontSize = `${printSettings.fontSize - 1}px`
          variantInfo.style.textAlign = 'center'
          variantInfo.style.color = '#666'
          item.appendChild(variantInfo)
        }

        grid.appendChild(item)
      }

      container.appendChild(grid)
      document.body.appendChild(container)

      // Convert to canvas
      const canvas = await html2canvas(container, {
        scale: 2,
        backgroundColor: 'white',
        logging: false,
        useCORS: true
      })

      // Remove temporary container
      document.body.removeChild(container)

      // Create PDF
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      const imgData = canvas.toDataURL('image/png')
      const pdfWidth = 210 // A4 width in mm
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)

      // Download the PDF
      const fileName = `${product.name.replace(/[^a-zA-Z0-9]/g, '_')}_barcodes_${new Date().toISOString().split('T')[0]}.pdf`
      pdf.save(fileName)

      toast.success("PDF generated and downloaded successfully!")

    } catch (error) {
      console.error("Error generating PDF:", error)
      toast.error("Failed to generate PDF")
    } finally {
      setIsCreatingPDF(false)
    }
  }

  const downloadBarcodes = () => {
    if (generatedBarcodes.length === 0) {
      toast.error("No barcodes to download")
      return
    }

    // Create a printable HTML document
    const printWindow = window.open('', '_blank')
    if (!printWindow) return

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Barcodes - ${product.name}</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              margin: ${printSettings.margins}mm;
              background: white;
            }
            .barcode-grid {
              display: grid;
              grid-template-columns: repeat(${printSettings.codesPerRow}, 1fr);
              gap: 5mm;
              page-break-inside: avoid;
            }
            .barcode-item {
              width: ${printSettings.labelWidth}mm;
              height: ${printSettings.labelHeight}mm;
              border: 1px solid #ddd;
              padding: 2mm;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              page-break-inside: avoid;
              background: white;
            }
            .barcode-canvas {
              margin: 1mm 0;
            }
            .barcode-text {
              font-size: ${printSettings.fontSize}px;
              font-family: monospace;
              text-align: center;
              margin: 1mm 0;
            }
            .product-info {
              font-size: ${printSettings.fontSize - 1}px;
              text-align: center;
              color: #666;
            }
            @media print {
              body { margin: 0; }
              .barcode-item { border-color: #000; }
            }
          </style>
        </head>
        <body>
          <h2>${product.name} - Barcodes</h2>
          <div class="barcode-grid">
            ${generatedBarcodes.map(barcode => `
              <div class="barcode-item">
                ${printSettings.includeProductName ? `<div class="product-info">${product.name}</div>` : ''}
                <div class="barcode-canvas" style="background: repeating-linear-gradient(90deg, #000 0px, #000 1px, #fff 1px, #fff 2px); width: 80%; height: 20mm;"></div>
                <div class="barcode-text">${barcode.code}</div>
                ${printSettings.includeVariantInfo ? `<div class="product-info">${barcode.colorName} - ${barcode.sizeName}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </body>
      </html>
    `

    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
  }

  const directPrint = async () => {
    if (generatedBarcodes.length === 0) {
      toast.error("No barcodes to print")
      return
    }

    // Create labels HTML with QR codes optimized for 50x25mm thermal printer
    const labelsHtml = generatedBarcodes.map((barcode, index) => {
      // Parse the QR code data to get product info
      let qrData
      try {
        qrData = JSON.parse(barcode.code)
      } catch {
        // Fallback for non-JSON codes
        qrData = {
          color: barcode.colorName,
          size: barcode.sizeName,
          productName: product.name
        }
      }

      return `
        <div class="label">
          <div class="label-content">
            <div class="qr-section">
              <div class="qr-placeholder" data-code="${barcode.code}"></div>
            </div>
            <div class="info-section">
              <div class="product-name">${qrData.productName || product.name}</div>
              <div class="size-display">${qrData.size || barcode.sizeName}</div>
              <div class="color-display">${qrData.color || barcode.colorName}</div>
            </div>
          </div>
        </div>
      `
    }).join('')

    // Create a clean print-ready HTML with optimized layout
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Product Labels - ${product.name}</title>
          <style>
            @page {
              size: ${printSettings.labelWidth}mm ${printSettings.labelHeight}mm;
              margin: 0;
            }
            
            body {
              margin: 0;
              padding: 0;
              font-family: 'Arial Black', Arial, sans-serif;
              background: white;
            }
            
            .label {
              width: ${printSettings.labelWidth}mm;
              height: ${printSettings.labelHeight}mm;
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
            
            /* QR Code section - Left half */
            .qr-section {
              width: 48%;
              height: 100%;
              display: flex;
              align-items: center;
              justify-content: center;
              background: white;
            }
            
            .qr-placeholder {
              width: ${printSettings.labelHeight - 4}mm;
              height: ${printSettings.labelHeight - 4}mm;
              background: white;
              border: 1px solid #000;
              position: relative;
            }
            
            /* Info section - Right half */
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
            
            /* PRODUCT NAME - Small but visible */
            .product-name {
              font-size: 6px;
              font-weight: bold;
              font-family: Arial, sans-serif;
              color: #333;
              line-height: 1;
              margin-bottom: 0.5mm;
              text-transform: uppercase;
              letter-spacing: 0.2px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              width: 100%;
            }
            
            /* SIZE - Very prominent for 2m visibility */
            .size-display {
              font-size: 14px;
              font-weight: 900;
              font-family: 'Arial Black', Arial, sans-serif;
              color: #000;
              line-height: 1;
              margin-bottom: 1mm;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              text-shadow: 0.5px 0.5px 0px rgba(0,0,0,0.3);
            }
            
            /* COLOR - Secondary but clear */
            .color-display {
              font-size: 8px;
              font-weight: bold;
              font-family: Arial, sans-serif;
              color: #333;
              line-height: 1;
              text-transform: uppercase;
              letter-spacing: 0.3px;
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
            // Generate QR codes after page load
            document.addEventListener('DOMContentLoaded', function() {
              const qrPlaceholders = document.querySelectorAll('.qr-placeholder');
              
              qrPlaceholders.forEach(function(placeholder) {
                const code = placeholder.getAttribute('data-code');
                
                try {
                  const qr = qrcode(0, 'M'); // Medium error correction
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
              
              // Auto-print after QR codes are generated
              setTimeout(function() {
                window.print();
                window.close();
              }, 1000);
            });
          </script>
        </body>
      </html>
    `

    // Open print dialog
    const printWindow = window.open('', '_blank', 'width=800,height=600')
    if (!printWindow) {
      toast.error("Please allow pop-ups to use direct printing")
      return
    }

    printWindow.document.write(printContent)
    printWindow.document.close()

    toast.success("Print dialog opened!")
  }

  const clearBarcodes = () => {
    setGeneratedBarcodes([])
    toast.success("Cleared all barcodes")
  }

  return (
    <div className="space-y-6">
      {/* Loading State */}
      {isLoading && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-center space-x-2">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Loading existing barcodes...</span>
            </div>
          </CardContent>
        </Card>
      )}

      {!isLoading && (
        <>
          {/* How it Works Info */}
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <QrCode className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-blue-900 mb-2">How Barcode Printing Works</h3>
                  <div className="text-sm text-blue-700 space-y-1">
                    <p><strong>1. Generate:</strong> Select variants and click "Generate Barcodes" to create scannable codes</p>
                    <p><strong>2. PDF:</strong> Click "Generate PDF" to create a downloadable PDF file ready for printing</p>
                    <p><strong>3. Print:</strong> Use "Print Preview" to open a browser print dialog for direct printing</p>
                    <p><strong>4. Use:</strong> Print on label paper or regular paper, cut labels, and attach to products</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

      {/* Variant Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <QrCode className="mr-2 h-5 w-5" />
            QR Code Generator
            <Badge variant="secondary" className="ml-2 text-xs">Advanced</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* QR Code Info */}
          <div className="p-4 border rounded-lg bg-blue-50 border-blue-200">
            <div className="flex items-center space-x-2">
              <div className="h-4 w-4 bg-blue-500 rounded-full"></div>
              <Label className="text-sm font-medium text-blue-900">
                QR Code Generation (Optimized for 50mm x 25mm thermal printer)
              </Label>
            </div>
            <p className="text-xs text-blue-700 mt-2">
              QR codes are perfect for small thermal labels - scannable with any smartphone camera and work reliably on 50x25mm labels. 
              Each code contains complete product information including variant details.
            </p>
          </div>

          <Separator />

          {/* Improved Variant Selection with Bulk Controls */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-medium">
                Select Variants ({getFilteredVariants().length} of {variants.length})
              </Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAdvancedOptions(!showAdvancedOptions)}
              >
                <Settings className="mr-2 h-4 w-4" />
                {showAdvancedOptions ? 'Hide' : 'Show'} Options
                <ChevronDown className={`ml-1 h-4 w-4 transition-transform ${showAdvancedOptions ? 'rotate-180' : ''}`} />
              </Button>
            </div>

            {/* Advanced Options Panel */}
            {showAdvancedOptions && (
              <div className="p-4 border rounded-lg bg-gray-50 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Search Filter */}
                  <div>
                    <Label htmlFor="variant-search" className="text-sm">Search Variants</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="variant-search"
                        placeholder="Search by color or size..."
                        value={variantFilter}
                        onChange={(e) => setVariantFilter(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>

                  {/* Color Filter */}
                  <div>
                    <Label htmlFor="color-filter" className="text-sm">Filter by Color</Label>
                    <Select value={colorFilter} onValueChange={setColorFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Colors</SelectItem>
                        {getUniqueColors().map(color => (
                          <SelectItem key={color} value={color}>{color}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Size Filter */}
                  <div>
                    <Label htmlFor="size-filter" className="text-sm">Filter by Size</Label>
                    <Select value={sizeFilter} onValueChange={setSizeFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sizes</SelectItem>
                        {getUniqueSizes().map(size => (
                          <SelectItem key={size} value={size}>{size}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Bulk Controls */}
                <div className="flex flex-wrap items-center gap-4 pt-2 border-t">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={selectAll}
                      onCheckedChange={handleSelectAll}
                    />
                    <Label className="text-sm font-medium">Select All Filtered ({getFilteredVariants().length})</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Label htmlFor="bulk-qty" className="text-sm">Bulk Quantity:</Label>
                    <Input
            {/* Compact Assignment List */}
            <div className="max-h-96 overflow-y-auto border rounded-lg">
              <div className="grid grid-cols-1 gap-1">
                {getFilteredVariants().map((variant) => (
                  <div key={variant.assignmentId} className={`flex items-center justify-between p-3 border-b last:border-b-0 hover:bg-gray-50 ${selectedAssignments.has(variant.assignmentId) ? 'bg-blue-50' : ''}`}>
                    <div className="flex items-center space-x-3 flex-1">
                      <Checkbox
                        checked={selectedAssignments.has(variant.assignmentId)}
                        onCheckedChange={() => toggleAssignment(variant.assignmentId)}
                        disabled={variant.hasQRCode} // Disable if QR code already exists
                      />
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <div 
                          className="w-4 h-4 rounded-full border flex-shrink-0"
                          style={{ backgroundColor: variant.colorHex }}
                        />
                        <span className="font-medium text-sm truncate">{variant.colorName}</span>
                        <Badge variant="outline" className="text-xs">{variant.sizeName}</Badge>
                        {variant.hasQRCode && (
                          <Badge variant="secondary" className="text-xs">Has QR Code</Badge>
                        )}
                        {selectedAssignments.has(variant.assignmentId) && (
                          <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {getFilteredVariants().length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <Filter className="mx-auto h-8 w-8 mb-2" />
                  <p>No variants match your filters</p>
                  <Button 
                    variant="link" 
                    size="sm"
                    onClick={() => {
                      setVariantFilter("")
                      setColorFilter("all")
                      setSizeFilter("all")
                    }}
                    className="mt-2"
                  >
                    Clear Filters
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Generate Section */}
          <div className="flex flex-col space-y-3 pt-4 border-t">
            <div className="flex justify-between items-center">
              <div className="text-sm text-muted-foreground">
                {selectedAssignments.size > 0 ? (
                  <>
                    <span className="font-medium text-blue-600">{selectedAssignments.size}</span> assignment(s) selected • 
                    <span className="font-medium text-green-600">{selectedAssignments.size}</span> unique QR code(s) to generate
                  </>
                ) : (
                  "Select variant assignments to generate QR codes"
                )}
              </div>
              {selectedAssignments.size > 10 && (
                <Badge variant="secondary" className="text-xs">
                  Bulk Operation
                </Badge>
              )}
            </div>
            
            <Button 
              onClick={generateBarcodes}
              disabled={selectedVariants.size === 0 || isGenerating}
              size="lg"
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Generating {Object.values(quantities).reduce((sum, qty) => sum + qty, 0)} QR Codes...
                </>
              ) : (
                <>
                  <QrCode className="mr-2 h-4 w-4" />
                  Generate {Object.values(quantities).reduce((sum, qty) => sum + qty, 0) || 0} QR Code{Object.values(quantities).reduce((sum, qty) => sum + qty, 0) !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Generated Barcodes */}
      {generatedBarcodes.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center">
                <BarChart3 className="mr-2 h-5 w-5" />
                Generated Barcodes ({generatedBarcodes.length})
              </CardTitle>
              <div className="flex space-x-2">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={loadExistingBarcodes}
                  disabled={isLoading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    // Quick setup for small thermal printer
                    setPrintSettings({
                      labelWidth: 50,
                      labelHeight: 25,
                      fontSize: 8,
                      includeProductName: false,
                      includeVariantInfo: true,
                      codesPerRow: 1,
                      margins: 0
                    })
                    setUseSimpleCodes(true)
                    toast.success("Configured for 50mm x 25mm thermal printer")
                  }}
                >
                  <Printer className="mr-2 h-4 w-4" />
                  50mm x 25mm Mode
                </Button>
                <Dialog open={printDialogOpen} onOpenChange={setPrintDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Printer className="mr-2 h-4 w-4" />
                      Print Settings
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Thermal Printer Settings (50mm x 25mm)</DialogTitle>
                      <DialogDescription>
                        Optimized for QR codes on small thermal labels. QR code will be placed on the left side with product info on the right.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="label-width">Label Width (mm)</Label>
                          <Input
                            id="label-width"
                            type="number"
                            value={printSettings.labelWidth}
                            onChange={(e) => setPrintSettings(prev => ({ 
                              ...prev, 
                              labelWidth: parseInt(e.target.value) || 50 
                            }))}
                          />
                        </div>
                        <div>
                          <Label htmlFor="label-height">Label Height (mm)</Label>
                          <Input
                            id="label-height"
                            type="number"
                            value={printSettings.labelHeight}
                            onChange={(e) => setPrintSettings(prev => ({ 
                              ...prev, 
                              labelHeight: parseInt(e.target.value) || 25 
                            }))}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="font-size">Font Size</Label>
                          <Input
                            id="font-size"
                            type="number"
                            value={printSettings.fontSize}
                            onChange={(e) => setPrintSettings(prev => ({ 
                              ...prev, 
                              fontSize: parseInt(e.target.value) || 8 
                            }))}
                          />
                        </div>
                        <div>
                          <Label htmlFor="codes-per-row">Codes per Row</Label>
                          <Input
                            id="codes-per-row"
                            type="number"
                            value={printSettings.codesPerRow}
                            onChange={(e) => setPrintSettings(prev => ({ 
                              ...prev, 
                              codesPerRow: parseInt(e.target.value) || 3 
                            }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="include-product-name"
                            checked={printSettings.includeProductName}
                            onCheckedChange={(checked) => setPrintSettings(prev => ({ 
                              ...prev, 
                              includeProductName: checked as boolean 
                            }))}
                          />
                          <Label htmlFor="include-product-name">Include Product Name</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="include-variant-info"
                            checked={printSettings.includeVariantInfo}
                            onCheckedChange={(checked) => setPrintSettings(prev => ({ 
                              ...prev, 
                              includeVariantInfo: checked as boolean 
                            }))}
                          />
                          <Label htmlFor="include-variant-info">Include Variant Info</Label>
                        </div>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
                <Button 
                  onClick={generatePDF}
                  disabled={isCreatingPDF}
                  variant="default"
                >
                  {isCreatingPDF ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Creating PDF...
                    </>
                  ) : (
                    <>
                      <FileText className="mr-2 h-4 w-4" />
                      Generate PDF
                    </>
                  )}
                </Button>
                <Button onClick={directPrint} variant="outline">
                  <Printer className="mr-2 h-4 w-4" />
                  Print Preview
                </Button>
                <Button onClick={downloadBarcodes} variant="outline">
                  <Eye className="mr-2 h-4 w-4" />
                  Preview
                </Button>
                <Button onClick={clearBarcodes} variant="outline" size="sm">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {generatedBarcodes.map((barcode) => {
                // Parse QR code data for better display
                let qrData
                try {
                  qrData = JSON.parse(barcode.code)
                } catch {
                  qrData = {
                    color: barcode.colorName,
                    size: barcode.sizeName,
                    productName: product.name
                  }
                }

                return (
                  <div key={barcode.id} className="bg-white p-6 space-y-3 rounded-lg shadow-sm border">
                    {/* Preview of thermal label layout */}
                    <div className="flex justify-center bg-gray-50 p-4 rounded border-2 border-dashed border-gray-300">
                      <div className="bg-white border border-gray-400 p-2 rounded" style={{ width: '200px', height: '100px' }}>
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
                            <div className="text-xs font-bold text-gray-500 leading-none mb-1">
                              {qrData.productName || product.name}
                            </div>
                            <div className="text-lg font-black text-gray-900 leading-none mb-1">
                              {qrData.size || barcode.sizeName}
                            </div>
                            <div className="text-xs font-bold text-gray-600 leading-none">
                              {qrData.color || barcode.colorName}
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
                        Size: <span className="font-bold">{qrData.size || barcode.sizeName}</span> • 
                        Color: <span className="font-medium">{qrData.color || barcode.colorName}</span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {barcode.type}
                      </Badge>
                    </div>
                    
                    {/* QR Data details */}
                    <details className="text-xs">
                      <summary className="cursor-pointer text-gray-500 hover:text-gray-700">
                        View QR Data
                      </summary>
                      <div className="mt-2 p-2 bg-gray-100 rounded font-mono text-xs text-gray-700 break-all">
                        {JSON.stringify(qrData, null, 2)}
                      </div>
                    </details>
                    
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full"
                      onClick={() => {
                        navigator.clipboard.writeText(barcode.code)
                        toast.success("QR data copied to clipboard")
                      }}
                    >
                      <Copy className="mr-2 h-3 w-3" />
                      Copy QR Data
                    </Button>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
        </>
      )}
    </div>
  )
}
