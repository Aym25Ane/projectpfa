import * as React from "react"
import Image from "next/image"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Search, Package } from "lucide-react"
import { toast } from "sonner"
import { getAvailablePurchasesForReturn } from "../_lib/queries"
import { ProductVariantsDialog } from "./product-variants-dialog"
import type { ReturnItem } from "../types"

interface Purchase {
  id: number
  productId: number
  productName: string
  productCode: string
  productImages: string[]
  totalQuantity: number
  totalReturned: number
  availableToReturn: number
  averagePrice: number
  variantCount: number
}

interface ManualPurchaseSelectorProps {
  onItemSelected: (item: ReturnItem) => void
  cart: ReturnItem[]
}

export function ManualPurchaseSelector({ onItemSelected, cart }: ManualPurchaseSelectorProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [allPurchases, setAllPurchases] = React.useState<Purchase[]>([])
  const [filteredPurchases, setFilteredPurchases] = React.useState<Purchase[]>([])
  const [loading, setLoading] = React.useState(true)

  // Load available purchases and group by product
  React.useEffect(() => {
    loadAvailablePurchases()
  }, [])

  // Filter purchases based on search query
  React.useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredPurchases(allPurchases)
    } else {
      const query = searchQuery.toLowerCase()
      const filtered = allPurchases.filter(purchase =>
        purchase.productName.toLowerCase().includes(query) ||
        purchase.productCode.toLowerCase().includes(query)
      )
      setFilteredPurchases(filtered)
    }
  }, [searchQuery, allPurchases])

  const loadAvailablePurchases = async () => {
    setLoading(true)
    try {
      const result = await getAvailablePurchasesForReturn()
      
      if (result.success && result.purchases) {
        // Group purchases by product
        const productMap = new Map<number, Purchase>()
        
        result.purchases.forEach(purchase => {
          const existing = productMap.get(purchase.productId)
          
          if (existing) {
            // Update existing product summary
            existing.totalQuantity += purchase.quantity
            existing.totalReturned += purchase.totalReturned
            existing.availableToReturn += purchase.availableToReturn
            existing.variantCount += 1
            // Update average price (weighted average)
            const totalValue = (existing.averagePrice * (existing.variantCount - 1)) + (purchase.totalPrice / purchase.quantity)
            existing.averagePrice = totalValue / existing.variantCount
            // Keep the same images
            if (!existing.productImages.length && purchase.productImages?.length) {
              existing.productImages = purchase.productImages
            }
          } else {
            // Create new product summary
            productMap.set(purchase.productId, {
              id: purchase.productId,
              productId: purchase.productId,
              productName: purchase.productName,
              productCode: purchase.productCode,
              productImages: purchase.productImages || [], // Add product images
              totalQuantity: purchase.quantity,
              totalReturned: purchase.totalReturned,
              availableToReturn: purchase.availableToReturn,
              averagePrice: purchase.totalPrice / purchase.quantity,
              variantCount: 1,
            })
          }
        })
        
        const groupedPurchases = Array.from(productMap.values())
          .sort((a, b) => a.productName.localeCompare(b.productName))
        
        setAllPurchases(groupedPurchases)
      } else {
        toast.error("Failed to load available purchases")
      }
    } catch (error) {
      console.error("Error loading purchases:", error)
      toast.error("Error loading available purchases")
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Manual Product Selection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin h-6 w-6 border border-gray-300 border-t-gray-900 rounded-full" />
            <span className="ml-2">Loading products...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Manual Product Selection
          <Badge variant="secondary" className="ml-auto">
            {allPurchases.length} products available
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by product name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Products Grid */}
        <div className="grid gap-3 max-h-[400px] overflow-y-auto">
          {filteredPurchases.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? "No products found matching your search" : "No products available for return"}
            </div>
          ) : (
            filteredPurchases.map((purchase) => (
              <Card key={purchase.productId} className="hover:bg-muted/50 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    {/* Product Image */}
                    <div className="flex-shrink-0">
                      {purchase.productImages.length > 0 ? (
                        <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-muted">
                          <Image
                            src={purchase.productImages[0]}
                            alt={purchase.productName}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center">
                          <Package className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium truncate">{purchase.productName}</h3>
                        <Badge variant="outline" className="text-xs">
                          {purchase.productCode}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-muted-foreground">
                        <div>
                          <span className="font-medium">Available:</span> {purchase.availableToReturn}
                        </div>
                        <div>
                          <span className="font-medium">Variants:</span> {purchase.variantCount}
                        </div>
                        <div>
                          <span className="font-medium">Avg Price:</span> ${purchase.averagePrice.toFixed(2)}
                        </div>
                        <div>
                          <span className="font-medium">Total Value:</span> ${(purchase.availableToReturn * purchase.averagePrice).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4">
                      <ProductVariantsDialog
                        productId={purchase.productId}
                        productName={purchase.productName}
                        productCode={purchase.productCode}
                        totalAvailable={purchase.availableToReturn}
                        onAddToCart={onItemSelected}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Summary */}
        <div className="pt-4 border-t text-sm text-muted-foreground">
          <div className="flex justify-between">
            <span>Total Products:</span>
            <span>{filteredPurchases.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Items Available:</span>
            <span>{filteredPurchases.reduce((sum, p) => sum + p.availableToReturn, 0)}</span>
          </div>
          <div className="flex justify-between">
            <span>Items in Cart:</span>
            <span>{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
