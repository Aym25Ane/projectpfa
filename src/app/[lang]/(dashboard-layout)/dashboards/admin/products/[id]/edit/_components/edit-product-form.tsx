"use client"

import { useState, useTransition, useEffect } from "react"
import { useForm, FormProvider } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { VariantType } from "@prisma/client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"

import { X, Loader2, Shield } from "lucide-react"

import { createEditProductSchemaWithContext } from "../_lib/validations"
import { updateProductAction } from "../_lib/actions"
import type { EditProductInput } from "../types"
import type { ProductWithRelations, ProductFormOptions } from "../types"
import UploadComponent from "./upload"
import { MultiSelect } from "@/components/ui/multi-select"
import RichTextEditor from "@/components/rich-text-editor"
import { VariantManagementSection } from "./variant-management-section"

interface EditProductFormProps {
  product: ProductWithRelations
  options: ProductFormOptions
}

type FormData = {
  id: number
  name: string
  code: string
  providerId: string
  categoryId: number
  buyPrice: number
  sellingPrice: number
  affiliatePrice: number
  wareHousePrice: number
  images: { url: string; name: string; key: string }[]
  video?: { url: string; name: string; key: string }[]
  description?: string
  variantType: "NONE" | "COLOR_SIZE" | "CUSTOM"
  minimumSellerType: "NORMAL" | "PRO" | "VIP"
  isPublic: boolean
  allowedSellerIds: string[]
}

