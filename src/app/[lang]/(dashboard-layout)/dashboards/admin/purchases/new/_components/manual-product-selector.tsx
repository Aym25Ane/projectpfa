"use client"

import * as React from "react"
import Image from "next/image"
import { toast } from "sonner"
import { Package, Plus, Search, ShoppingCart } from "lucide-react"

import type { ProductStatus, VariantType } from "@prisma/client"
import type {
  ManualSelectionItem,
  ProductSearchFilters,
  ProductWithVariants,
  ScannedItem,
} from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { useDebounce } from "@/hooks/use-debounce"
import { formatCurrency } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { addManualItems } from "../_lib/actions"
import {
  getCategories,
  getProductWithVariants,
  getProviders,
  searchProducts,
} from "../_lib/queries"

interface ManualProductSelectorProps {
  onItemsAdded: (items: ScannedItem[]) => void
  onError: (error: string) => void
  isProcessing: boolean
  dictionary: AdminDashboardDictionary["purchases"]["new"]["manual"]
}

interface VariantSelectionModalProps {
  product: ProductWithVariants | null
  isOpen: boolean
  onClose: () => void
  onAdd: (items: ManualSelectionItem[]) => void
  dictionary: AdminDashboardDictionary["purchases"]["new"]["manual"]["variantModal"]
}

