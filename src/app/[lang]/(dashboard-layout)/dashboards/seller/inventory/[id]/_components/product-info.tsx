"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { DynamicIcon } from "@/components/dynamic-icon"
import { formatCurrency } from "@/lib/utils"
import { cn } from "@/lib/utils"
import type { ProductInfoProps } from "../types"
import styles from "./product-info.module.css"
import { ProductVariants } from "./product-variants"

// Rich text editor component for rendering HTML content
function RichTextRenderer({ content }: { content: string }) {
  return (
    <div 
      className="prose prose-sm max-w-none prose-gray dark:prose-invert 
                 prose-headings:font-semibold prose-p:leading-relaxed 
                 prose-ul:my-2 prose-li:my-1 prose-strong:font-medium
                 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
      dangerouslySetInnerHTML={{ __html: content }}
     dir="rtl"/>
  )
}

export function ProductInfo({ product, warehouseId }: ProductInfoProps) {
  return (
    <div className="space-y-4">
      {/* Pricing Card - Mobile First */}
      <Card className={cn("bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20", styles.pricingCard, "product-info-card")}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DynamicIcon name="DollarSign" className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-muted-foreground">Your Cost</span>
            </div>
            <div className="text-right">
              <div className="text-xl font-bold text-primary">
                {formatCurrency(product.sellerCost)}
              </div>
              <div className="text-xs text-muted-foreground">per unit</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product Variants - Right after cost */}
      {product.variantType !== 'NONE' && product.variants.length > 0 && (
        <ProductVariants 
          product={product}
          warehouseId={warehouseId}
        />
      )}

      {/* Product Essentials - Clean & Minimal */}
      <Card className="product-info-card">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2 mb-3">
            <DynamicIcon name="Info" className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Product Details</h3>
          </div>

          <div className="space-y-3">
            {/* Product Code */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">Code</span>
              <Badge variant="outline" className={cn("font-mono text-xs px-2 py-1", styles.infoBadge)}>
                {product.code}
              </Badge>
            </div>

            <Separator />

            {/* Category */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">Category</span>
              <Badge variant="secondary" className={cn("text-xs px-2 py-1", styles.infoBadge)}>
                {product.category.name}
              </Badge>
            </div>

            <Separator />

            {/* Variants Info - Only if exists */}
            {product.variantType !== 'NONE' && product.variants.length > 0 && (
              <>
                <div className="flex items-center justify-between py-1">
                  <span className="text-sm text-muted-foreground">Variants</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={cn("text-xs px-2 py-1", styles.infoBadge)}>
                      {product.variants.length}
                    </Badge>
                    <Badge variant="outline" className={cn("text-xs px-2 py-1", styles.infoBadge)}>
                      {product.variantType === 'COLOR_SIZE' ? 'Color & Size' : 
                       product.variantType === 'CUSTOM' ? 'Custom' : 'Standard'}
                    </Badge>
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Stock Status - Minimal */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">Stock Status</span>
              <div className="flex items-center gap-2">
                <div className={cn(`h-2 w-2 rounded-full ${
                  product.availableStock === 0 ? 'bg-red-500' :
                  product.availableStock <= 5 ? 'bg-orange-500' :
                  product.availableStock <= 20 ? 'bg-blue-500' : 'bg-green-500'
                }`, styles.statusIndicator)} />
                <span className="text-sm font-medium">
                  {product.availableStock === 0 ? 'Out of Stock' :
                   product.availableStock <= 5 ? 'Low Stock' :
                   product.availableStock <= 20 ? 'In Stock' : 'High Stock'}
                </span>
                <Badge variant="outline" className={cn("text-xs px-2 py-1", styles.infoBadge)}>
                  {product.availableStock}/{product.totalStock}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rich Description - Only if exists */}
      {product.description && product.description.trim() && (
        <Card className="product-info-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <DynamicIcon name="FileText" className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-medium">Description</h3>
            </div>
            
            <div className={cn("bg-muted/30 rounded-lg p-3 border-l-4 border-primary/30", styles.richContent)}>
              {/* Check if description contains HTML tags (rich text) */}
              {product.description.includes('<') || product.description.includes('>') ? (
                <RichTextRenderer content={product.description} />
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Stats - Mobile Optimized */}
      <Card className="product-info-card">
        <CardContent className="p-4">
          <div className={cn("grid grid-cols-2 gap-4", styles.statsGrid)}>
            <div className={cn("text-center", styles.statsItem)}>
              <div className="text-lg font-semibold text-primary">
                {product.totalStock}
              </div>
              <div className="text-xs text-muted-foreground">Total Units</div>
            </div>
            <div className={cn("text-center", styles.statsItem)}>
              <div className="text-lg font-semibold text-green-600">
                {product.availableStock}
              </div>
              <div className="text-xs text-muted-foreground">Available</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
