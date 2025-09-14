"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, Package, Grid3X3, List } from "lucide-react"
import { cn } from "@/lib/utils"
import { VariantSelector } from "./variant-selector"
import { getWarehouseProducts, getCategories } from "../_lib/queries"
import type { POSProduct, CartItem} from "../types"

interface ProductGridProps {
  onProductSelected: (item: Omit<CartItem, "id" | "totalPrice">) => void
}

export function ProductGrid({ onProductSelected }: ProductGridProps) {
  const [products, setProducts] = React.useState<POSProduct[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<number | null>(null)
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid")
  const [selectedProduct, setSelectedProduct] = React.useState<POSProduct | null>(null)
  const [showVariantSelector, setShowVariantSelector] = React.useState(false)

  // Load initial data
  React.useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true)
        const [productsData, categoriesData] = await Promise.all([
          getWarehouseProducts({ search: searchQuery, categoryId: selectedCategory || undefined }),
          getCategories()
        ])
        
        if (productsData.success) {
          setProducts(productsData.data || [])
        }
        
        if (categoriesData.success) {
          setCategories(categoriesData.data || [])
        }
      } catch (error) {
        console.error("Failed to load products:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [searchQuery, selectedCategory])

  // Handle product selection
  const onProductClick = React.useCallback((product: POSProduct) => {
    const assignments = product.productVariantAssignments.filter(
      assignment => assignment.warehouseStocks.length > 0
    )

    if (assignments.length === 0) {
      return // No available stock
    }

    if (assignments.length === 1 && product.variantType === "NONE") {
      // Simple product with no variants - add directly to cart
      const assignment = assignments[0]
      const stock = assignment.warehouseStocks[0]
      const availableQuantity = stock.quantity - stock.reservedQuantity

      if (availableQuantity > 0) {
        onProductSelected({
          productId: product.id,
          productVariantAssignmentId: assignment.id,
          productName: product.name,
          variantName: assignment.productVariant.name,
          sku: assignment.productVariant.sku,
          quantity: 1,
          price: product.wareHousePrice,
          availableQuantity,
          warehouseStockId: stock.id
        })
      }
    } else {
      // Product with variants - show variant selector
      setSelectedProduct(product)
      setShowVariantSelector(true)
    }
  }, [onProductSelected])

  // Handle variant selection
  const onVariantSelected = React.useCallback((
    product: POSProduct,
    assignment: any,
  ) => {
    const stock = assignment.warehouseStocks[0]
    const availableQuantity = stock.quantity - stock.reservedQuantity

    if (availableQuantity > 0) {
      onProductSelected({
        productId: product.id,
        productVariantAssignmentId: assignment.id,
        productName: product.name,
        variantName: assignment.productVariant.name,
        sku: assignment.productVariant.sku,
        quantity: 1,
        price: product.wareHousePrice,
        availableQuantity,
        warehouseStockId: stock.id
      })
    }

    setShowVariantSelector(false)
    setSelectedProduct(null)
  }, [onProductSelected])

  // Filtered products
  const filteredProducts = React.useMemo(() => {
    return products.filter(product => {
      const matchesSearch = !searchQuery || 
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.code.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesCategory = !selectedCategory || product.categoryId === selectedCategory

      return matchesSearch && matchesCategory
    })
  }, [products, searchQuery, selectedCategory])

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Product Selection
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search products by name or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12 text-base"
            />
          </div>

          {/* Category Filter and View Mode */}
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedCategory === null ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(null)}
                className="h-10"
              >
                All Categories
              </Button>
              {categories.map(category => (
                <Button
                  key={category.id}
                  variant={selectedCategory === category.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(category.id)}
                  className="h-10"
                >
                  {category.name}
                </Button>
              ))}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === "grid" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="h-10 w-10 p-0"
              >
                <Grid3X3 className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-10 w-10 p-0"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Products Grid/List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="h-48 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
              <p className="text-gray-500">
                {searchQuery || selectedCategory
                  ? "Try adjusting your search or filter criteria"
                  : "No products available in this warehouse"
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className={cn(
            viewMode === "grid"
              ? "grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              : "space-y-3"
          )}>
            {filteredProducts.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                viewMode={viewMode}
                onClick={() => onProductClick(product)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Variant Selector Modal */}
      {showVariantSelector && selectedProduct && (
        <VariantSelector
          product={selectedProduct}
          onSelect={onVariantSelected}
          onCancel={() => {
            setShowVariantSelector(false)
            setSelectedProduct(null)
          }}
        />
      )}
    </div>
  )
}

// Product Card Component
interface ProductCardProps {
  product: POSProduct
  viewMode: "grid" | "list"
  onClick: () => void
}

function ProductCard({ product, viewMode, onClick }: ProductCardProps) {
  // Calculate total available stock
  const totalStock = product.productVariantAssignments.reduce((total, assignment) => {
    return total + assignment.warehouseStocks.reduce((stockTotal, stock) => {
      return stockTotal + (stock.quantity - stock.reservedQuantity)
    }, 0)
  }, 0)

  const isOutOfStock = totalStock <= 0
  const hasVariants = product.variantType !== "NONE" && product.productVariantAssignments.length > 1

  return (
    <Card 
      className={cn(
        "cursor-pointer transition-all duration-200 hover:shadow-lg",
        isOutOfStock && "opacity-50 cursor-not-allowed",
        viewMode === "list" && "flex-row"
      )}
      onClick={!isOutOfStock ? onClick : undefined}
    >
      <CardContent className={cn(
        "p-4",
        viewMode === "list" && "flex items-center gap-4"
      )}>
        {/* Product Image Placeholder */}
        <div className={cn(
          "aspect-square bg-gray-100 rounded-lg flex items-center justify-center mb-3",
          viewMode === "list" && "w-20 h-20 mb-0 flex-shrink-0"
        )}>
          <Package className="h-8 w-8 text-gray-400" />
        </div>

        <div className={cn("space-y-2", viewMode === "list" && "flex-1")}>
          <div className={cn(
            viewMode === "list" && "flex items-start justify-between gap-4"
          )}>
            <div>
              <h3 className="font-medium text-gray-900 line-clamp-1">
                {product.name}
              </h3>
              <p className="text-sm text-gray-500">
                Code: {product.code}
              </p>
            </div>

            <div className={cn(
              "flex items-center gap-2 flex-wrap",
              viewMode === "list" && "flex-col items-end"
            )}>
              <Badge variant={isOutOfStock ? "destructive" : "secondary"}>
                {isOutOfStock ? "Out of Stock" : `${totalStock} available`}
              </Badge>
              
              {hasVariants && (
                <Badge variant="outline">
                  {product.productVariantAssignments.length} variants
                </Badge>
              )}
            </div>
          </div>

          <div className={cn(
            "flex items-center justify-between",
            viewMode === "list" && "mt-1"
          )}>
            <div>
              <span className="text-lg font-semibold text-gray-900">
                ${product.wareHousePrice.toFixed(2)}
              </span>
              <span className="text-sm text-gray-500 ml-2">
                {product.category.name}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
