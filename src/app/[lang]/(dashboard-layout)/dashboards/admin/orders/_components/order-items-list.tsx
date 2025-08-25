import Image from "next/image"
import { formatPrice } from "@/lib/format"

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
}

export function OrderItemsList({ items }: OrderItemsListProps) {
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div key={item.id} className="flex items-center gap-4 p-4 border rounded-lg">
          {/* Product Image */}
          <div className="relative w-16 h-16 bg-gray-100 rounded-md overflow-hidden">
            {item.productVariantAssignment.product.images[0] ? (
              <Image
                src={item.productVariantAssignment.product.images[0]}
                alt={item.productVariantAssignment.product.name}
                fill
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <span className="text-xs">No Image</span>
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="flex-1">
            <h4 className="font-medium">{item.productVariantAssignment.product.name}</h4>
            <p className="text-sm text-muted-foreground">
              {item.productVariantAssignment.productVariant.name}
            </p>
            <p className="text-xs text-muted-foreground">
              SKU: {item.productVariantAssignment.productVariant.sku}
            </p>
          </div>

          {/* Quantity and Pricing */}
          <div className="text-right">
            <p className="font-medium">Qty: {item.quantity}</p>
            <p className="text-sm text-muted-foreground">
              {formatPrice(item.price)} each
            </p>
            <p className="font-medium text-green-600">
              {formatPrice(item.totalPrice)}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