function VariantSelectionModal({
  product,
  isOpen,
  onClose,
  onAdd,
  dictionary,
}: VariantSelectionModalProps) {
  const [selectedVariants, setSelectedVariants] = React.useState<
    Record<number, number>
  >({})
  const [allQuantity, setAllQuantity] = React.useState<number>(0)
  const [variantSearchTerm, setVariantSearchTerm] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)

  const filteredAssignments = React.useMemo(() => {
    if (!product) return []

    const term = variantSearchTerm.trim().toLowerCase()
    if (!term) return product.productVariantAssignments

    return product.productVariantAssignments.filter((assignment) => {
      const color = assignment.productVariant.color?.name?.toLowerCase() || ""
      const size = assignment.productVariant.size?.name?.toLowerCase() || ""

      return color.includes(term) || size.includes(term)
    })
  }, [product, variantSearchTerm])

  React.useEffect(() => {
    if (!isOpen) {
      setVariantSearchTerm("")
    }
  }, [isOpen])

  const handleQuantityChange = (
    variantAssignmentId: number,
    quantity: number
  ) => {
    setSelectedVariants((prev) => ({
      ...prev,
      [variantAssignmentId]: quantity,
    }))
  }

  const handleSetAllQuantity = (quantity: number) => {
    setAllQuantity(quantity)
    if (product) {
      const updated: Record<number, number> = {}
      product.productVariantAssignments.forEach((assignment) => {
        updated[assignment.id] = quantity
      })
      setSelectedVariants(updated)
    }
  }

  const handleAddSelected = async () => {
    if (!product) return

    const items: ManualSelectionItem[] = Object.entries(selectedVariants)
      .filter(([, quantity]) => quantity > 0)
      .map(([assignmentId, quantity]) => ({
        productId: product.id,
        variantAssignmentId: parseInt(assignmentId),
        quantity,
      }))

    if (items.length === 0) {
      toast.error(dictionary.toasts.selectVariant)
      return
    }

    setIsLoading(true)
    try {
      await onAdd(items)
      setSelectedVariants({})
      onClose()
    } catch (_err) {
      toast.error(dictionary.toasts.addFailed)
    } finally {
      setIsLoading(false)
    }
  }

  const totalItems = Object.values(selectedVariants).reduce(
    (sum, qty) => sum + qty,
    0
  )

  if (!product) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {dictionary.title.replace("{product}", product.name)}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-4">
            {/* Product Info */}
            <div className="flex gap-4 p-4 bg-muted rounded-lg">
              {product.images[0] && (
                <Image
                  src={product.images[0]}
                  alt={product.name}
                  width={80}
                  height={80}
                  className="rounded-md object-cover"
                />
              )}
              <div className="flex-1">
                <h3 className="font-semibold">{product.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {dictionary.productInfo.code}: {product.code}
                </p>
                <p className="text-sm">
                  {dictionary.productInfo.buyPrice}:{" "}
                  <span className="font-semibold">
                    {formatCurrency(product.buyPrice)}
                  </span>
                </p>
                <Badge variant="outline">{product.category.name}</Badge>
              </div>
            </div>

            {/* Set quantity for all variants */}
            <div className="flex items-center gap-2 mb-2">
              <Label htmlFor="all-qty" className="text-sm font-medium">
                {dictionary.setAll.label}
              </Label>
              <Input
                id="all-qty"
                type="number"
                min="0"
                max="1000"
                value={allQuantity}
                onChange={(e) =>
                  handleSetAllQuantity(parseInt(e.target.value) || 0)
                }
                className="w-24"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleSetAllQuantity(allQuantity)}
                disabled={product.productVariantAssignments.length === 0}
              >
                {dictionary.setAll.apply}
              </Button>
            </div>

            {/* Variants */}
            <div className="space-y-3">
              <h4 className="font-medium">{dictionary.variantsTitle}</h4>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={variantSearchTerm}
                  onChange={(e) => setVariantSearchTerm(e.target.value)}
                  placeholder={dictionary.searchPlaceholder}
                  className="pl-9"
                />
              </div>

              {filteredAssignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex-1">
                    <p className="font-medium">
                      {assignment.productVariant.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {dictionary.productInfo.sku}: {assignment.productVariant.sku}
                    </p>
                    {assignment.productVariant.color &&
                      assignment.productVariant.size && (
                        <div className="flex gap-2 mt-1">
                          <Badge variant="secondary">
                            {assignment.productVariant.color.name}
                          </Badge>
                          <Badge variant="secondary">
                            {assignment.productVariant.size.name}
                          </Badge>
                        </div>
                      )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`qty-${assignment.id}`} className="text-sm">
                      {dictionary.quantityLabel}
                    </Label>
                    <Input
                      id={`qty-${assignment.id}`}
                      type="number"
                      min="0"
                      max="1000"
                      value={selectedVariants[assignment.id] || 0}
                      onChange={(e) =>
                        handleQuantityChange(
                          assignment.id,
                          parseInt(e.target.value) || 0
                        )
                      }
                      className="w-20"
                    />
                  </div>
                </div>
              ))}

              {filteredAssignments.length === 0 && (
                <div className="text-sm text-muted-foreground text-center py-6 border rounded-lg">
                  {dictionary.noVariants}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {dictionary.totalSelected.label}{" "}
            <span className="font-semibold">
              {dictionary.totalSelected.value.replace(
                "{count}",
                totalItems.toString()
              )}
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              {dictionary.cancel}
            </Button>
            <Button
              onClick={handleAddSelected}
              disabled={totalItems === 0 || isLoading}
            >
              {isLoading ? (
                <span className="mr-2">{dictionary.adding}</span>
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              {dictionary.addSelected.replace("{count}", totalItems.toString())}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function ManualProductSelector({
  onItemsAdded,
  onError,
  isProcessing,
  dictionary,
}: ManualProductSelectorProps) {
  const [searchTerm, setSearchTerm] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all")
  const [selectedProvider, setSelectedProvider] = React.useState<string>("all")
  const [selectedStatus, setSelectedStatus] = React.useState<string>("all")
  const [selectedVariantType, setSelectedVariantType] =
    React.useState<string>("all")

  const [products, setProducts] = React.useState<ProductWithVariants[]>([])
  const [loading, setLoading] = React.useState(false)
  const [categories, setCategories] = React.useState<
    Array<{ id: number; name: string }>
  >([])
  const [providers, setProviders] = React.useState<
    Array<{ id: string; name: string }>
  >([])

  const [selectedProduct, setSelectedProduct] =
    React.useState<ProductWithVariants | null>(null)
  const [isVariantModalOpen, setIsVariantModalOpen] = React.useState(false)

  const debouncedSearchTerm = useDebounce(searchTerm, 300)

  // Load initial data
  React.useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [categoriesData, providersData] = await Promise.all([
          getCategories(),
          getProviders(),
        ])
        setCategories(categoriesData)
        setProviders(providersData)
      } catch (error) {
        console.error("Error loading initial data:", error)
      }
    }
    loadInitialData()
  }, [])

  // Search products
  React.useEffect(() => {
    const searchProductsData = async () => {
      setLoading(true)
      try {
        const filters: ProductSearchFilters = {
          search: debouncedSearchTerm || undefined,
          categoryId:
            selectedCategory && selectedCategory !== "all"
              ? parseInt(selectedCategory)
              : undefined,
          providerId:
            selectedProvider && selectedProvider !== "all"
              ? selectedProvider
              : undefined,
          status:
            selectedStatus && selectedStatus !== "all"
              ? (selectedStatus as ProductStatus)
              : undefined,
          variantType:
            selectedVariantType && selectedVariantType !== "all"
              ? (selectedVariantType as VariantType)
              : undefined,
          page: 1,
          pageSize: 20,
        }

        const result = await searchProducts(filters)
        setProducts(result.products)
      } catch (error) {
        console.error("Error searching products:", error)
        onError(dictionary.errors.searchFailed)
      } finally {
        setLoading(false)
      }
    }

    searchProductsData()
  }, [
    debouncedSearchTerm,
    selectedCategory,
    selectedProvider,
    selectedStatus,
    selectedVariantType,
    onError,
    dictionary.errors.searchFailed,
  ])

  const handleViewVariants = async (productId: number) => {
    try {
      const product = await getProductWithVariants(productId)
      if (product) {
        setSelectedProduct(product)
        setIsVariantModalOpen(true)
      } else {
        toast.error(dictionary.toasts.productNotFound)
      }
    } catch (_error) {
      toast.error(dictionary.toasts.loadVariantsFailed)
    }
  }

  const handleAddManualItems = async (items: ManualSelectionItem[]) => {
    try {
      const result = await addManualItems(items)
      if (result.success && result.items) {
        onItemsAdded(result.items)
        toast.success(
          dictionary.toasts.addedToCart.replace(
            "{count}",
            items.length.toString()
          )
        )
      } else {
        onError(result.error || dictionary.errors.addFailed)
        toast.error(result.error || dictionary.errors.addFailed)
      }
    } catch (_error) {
      onError(dictionary.errors.addFailed)
      toast.error(dictionary.errors.addFailed)
    }
  }

  const clearFilters = () => {
    setSearchTerm("")
    setSelectedCategory("all")
    setSelectedProvider("all")
    setSelectedStatus("all")
    setSelectedVariantType("all")
  }

  return (
    <>
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            {dictionary.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search Input */}
          <div className="space-y-2">
            <Label htmlFor="product-search">{dictionary.search.label}</Label>
            <Input
              id="product-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={dictionary.search.placeholder}
              disabled={isProcessing}
            />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{dictionary.filters.category}</Label>
              <Select
                value={selectedCategory}
                onValueChange={setSelectedCategory}
              >
                <SelectTrigger>
                  <SelectValue placeholder={dictionary.filters.allCategories} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {dictionary.filters.allCategories}
                  </SelectItem>
                  {categories.map((category) => (
                    <SelectItem
                      key={category.id}
                      value={category.id.toString()}
                    >
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{dictionary.filters.provider}</Label>
              <Select
                value={selectedProvider}
                onValueChange={setSelectedProvider}
              >
                <SelectTrigger>
                  <SelectValue placeholder={dictionary.filters.allProviders} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {dictionary.filters.allProviders}
                  </SelectItem>
                  {providers.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{dictionary.filters.status}</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder={dictionary.filters.allStatuses} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {dictionary.filters.allStatuses}
                  </SelectItem>
                  <SelectItem value="AVAILABLE">
                    {dictionary.statuses.AVAILABLE}
                  </SelectItem>
                  <SelectItem value="DRAFT">{dictionary.statuses.DRAFT}</SelectItem>
                  <SelectItem value="SOLD_OUT">
                    {dictionary.statuses.SOLD_OUT}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{dictionary.filters.variantType}</Label>
              <Select
                value={selectedVariantType}
                onValueChange={setSelectedVariantType}
              >
                <SelectTrigger>
                  <SelectValue placeholder={dictionary.filters.allTypes} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{dictionary.filters.allTypes}</SelectItem>
                  <SelectItem value="COLOR_SIZE">
                    {dictionary.variantTypes.COLOR_SIZE}
                  </SelectItem>
                  <SelectItem value="CUSTOM">
                    {dictionary.variantTypes.CUSTOM}
                  </SelectItem>
                  <SelectItem value="NONE">
                    {dictionary.variantTypes.NONE}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <Button variant="outline" onClick={clearFilters} size="sm">
              {dictionary.filters.clear}
            </Button>
            <span className="text-sm text-muted-foreground">
              {dictionary.productsFound.replace(
                "{count}",
                products.length.toString()
              )}
            </span>
          </div>

          <Separator />

          {/* Products List */}
          <ScrollArea className="h-[400px]">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex gap-3 p-3 border rounded-lg">
                    <Skeleton className="h-16 w-16 rounded" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="flex flex-col sm:flex-row gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors items-stretch"
                  >
                    {product.images[0] && (
                      <div className="flex-shrink-0 flex justify-center items-center mx-auto sm:mx-0">
                        <Image
                          src={product.images[0]}
                          alt={product.name}
                          width={64}
                          height={64}
                          className="rounded-md object-cover w-16 h-16"
                        />
                      </div>
                    )}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <h4 className="font-medium truncate">{product.name}</h4>
                        <p className="text-sm text-muted-foreground truncate">
                          {dictionary.productCard.code}: {product.code}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <Badge variant="outline">
                            {formatCurrency(product.buyPrice)}
                          </Badge>
                          <Badge variant="secondary">
                            {product.productVariantAssignments.length}{" "}
                            {dictionary.productCard.variants}
                          </Badge>
                          <Badge
                            variant={
                              product.status === "AVAILABLE"
                                ? "default"
                                : "secondary"
                            }
                          >
                            {dictionary.statuses[product.status] ??
                              product.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-row sm:flex-col gap-2 mt-2 sm:mt-0 sm:ml-2">
                      <Button
                        size="sm"
                        onClick={() => handleViewVariants(product.id)}
                        disabled={isProcessing}
                        className="w-full sm:w-auto"
                      >
                        <ShoppingCart className="h-4 w-4 mr-1" />
                        {dictionary.productCard.addToCart}
                      </Button>
                    </div>
                  </div>
                ))}

                {!loading && products.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-2" />
                    <p>{dictionary.empty.title}</p>
                    <p className="text-sm">
                      {dictionary.empty.description}
                    </p>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      <VariantSelectionModal
        product={selectedProduct}
        isOpen={isVariantModalOpen}
        onClose={() => setIsVariantModalOpen(false)}
        onAdd={handleAddManualItems}
        dictionary={dictionary.variantModal}
      />
    </>
  )
}
