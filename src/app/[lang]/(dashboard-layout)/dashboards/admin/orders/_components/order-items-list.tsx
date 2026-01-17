import Image from "next/image"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"

// Simple blur placeholder for loading state
const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

type OrderItemsListDictionary = {
  noImage?: string
  quantity?: string
  unitPrice?: string
  sku?: string
}

interface OrderItemsListProps {
  items: Array<{
    id: number
    quantity: number
    price: number
    totalPrice: number
    productVariantAssignment: {
      product: {
        name: string
        images: string[]
      }
      productVariant: {
        name: string
        sku: string
      }
    }
  }>
  dictionary?: OrderItemsListDictionary
  locale?: LocaleType | string
}

const formatTemplate = (
  template: string | undefined,
  values: Record<string, string>
) => {
  if (!template) return undefined

  return Object.entries(values).reduce((accumulator, [key, value]) => {
    return accumulator.replace(new RegExp(`\{${key}\}`, "g"), value)
  }, template)
}

export function OrderItemsList({
  items,
  dictionary,
  locale,
}: OrderItemsListProps) {
  const noImageLabel = dictionary?.noImage ?? "No Image"
  const quantityTemplate = dictionary?.quantity ?? "Qty: {count}"
  const unitPriceTemplate = dictionary?.unitPrice ?? "{price} each"
  const skuLabel = dictionary?.sku ?? "SKU"

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-4 p-4 border rounded-lg"
        >
          {/* Product Image */}
          <div className="relative w-16 h-16 bg-gray-100 rounded-md overflow-hidden">
            {item.productVariantAssignment.product.images[0] ? (
              <Image
                src={item.productVariantAssignment.product.images[0]}
                alt={item.productVariantAssignment.product.name}
                fill
                className="object-cover"
                loading="lazy"
                decoding="async"
                placeholder="blur"
                blurDataURL={BLUR_PLACEHOLDER}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <span className="text-xs">{noImageLabel}</span>
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="flex-1">
            <h4 className="font-medium">
              {item.productVariantAssignment.product.name}
            </h4>
            <p className="text-sm text-muted-foreground">
              {item.productVariantAssignment.productVariant.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {skuLabel}: {item.productVariantAssignment.productVariant.sku}
            </p>
          </div>

          {/* Quantity and Pricing */}
          <div className="text-right">
            <p className="font-medium">
              {formatTemplate(quantityTemplate, {
                count: item.quantity.toString(),
              }) ?? `Qty: ${item.quantity}`}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatTemplate(unitPriceTemplate, {
                price: formatPrice(item.price, undefined, locale),
              }) ?? `${formatPrice(item.price, undefined, locale)} each`}
            </p>
            <p className="font-medium text-green-600">
              {formatPrice(item.totalPrice, undefined, locale)}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
