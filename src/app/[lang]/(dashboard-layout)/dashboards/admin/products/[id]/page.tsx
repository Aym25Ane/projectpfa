import * as React from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Edit, MoreHorizontal, Share2 } from "lucide-react"

import type { Metadata } from "next"

import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { BarcodeGenerator } from "./_components/barcode-generator"
import { ProductDetailTabs } from "./_components/product-detail-tabs"
import { ProductImageGallery } from "./_components/product-image-gallery"
import { ProductVariantsTable } from "./_components/product-variants-table"
import { getProductById, getProductStockSummary } from "./_lib/queries"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const product = await getProductById(parseInt(id))

  if (!product) {
    return {
      title: "Product Not Found",
    }
  }

  return {
    title: `${product.name} - Product Details`,
    description: product.description || `Details for ${product.name}`,
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}) {
  const { lang, id } = await params
  const locale = resolveLocaleParam(lang)
  const productId = parseInt(id)

  if (isNaN(productId)) {
    notFound()
  }

  const product = await getProductById(productId)

  if (!product) {
    notFound()
  }

  // Get stock summary for the product
  const stockSummary = await getProductStockSummary(productId)

  // Check if product has media files
  const hasMedia =
    product.images.length > 0 || (product.video && product.video.length > 0)

  return (
    <div className="container mx-auto py-4 sm:py-6 space-y-6 sm:space-y-8 px-4 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        {/* Top Row - Back button and Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <Link href={`/${locale}/dashboards/admin/products`}>
            <Button
              variant="outline"
              size="sm"
              className="text-xs sm:text-sm w-full sm:w-auto"
            >
              <ArrowLeft className="mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              Back to Products
            </Button>
          </Link>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="text-xs sm:text-sm flex-1 sm:flex-initial"
            >
              <Share2 className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden xs:inline">Share</span>
            </Button>
            <Link
              href={`/${locale}/dashboards/admin/products/${product.id}/edit`}
              className="flex-1 sm:flex-initial"
            >
              <Button
                variant="default"
                size="sm"
                className="w-full text-xs sm:text-sm"
              >
                <Edit className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
                <span className="hidden xs:inline">Edit</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              className="px-2 sm:px-3 shrink-0"
            >
              <MoreHorizontal className="h-3 w-3 sm:h-4 sm:w-4" />
            </Button>
          </div>
        </div>

        {/* Bottom Row - Title and Badges */}
        <div className="space-y-3">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight break-words">
              {product.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Badge
              variant={product.status === "AVAILABLE" ? "default" : "secondary"}
              className="text-xs px-2 py-1"
            >
              {product.status === "AVAILABLE"
                ? "Available"
                : product.status.replace("_", " ")}
            </Badge>
            <Badge variant="outline" className="text-xs px-2 py-1">
              {product.category?.name || "Uncategorized"}
            </Badge>
            <Badge variant="outline" className="text-xs px-2 py-1 font-mono">
              ID: {product.id}
            </Badge>
            {product.isPublic ? (
              <Badge
                variant="default"
                className="text-xs px-2 py-1 bg-green-500 hover:bg-green-600"
              >
                Public
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-xs px-2 py-1">
                Private
              </Badge>
            )}
          </div>
        </div>
      </div>

      <Separator />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left Column - Image Gallery (if has media) */}
        {hasMedia && (
          <div className="lg:col-span-5">
            <ProductImageGallery
              images={product.images}
              video={product.video}
              productName={product.name}
            />
          </div>
        )}

        {/* Right Column - Product Information */}
        <div className={hasMedia ? "lg:col-span-7" : "lg:col-span-12"}>
          <div className="space-y-6 lg:space-y-8">
            {/* Tabbed Product Information */}
            <ProductDetailTabs product={product} stockSummary={stockSummary} />
          </div>
        </div>
      </div>

      {/* Full Width Section - Variants Table */}
      <div className="space-y-6 lg:space-y-8">
        <Separator />
        <ProductVariantsTable product={product} />
      </div>

      {/* Full Width Section - Barcode Generator */}
      <div className="space-y-6 lg:space-y-8">
        <Separator />
        <BarcodeGenerator product={product} />
      </div>

      {/* Placeholder for Additional Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
        {/* Analytics Section */}
        <div className="bg-muted/30 border border-dashed rounded-lg p-6 lg:p-8 text-center">
          <h3 className="text-base sm:text-lg font-semibold mb-2">
            Product Analytics
          </h3>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Sales data, view counts, and performance metrics will be displayed
            here.
          </p>
        </div>

        {/* Related Products */}
        <div className="bg-muted/30 border border-dashed rounded-lg p-6 lg:p-8 text-center">
          <h3 className="text-base sm:text-lg font-semibold mb-2">
            Related Products
          </h3>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Products in the same category or with similar attributes.
          </p>
        </div>
      </div>
    </div>
  )
}
