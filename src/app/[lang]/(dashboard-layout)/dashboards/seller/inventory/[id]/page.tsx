import * as React from "react"
import { notFound } from "next/navigation"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Separator } from "@/components/ui/separator"
import { ProductHeader } from "./_components/product-header"
import { ProductImageGallery } from "./_components/product-image-gallery"
import { ProductInfo } from "./_components/product-info"
import { getProductDetails } from "./_lib/queries"

interface ProductDetailPageProps {
  params: Promise<{ id: string; lang: string }>
  searchParams: Promise<{ warehouseId?: string }>
}

export default async function ProductDetailPage(props: ProductDetailPageProps) {
  const params = await props.params
  const searchParams = await props.searchParams

  const productId = parseInt(params.id)
  const parsedWarehouseId = searchParams.warehouseId
    ? parseInt(searchParams.warehouseId)
    : undefined
  const warehouseId =
    parsedWarehouseId !== undefined && Number.isNaN(parsedWarehouseId)
      ? undefined
      : parsedWarehouseId
  const locale = resolveLocaleParam(params.lang)

  if (isNaN(productId)) {
    notFound()
  }

  const [dictionary, productData] = await Promise.all([
    getDictionary(locale),
    getProductDetails(productId, warehouseId),
  ])

  if (!productData) {
    notFound()
  }

  const inventoryDict = dictionary.sellerDashboard.inventory

  // Check if product has media files
  const hasMedia =
    productData.images.length > 0 ||
    (productData.video && productData.video.length > 0)

  return (
    <div className="container mx-auto py-4 sm:py-6 space-y-6 sm:space-y-8 px-4 sm:px-6">
      {/* Header */}
      <ProductHeader
        product={productData}
        dictionary={inventoryDict.productDetail}
        locale={locale}
      />

      <Separator />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left Column - Image Gallery */}
        {hasMedia && (
          <div className="lg:col-span-5">
            <ProductImageGallery
              images={productData.images}
              video={productData.video}
              productName={productData.name}
            />
          </div>
        )}

        {/* Right Column - Product Information */}
        <div className={hasMedia ? "lg:col-span-7" : "lg:col-span-12"}>
          <ProductInfo
            product={productData}
            dictionary={inventoryDict.productDetail}
            locale={locale}
          />
        </div>
      </div>
    </div>
  )
}
