import Image from "next/image"
import { Package, CheckCircle, XCircle, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

interface StockRequestItem {
  id: number
  requestedQuantity: number
  approvedQuantity?: number | null
  availableQuantity?: number | null
  notes?: string | null
  productVariantAssignment: {
    product: {
      name: string
      code: string
      images: string[]
    }
    productVariant: {
      color?: {
        name: string
        hexCode: string | null
      } | null
      size?: {
        name: string
      } | null
    }
  }
}

interface StockRequestItemsListProps {
  items: StockRequestItem[]
}

export function StockRequestItemsList({ items }: StockRequestItemsListProps) {
  if (!items || items.length === 0) {
    return (
      <div className="text-center py-8">
        <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <p className="text-muted-foreground">No items in this request</p>
      </div>
    )
  }

  const getItemStatus = (item: StockRequestItem) => {
    if (item.approvedQuantity === null || item.approvedQuantity === undefined) {
      return "pending"
    }
    if (item.approvedQuantity === 0) {
      return "rejected"
    }
    if (item.approvedQuantity < item.requestedQuantity) {
      return "partial"
    }
    return "approved"
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "rejected":
        return <XCircle className="h-4 w-4 text-red-600" />
      case "partial":
        return <CheckCircle className="h-4 w-4 text-orange-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-400" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-200">Approved</Badge>
      case "rejected":
        return <Badge variant="destructive">Rejected</Badge>
      case "partial":
        return <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-200">Partial</Badge>
      default:
        return <Badge variant="outline">Pending Review</Badge>
    }
  }

  const formatVariantName = (variant: StockRequestItem['productVariantAssignment']['productVariant']) => {
    const parts = []
    if (variant.color?.name) parts.push(variant.color.name)
    if (variant.size?.name) parts.push(variant.size.name)
    return parts.length > 0 ? parts.join(' - ') : 'Standard'
  }

  return (
    <div className="space-y-4">
      {items.map((item) => {
        const status = getItemStatus(item)
        const product = item.productVariantAssignment.product
        const variant = item.productVariantAssignment.productVariant
        const imageUrl = product.images && product.images.length > 0 ? product.images[0] : null

        return (
          <Card key={item.id} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex gap-4">
                {/* Product Image */}
                <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
                  {imageUrl ? (
                    <Image
                      src={imageUrl}
                      alt={product.name}
                      fill
                      className="object-cover"
                      sizes="64px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Package className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                </div>

                {/* Product Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-medium truncate">{product.name}</h4>
                      <p className="text-sm text-muted-foreground">{product.code}</p>
                      <p className="text-sm text-muted-foreground">
                        Variant: {formatVariantName(variant)}
                      </p>
                      {variant.color?.hexCode && (
                        <div className="flex items-center gap-2 mt-1">
                          <div 
                            className="w-3 h-3 rounded-full border border-gray-300"
                            style={{ backgroundColor: variant.color.hexCode }}
                          />
                          <span className="text-xs text-muted-foreground">{variant.color.name}</span>
                        </div>
                      )}
                    </div>

                    {/* Status and Quantities */}
                    <div className="text-right space-y-2">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(status)}
                        {getStatusBadge(status)}
                      </div>
                      
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Requested:</span>
                          <span className="font-medium">{item.requestedQuantity}</span>
                        </div>
                        
                        {item.approvedQuantity !== null && item.approvedQuantity !== undefined && (
                          <div className="flex justify-between gap-4">
                            <span className="text-muted-foreground">Approved:</span>
                            <span className={cn(
                              "font-medium",
                              item.approvedQuantity === 0 ? "text-red-600" :
                              item.approvedQuantity < item.requestedQuantity ? "text-orange-600" :
                              "text-green-600"
                            )}>
                              {item.approvedQuantity}
                            </span>
                          </div>
                        )}
                        
                        {item.availableQuantity !== null && item.availableQuantity !== undefined && (
                          <div className="flex justify-between gap-4">
                            <span className="text-muted-foreground">Available:</span>
                            <span className="text-muted-foreground">{item.availableQuantity}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Item Notes */}
                  {item.notes && (
                    <>
                      <Separator className="my-3" />
                      <div className="text-sm">
                        <span className="font-medium text-muted-foreground">Notes:</span>
                        <p className="mt-1 text-muted-foreground italic">{item.notes}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
