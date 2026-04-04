"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import styles from "./product-header.module.css"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { ProductHeaderProps } from "../types"

import { cn, formatCurrency } from "@/lib/utils"

import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DynamicIcon } from "@/components/dynamic-icon"

interface ExtendedProductHeaderProps extends ProductHeaderProps {
  dictionary: SellerDashboardDictionary["inventory"]["productDetail"]
  locale: LocaleType
}

export function ProductHeader({
  product,
  dictionary,
  locale,
}: ExtendedProductHeaderProps) {
  const router = useRouter()
  const { toast } = useToast()

  const getStatusInfo = (status: string) => {
    switch (status) {
      case "AVAILABLE":
        return {
          label: dictionary.status.available,
          icon: "CircleCheck" as const,
        }
      case "SOLD_OUT":
        return {
          label: dictionary.status.soldOut,
          icon: "CircleX" as const,
        }
      case "DRAFT":
        return {
          label: dictionary.status.draft,
          icon: "Clock" as const,
        }
      case "PENDING":
        return {
          label: dictionary.status.pendingReview,
          icon: "Clock" as const,
        }
      default:
        return {
          label: status.replace("_", " "),
          icon: "Info" as const,
        }
    }
  }

  const statusInfo = getStatusInfo(product.status)

  const ratingValueTemplate = dictionary.info?.ratingValue
  const ratingNotSetTemplate = dictionary.info?.ratingNotSet
  const ratingLabel = (() => {
    if (product.ratingStars > 0) {
      if (
        typeof ratingValueTemplate === "string" &&
        ratingValueTemplate.length > 0
      ) {
        return ratingValueTemplate.replace(
          "{rating}",
          product.ratingStars.toString()
        )
      }
      return `${product.ratingStars}/5`
    }
    return ratingNotSetTemplate ?? ""
  })()

  const allWarehousesLabel = dictionary.scope.allWarehouses
  const warehousePrefix = dictionary.scope.warehousePrefix
  const scopeLabel = product.selectedWarehouseId
    ? `${warehousePrefix}: ${product.selectedWarehouseName ?? "Selected"}`
    : allWarehousesLabel

  // Seller actions
  const shareProductUrl = async () => {
    try {
      const url = window.location.href

      // Check if clipboard API is available
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url)
        toast({
          title: dictionary.toasts.linkCopied.title,
          description: dictionary.toasts.linkCopied.description,
        })
      } else {
        // Fallback for older browsers
        const textArea = document.createElement("textarea")
        textArea.value = url
        textArea.style.position = "fixed"
        textArea.style.opacity = "0"
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()

        try {
          document.execCommand("copy")
          toast({
            title: dictionary.toasts.linkCopied.title,
            description: dictionary.toasts.linkCopied.description,
          })
        } catch (_err) {
          toast({
            title: dictionary.toasts.linkCopyFailed.title,
            description: dictionary.toasts.linkCopyFailed.description,
            variant: "destructive",
          })
        }

        document.body.removeChild(textArea)
      }
    } catch (error) {
      console.error("Failed to copy link:", error)
      toast({
        title: dictionary.toasts.linkCopyFailed.title,
        description: dictionary.toasts.linkCopyFailed.description,
        variant: "destructive",
      })
    }
  }

  const exportProductData = () => {
    try {
      const productData = {
        id: product.id,
        name: product.name,
        code: product.code,
        category: product.category.name,
        status: product.status,
        sellerCost: product.sellerCost,
        description: product.description,
        totalStock: product.totalStock,
        availableStock: product.availableStock,
        variants: product.variants?.map((variant) => ({
          sku: variant.sku,
          barcode: variant.barcode,
          color: variant.variant.colorVariant?.name,
          size: variant.variant.sizeVariant?.name,
          stocks: variant.stocks?.map((stock) => ({
            warehouse: stock.warehouse?.name,
            quantity: stock.quantity,
            available: stock.availableQuantity,
          })),
        })),
        exportedAt: new Date().toISOString(),
        exportedBy: "Seller Dashboard",
      }

      const blob = new Blob([JSON.stringify(productData, null, 2)], {
        type: "application/json",
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      const filename = `product_${product.code}_${new Date().toISOString().split("T")[0]}.json`
      link.download = filename
      link.style.display = "none"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      toast({
        title: dictionary.toasts.exportComplete.title,
        description: dictionary.toasts.exportComplete.description.replace(
          "{filename}",
          filename
        ),
      })
    } catch (error) {
      console.error("Failed to export data:", error)
      toast({
        title: dictionary.toasts.exportFailed.title,
        description: dictionary.toasts.exportFailed.description,
        variant: "destructive",
      })
    }
  }

  const refreshData = () => {
    try {
      toast({
        title: dictionary.toasts.refreshing.title,
        description: dictionary.toasts.refreshing.description,
      })

      // Add a small delay to show the toast before reload
      setTimeout(() => {
        window.location.reload()
      }, 500)
    } catch (error) {
      console.error("Failed to refresh:", error)
      toast({
        title: dictionary.toasts.refreshFailed.title,
        description: dictionary.toasts.refreshFailed.description,
        variant: "destructive",
      })
    }
  }

  const handlePrintDetails = () => {
    try {
      // Create a printable version of the product details
      const printWindow = window.open("", "_blank")
      if (printWindow) {
        const printContent = `
          <!DOCTYPE html>
          <html>
            <head>
              <title>Product Details - ${product.name}</title>
              <style>
                body { font-family: Arial, sans-serif; margin: 20px; }
                .header { border-bottom: 2px solid #ccc; padding-bottom: 10px; margin-bottom: 20px; }
                .section { margin-bottom: 20px; }
                .label { font-weight: bold; }
                table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
              </style>
            </head>
            <body>
              <div class="header">
                <h1>${product.name}</h1>
                <p><span class="label">Code:</span> ${product.code}</p>
                <p><span class="label">Category:</span> ${product.category.name}</p>
                <p><span class="label">Status:</span> ${product.status}</p>
              </div>
              
              <div class="section">
                <h3>Pricing & Stock</h3>
                <p><span class="label">Seller Cost:</span> ${formatCurrency(product.sellerCost, locale)}</p>
                <p><span class="label">Total Stock:</span> ${product.totalStock}</p>
                <p><span class="label">Available Stock:</span> ${product.availableStock}</p>
                <p><span class="label">Reserved Stock:</span> ${product.totalStock - product.availableStock}</p>
              </div>
              
              ${
                product.description
                  ? `
                <div class="section">
                  <h3>Description</h3>
                  <p>${product.description}</p>
                </div>
              `
                  : ""
              }
              
              <div class="section">
                <p><small>Generated on: ${new Date().toLocaleString(locale)}</small></p>
              </div>
            </body>
          </html>
        `

        printWindow.document.write(printContent)
        printWindow.document.close()
        printWindow.print()

        toast({
          title: dictionary.toasts.printReady.title,
          description: dictionary.toasts.printReady.description,
        })
      } else {
        // Fallback to regular print
        window.print()
      }
    } catch (error) {
      console.error("Failed to print:", error)
      toast({
        title: dictionary.toasts.printFailed.title,
        description: dictionary.toasts.printFailed.description,
        variant: "destructive",
      })
    }
  }

  return (
    <Card className={cn("shadow-sm", styles.headerCard)}>
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Top Row - Navigation & Actions */}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              className={cn("text-sm", styles.actionButton)}
              onClick={() => router.back()}
            >
              <DynamicIcon name="ArrowLeft" className="h-4 w-4 mr-2" />
              {dictionary.backToInventory}
            </Button>

            <div className="flex items-center gap-1">
              {/* Refresh Button */}
              <Button
                variant="ghost"
                size="sm"
                className={styles.actionButton}
                onClick={refreshData}
                title={dictionary.actions.refresh}
              >
                <DynamicIcon name="RefreshCw" className="h-4 w-4" />
              </Button>

              {/* Actions Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={styles.actionButton}
                    title={dictionary.actions.actionsMenu}
                  >
                    <DynamicIcon name="Ellipsis" className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>
                    {dictionary.actions.actionsMenu}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={shareProductUrl}>
                    <DynamicIcon name="Share2" className="h-4 w-4 mr-2" />
                    {dictionary.actions.copyLink}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={exportProductData}>
                    <DynamicIcon name="Download" className="h-4 w-4 mr-2" />
                    {dictionary.actions.exportData}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handlePrintDetails}>
                    <DynamicIcon name="Printer" className="h-4 w-4 mr-2" />
                    {dictionary.actions.printDetails}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Main Product Info */}
          <div className="space-y-2">
            {/* Product Title & Status */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h1
                  className={cn(
                    "text-xl font-semibold leading-tight",
                    styles.productTitle
                  )}
                >
                  {product.name}
                </h1>
              </div>
              <Badge
                variant={
                  product.status === "AVAILABLE" ? "default" : "secondary"
                }
                className={cn("flex items-center gap-1.5", styles.statusBadge)}
              >
                <DynamicIcon name={statusInfo.icon} className="h-3 w-3" />
                {statusInfo.label}
              </Badge>
            </div>

            {/* Product Meta & Price */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              {/* Meta Information */}
              <div
                className={cn(
                  "flex items-center gap-4 text-sm text-muted-foreground",
                  styles.metaInfo
                )}
              >
                <div className="flex items-center gap-1">
                  <DynamicIcon name="Hash" className="h-3 w-3" />
                  <span className="font-mono">{product.code}</span>
                </div>
                <div className="flex items-center gap-1">
                  <DynamicIcon name="Tag" className="h-3 w-3" />
                  <span>{product.category.name}</span>
                </div>
                {product.variants && product.variants.length > 0 && (
                  <div className="flex items-center gap-1">
                    <DynamicIcon name="Layers" className="h-3 w-3" />
                    <span>
                      {product.variants.length} {dictionary.info.variants}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <DynamicIcon
                    name="Star"
                    className={cn(
                      "h-3 w-3",
                      product.ratingStars > 0
                        ? "text-amber-500"
                        : "text-muted-foreground"
                    )}
                  />
                  <span>{ratingLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stock Overview Bar */}
          <div
            className={cn(
              "bg-muted/50 rounded-md p-3 border",
              styles.stockOverview
            )}
          >
            <div className="mb-2 text-xs text-muted-foreground">
              {scopeLabel}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className={cn("flex items-center gap-2", styles.stockItem)}>
                <div className="w-8 h-8 bg-primary/10 rounded-md flex items-center justify-center">
                  <DynamicIcon
                    name="Package"
                    className="h-4 w-4 text-primary"
                  />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    {dictionary.stockOverview.total}
                  </div>
                  <div className="text-sm font-medium">
                    {product.totalStock}
                  </div>
                </div>
              </div>

              <div className={cn("flex items-center gap-2", styles.stockItem)}>
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-md flex items-center justify-center">
                  <DynamicIcon
                    name="CircleCheck"
                    className="h-4 w-4 text-green-600 dark:text-green-400"
                  />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    {dictionary.stockOverview.available}
                  </div>
                  <div className="text-sm font-medium">
                    {product.availableStock}
                  </div>
                </div>
              </div>

              <div className={cn("flex items-center gap-2", styles.stockItem)}>
                <div className="w-8 h-8 bg-orange-100 dark:bg-orange-900/30 rounded-md flex items-center justify-center">
                  <DynamicIcon
                    name="Clock"
                    className="h-4 w-4 text-orange-600 dark:text-orange-400"
                  />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    {dictionary.stockOverview.reserved}
                  </div>
                  <div className="text-sm font-medium">
                    {product.totalStock - product.availableStock}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
