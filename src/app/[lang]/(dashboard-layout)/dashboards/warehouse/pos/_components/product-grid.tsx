"use client"

import * as React from "react"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Search, Package, Plus, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { getWarehouseProducts, getCategories } from "../_lib/queries"
import { useCart } from "../_hooks/use-cart"
import { toast } from "@/hooks/use-toast"
import type { POSProduct } from "../types"

export function ProductGrid() {
  const [products, setProducts] = React.useState<POSProduct[]>([])
  const [categories, setCategories] = React.useState<Array<{id: number, name: string}>>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<number | null>(null)

  const { addToCart } = useCart()

  // Load products and categories
  React.useEffect(() => {
    const loadData = async () => {
      try {
        const [productsResult, categoriesResult] = await Promise.all([
          getWarehouseProducts(),
          getCategories()
        ])
        
        if (productsResult.success && productsResult.data) {
          setProducts(productsResult.data)
        }
        
        if (categoriesResult.success && categoriesResult.data) {
          setCategories(categoriesResult.data)
        }
      } catch (error) {
        console.error("Failed to load data:", error)
        toast({
          title: "Error",
          description: "Failed to load products",
          variant: "destructive"
        })
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  // Filter products
  const filteredProducts = React.useMemo(() => {
    return products.filter(product => {
      const matchesSearch = !searchQuery || 
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.code?.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesCategory = !selectedCategory || product.categoryId === selectedCategory

      return matchesSearch && matchesCategory
    })
  }, [products, searchQuery, selectedCategory])

  const handleAddToCart = React.useCallback((product: POSProduct) => {
    // For now, add the first available variant
    const firstVariant = product.productVariantAssignments[0]
    if (!firstVariant) return

    const warehouseStock = firstVariant.warehouseStocks[0]
    if (!warehouseStock) return

    addToCart({
      productId: product.id,
      productVariantAssignmentId: firstVariant.id,
      productName: product.name,
      variantName: firstVariant.productVariant.name,
      sku: firstVariant.productVariant.sku,
      quantity: 1,
      price: product.wareHousePrice,
      availableQuantity: warehouseStock.quantity,
      warehouseStockId: warehouseStock.id
    })

    toast({
      title: "Product Added",
      description: `${product.name} added to cart`,
    })
  }, [addToCart])

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Search and Filter Header */}
      <div className="flex-none p-4 border-b bg-card/30">
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedCategory?.toString() || "all"} onValueChange={(value) => setSelectedCategory(value === "all" ? null : parseInt(value))}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map(category => (
                <SelectItem key={category.id} value={category.id.toString()}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Products Grid */}
      <div className="flex-1 overflow-auto p-4">
        {filteredProducts.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center">
            <div>
              <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-muted-foreground mb-2">No products found</h3>
              <p className="text-sm text-muted-foreground">Try adjusting your search or category filter</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map(product => (
              <ProductCard 
                key={product.id} 
                product={product} 
                onAddToCart={() => handleAddToCart(product)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Product Card Component
interface ProductCardProps {
  product: POSProduct
  onAddToCart: () => void
}

function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const firstVariant = product.productVariantAssignments[0]
  const warehouseStock = firstVariant?.warehouseStocks[0]
  const price = product.wareHousePrice
  const availableStock = warehouseStock?.quantity || 0
  
  const isOutOfStock = availableStock === 0

  return (
    <Card className={cn(
      "group cursor-pointer transition-all hover:shadow-md",
      isOutOfStock && "opacity-60"
    )}>
      <CardContent className="p-4">
        {/* Product Image */}
        <div className="aspect-square bg-gray-100 rounded-lg mb-3 overflow-hidden">
          {product.images && product.images.length > 0 ? (
            <Image
              src={product.images[0]}
              alt={product.name}
              width={200}
              height={200}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="h-12 w-12 text-gray-400" />
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-2">
          <h3 className="font-medium text-sm line-clamp-2 min-h-[2.5rem]">
            {product.name}
          </h3>
          
          {firstVariant && (
            <div className="text-xs text-muted-foreground">
              {firstVariant.productVariant.sku}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="text-lg font-semibold">
              ${price.toFixed(2)}
            </div>
            
            <Badge 
              variant={isOutOfStock ? "destructive" : "secondary"}
              className="text-xs"
            >
              {isOutOfStock ? "Out of Stock" : `${availableStock} left`}
            </Badge>
          </div>

          <Button 
            onClick={onAddToCart}
            disabled={isOutOfStock}
            className="w-full h-9"
            size="sm"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add to Cart
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
