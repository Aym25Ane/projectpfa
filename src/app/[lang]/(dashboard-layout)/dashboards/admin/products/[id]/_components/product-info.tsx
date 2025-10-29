"use client"

import DangerouslySetHtmlContent from "dangerously-set-html-content"
import {
  Calendar,
  FileText,
  Globe,
  Package,
  Shield,
  Star,
  Tag,
  User,
} from "lucide-react"

import type { ProductDetailData } from "../types"

import { formatDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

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
          <span className="text-muted-foreground font-medium">
            Product Code
          </span>
          <Badge variant="outline" className="font-mono w-fit">
            {product.code}
          </Badge>
        </div>

        <Separator />

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground font-medium">Category</span>
          <Badge variant="secondary" className="w-fit">
            {product.category.name}
          </Badge>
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
          <Badge
            variant={getSellerTypeVariant(product.minimumSellerType)}
            className="w-fit"
          >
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
            <Star className="mr-1 h-4 w-4" />
            Rating
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: 5 }).map((_, index) => (
              <Star
                key={index}
                className={`h-4 w-4 ${
                  index < product.ratingStars
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-muted-foreground"
                }`}
              />
            ))}
            <Badge variant="secondary" className="ml-1 text-xs">
              {product.ratingStars}/5
            </Badge>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <Globe className="mr-1 h-4 w-4" />
            Visibility
          </span>
          <Badge
            variant={product.isPublic ? "default" : "secondary"}
            className="w-fit"
          >
            {product.isPublic ? "Public" : "Private"}
          </Badge>
        </div>

        <Separator />

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <span className="text-muted-foreground flex items-center font-medium">
            <User className="mr-1 h-4 w-4" />
            Provider
          </span>
          <div className="flex flex-col items-end gap-1">
            {product.provider ? (
              <>
                <Badge variant="outline" className="w-fit">
                  {product.provider.firstName} {product.provider.lastName}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {product.provider.email}
                </span>
              </>
            ) : (
              <Badge variant="destructive" className="w-fit text-xs">
                Provider Not Found
              </Badge>
            )}
          </div>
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
      {!product.isPublic &&
        product.allowedSellers &&
        product.allowedSellers.length > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <span className="text-sm font-medium flex items-center">
                <User className="mr-2 h-4 w-4" />
                Allowed Sellers ({product.allowedSellers.length})
              </span>
              <div className="grid gap-2">
                {product.allowedSellers.map((seller) => (
                  <div
                    key={seller.id}
                    className="flex items-center justify-between p-2 border rounded-lg"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">
                        {seller.firstName} {seller.lastName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {seller.email}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono">
                      {seller.id}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

      {/* Show message when private but no specific sellers */}
      {!product.isPublic &&
        (!product.allowedSellers || product.allowedSellers.length === 0) && (
          <>
            <Separator />
            <div className="space-y-3">
              <span className="text-sm font-medium flex items-center">
                <User className="mr-2 h-4 w-4" />
                Allowed Sellers
              </span>
              <div className="text-sm text-muted-foreground p-3 bg-muted rounded-lg">
                This product is private but no specific sellers are configured.
                Only admins can access this product.
              </div>
            </div>
          </>
        )}
    </div>
  )
}