export function EditProductForm({ product, options }: EditProductFormProps) {
  const [isPending, startTransition] = useTransition()
  const [selectedSellers, setSelectedSellers] = useState<string[]>(product.allowedSellerIds)

  // Check for restrictions
  const hasOrders = product.productVariantAssignments.some(
    assignment => assignment._count.orderItems > 0
  )
  const hasPurchases = product.productVariantAssignments.some(
    assignment => assignment._count.purchases > 0
  )
  const hasStockMovements = product.productVariantAssignments.some(
    assignment => assignment._count.stockMovements > 0
  )

  const restrictions = {
    canChangeCode: !hasOrders,
    canChangePrices: true,
    hasBusinessRelations: hasOrders || hasPurchases || hasStockMovements
  }

  const methods = useForm<FormData>({
    resolver: zodResolver(createEditProductSchemaWithContext({
      originalProduct: product,
      hasOrders,
      hasPurchases,
      hasStockMovements,
      canChangeCode: !hasOrders,
      canChangeVariantType: !hasOrders,
    })),
    defaultValues: {
      id: product.id,
      name: product.name,
      code: product.code,
      providerId: product.providerId,
      categoryId: product.categoryId,
      buyPrice: product.buyPrice,
      sellingPrice: product.sellingPrice,
      affiliatePrice: product.affiliatePrice,
      wareHousePrice: product.wareHousePrice,
      images: product.images.map((url, index) => ({ url, name: `image-${index}`, key: `key-${index}` })) || [],
      video: product.video ? [{ url: product.video, name: "video", key: "video-key" }] : [],
      description: product.description || "",
      variantType: product.variantType as "NONE" | "COLOR_SIZE" | "CUSTOM",
      minimumSellerType: product.minimumSellerType as "NORMAL" | "PRO" | "VIP",
      isPublic: product.isPublic,
      allowedSellerIds: product.allowedSellerIds,
    }
  })

  // Sync selected sellers with form field
  useEffect(() => {
    methods.setValue("allowedSellerIds", selectedSellers, { shouldValidate: true })
  }, [selectedSellers, methods])

  // Watch isPublic field to manage seller selection visibility
  const isPublic = methods.watch("isPublic")

  const onSubmit = (data: FormData) => {
    startTransition(async () => {
      try {
        const formattedData: EditProductInput = {
          id: data.id,
          name: data.name,
          code: data.code,
          providerId: data.providerId,
          categoryId: data.categoryId,
          buyPrice: data.buyPrice,
          sellingPrice: data.sellingPrice,
          affiliatePrice: data.affiliatePrice,
          wareHousePrice: data.wareHousePrice,
          images: data.images,
          video: data.video,
          description: data.description,
          variantType: data.variantType as any,
          minimumSellerType: data.minimumSellerType as any,
          isPublic: data.isPublic,
          allowedSellerIds: data.allowedSellerIds,
        }

        const result = await updateProductAction(formattedData)
        
        if (result.success) {
          toast.success("Product updated successfully")
          // Refresh the page to show updated data
          window.location.reload()
        } else {
          toast.error("Failed to update product", {
            description: result.error
          })
        }
      } catch (error) {
        console.error("Error updating product:", error)
        toast.error("An unexpected error occurred")
      }
    })
  }

  const selectedSellerItems = options.sellers?.filter((seller) => selectedSellers.includes(seller.id)) || []

  const sellerSelectOptions = options.sellers?.map((seller) => ({
    value: seller.id,
    label: `${seller.firstName} ${seller.lastName}`,
    description: seller.email,
  })) || []

  return (
    <>
      {/* Restrictions Alert */}
      {restrictions.hasBusinessRelations && (
        <Alert className="mb-6">
          <Shield className="h-4 w-4" />
          <AlertDescription>
            <strong>Edit Restrictions:</strong>
            {!restrictions.canChangeCode && " Product code is locked due to existing orders."}
            {hasPurchases && " Price history is preserved for accounting."}
            {hasStockMovements && " Some changes restricted due to stock movements."}
          </AlertDescription>
        </Alert>
      )}

      <FormProvider {...methods}>
        <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Update the basic details of the product.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={methods.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Product Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter product name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="providerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Provider</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a provider" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {options.providers?.map((provider) => (
                            <SelectItem key={provider.id} value={provider.id}>
                              {provider.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        Product Code
                        {!restrictions.canChangeCode && (
                          <Badge variant="secondary" className="text-xs">
                            <Shield className="h-3 w-3 mr-1" />
                            Protected
                          </Badge>
                        )}
                      </FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Product code"
                          disabled={!restrictions.canChangeCode}
                        />
                      </FormControl>
                      {!restrictions.canChangeCode && (
                        <FormDescription className="text-amber-600">
                          Code cannot be changed due to existing orders
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={methods.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select value={field.value?.toString()} onValueChange={(value) => field.onChange(parseInt(value))}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {options.categories.map((category) => (
                              <SelectItem key={category.id} value={category.id.toString()}>
                                {category.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={methods.control}
                    name="variantType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Variant Type</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={VariantType.NONE}>No Variants</SelectItem>
                            <SelectItem value={VariantType.COLOR_SIZE}>Color & Size</SelectItem>
                            <SelectItem value={VariantType.CUSTOM}>Custom</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Pricing Information */}
            <Card>
              <CardHeader>
                <CardTitle>Pricing Information</CardTitle>
                <CardDescription>Set pricing for different user types.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={methods.control}
                    name="buyPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Buy Price</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01" 
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormDescription>Cost from provider</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={methods.control}
                    name="sellingPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Selling Price</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01" 
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormDescription>For normal sellers</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={methods.control}
                    name="affiliatePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Affiliate Price</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01" 
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormDescription>For affiliates</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={methods.control}
                    name="wareHousePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Warehouse Price</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01" 
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormDescription>For warehouse</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Media Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Product Media</CardTitle>
              <CardDescription>Upload product images and videos.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={methods.control}
                name="images"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Images (Required)</FormLabel>
                    <FormControl>
                      <UploadComponent
                        endpoint="imageUploader"
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormDescription>Upload at least one product image. Maximum 10MB per image.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={methods.control}
                name="video"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Video (Optional)</FormLabel>
                    <FormControl>
                      <UploadComponent
                        endpoint="videoUploader"
                        value={field.value || []}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormDescription>Upload a product demonstration video. Maximum 50MB.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Product Description */}
          <Card>
            <CardHeader>
              <CardTitle>Product Description</CardTitle>
              <CardDescription>Provide detailed information about the product.</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={methods.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <RichTextEditor
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Access Control */}
          <Card>
            <CardHeader>
              <CardTitle>Access Control</CardTitle>
              <CardDescription>Control who can access and sell this product.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={methods.control}
                name="minimumSellerType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Minimum Seller Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NORMAL">Normal Sellers</SelectItem>
                        <SelectItem value="PRO">Pro Sellers & Above</SelectItem>
                        <SelectItem value="VIP">VIP Sellers Only</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Separator />

              <FormField
                control={methods.control}
                name="isPublic"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>Public Product</FormLabel>
                      <FormDescription>
                        If checked, this product will be visible to all sellers based on their minimum seller type. If
                        unchecked, only specific selected sellers can see this product.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              {!isPublic && options.sellers && (
                <div className="space-y-2">
                  <FormLabel>Allowed Sellers</FormLabel>
                  <MultiSelect
                    options={sellerSelectOptions}
                    selected={selectedSellers}
                    onChange={setSelectedSellers}
                    placeholder="Select sellers who can access this product"
                    className="w-full"
                  />
                  {selectedSellerItems.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedSellerItems.map((seller) => (
                        <Badge key={seller.id} variant="secondary" className="flex items-center gap-1">
                          {seller.firstName} {seller.lastName}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-4 w-4 p-0 hover:bg-transparent"
                            onClick={() => {
                              setSelectedSellers((prev) => prev.filter((id) => id !== seller.id))
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Product Variants Management */}
          <VariantManagementSection 
            product={product}
            onVariantsChange={() => window.location.reload()}
          />

          {/* Submit Button */}
          <div className="flex justify-end pt-6">
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating Product...
                </>
              ) : (
                "Update Product"
              )}
            </Button>
          </div>
        </form>
      </FormProvider>
    </>
  )
}
