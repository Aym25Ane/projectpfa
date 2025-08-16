"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { formatDate } from "@/lib/utils"
import { Package, Tag, Shield, Globe, Calendar, User, FileText } from "lucide-react"
import DangerouslySetHtmlContent from "dangerously-set-html-content"
import type { ProductDetailData } from "../types"

interface ProductInfoProps {
  product: ProductDetailData
}

export function ProductInfo({ product }: ProductInfoProps) {
  const getStatusVariant = (status: string) => {
    switch (status) {
      case "AVAILABLE":
        return "default"
      case "DRAFT":
        return "secondary"
      case "SOLD_OUT":
        return "destructive"
      default:
        return "outline"
    }
  }

  const getSellerTypeVariant = (type: string) => {
    switch (type) {
      case "NORMAL":
        return "outline"
      case "AFFILIATE":
        return "secondary"
      case "WAREHOUSE":
        return "default"
      default:
        return "outline"
    }
  }

  const getVariantTypeLabel = (type: string) => {
    switch (type) {
      case "COLOR_SIZE":
        return "Color & Size"
      case "CUSTOM":
        return "Custom Variants"
      case "NONE":
        return "No Variants"
      default:
        return type
    }
  }

  return (
    <div className="space-y-6 p-4">
      {/* Basic Information Grid */}
      <div className="grid gap-3">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground font-medium">Product Code</span>
          <Badge variant="outline" className="font-mono w-fit">
            {product.code}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground font-medium">Category</span>
          <Badge variant="secondary" className="w-fit">{product.category.name}</Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Tag className="mr-1 h-4 w-4" />
            Status
          </span>
          <Badge variant={getStatusVariant(product.status)} className="w-fit">
            {product.status}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Shield className="mr-1 h-4 w-4" />
            Minimum Seller Type
          </span>
          <Badge variant={getSellerTypeVariant(product.minimumSellerType)} className="w-fit">
            {product.minimumSellerType}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Package className="mr-1 h-4 w-4" />
            Variant Type
          </span>
          <Badge variant="outline" className="w-fit">
            {getVariantTypeLabel(product.variantType)}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Globe className="mr-1 h-4 w-4" />
            Visibility
          </span>
          <Badge variant={product.isPublic ? "default" : "secondary"} className="w-fit">
            {product.isPublic ? "Public" : "Private"}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <User className="mr-1 h-4 w-4" />
            Provider ID
          </span>
          <Badge variant="outline" className="font-mono w-fit">
            {product.providerId}
          </Badge>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Calendar className="mr-1 h-4 w-4" />
            Created
          </span>
          <span className="font-medium text-sm">
            {formatDate(product.createdAt)}
          </span>
        </div>
        
        <Separator />
        
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Calendar className="mr-1 h-4 w-4" />
            Last Updated
          </span>
          <span className="font-medium text-sm">
            {formatDate(product.updatedAt)}
          </span>
        </div>
      </div>

      {/* Rich Text Description */}
      {product.description && (
        <>
          <Separator />
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Description</span>
            </div>
            <div className="prose prose-sm max-w-none dark:prose-invert prose-img:rounded-lg prose-img:max-w-full prose-img:h-auto">
              <div className="bg-muted/50 p-4 rounded-lg border overflow-hidden">
                <DangerouslySetHtmlContent html={product.description} />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Allowed Sellers (when not public) */}
      {!product.isPublic && product.allowedSellerIds.length > 0 && (
        <>
          <Separator />
          <div className="space-y-3">
            <span className="text-sm font-medium">Allowed Sellers</span>
            <div className="flex flex-wrap gap-1">
              {product.allowedSellerIds.map((sellerId) => (
                <Badge key={sellerId} variant="outline" className="text-xs">
                  {sellerId}
                </Badge>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
