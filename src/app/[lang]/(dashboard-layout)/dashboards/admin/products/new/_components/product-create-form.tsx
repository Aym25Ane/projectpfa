"use client"

import { useState, useTransition, useEffect } from "react"
import { useForm, FormProvider } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { SellerType, VariantType } from "@prisma/client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

import { X, Loader2, RefreshCw } from "lucide-react"

import { createProductSchemaRefined } from "../_lib/validations"
import { createProductAction } from "../_lib/actions"
import { getProductVariantsByType } from "../_lib/queries"
import type { CreateProductInput } from "../_lib/validations"
import type { ProductFormOptions, ProductVariantWithRelations } from "../types"
import UploadComponent from "./upload"
import { MultiSelect } from "@/components/ui/multi-select"
import RichTextEditor from "@/components/rich-text-editor"

interface ProductCreateFormProps {
  options: ProductFormOptions
}

export default function ProductCreateForm({ options }: ProductCreateFormProps) {
  const [isPending, startTransition] = useTransition()
  const [selectedVariants, setSelectedVariants] = useState<number[]>([])
  const [selectedSellers, setSelectedSellers] = useState<string[]>([])
  const [filteredVariants, setFilteredVariants] = useState<ProductVariantWithRelations[]>(options.productVariants)
  const [loadingVariants, setLoadingVariants] = useState(false)
  const router = useRouter()

  const methods = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchemaRefined),
    defaultValues: {
      name: "",
      code: "", // Will be auto-generated
      providerId: "",
      categoryId: 0,
      buyPrice: 0,
      sellingPrice: 0,
      affiliatePrice: 0,
      wareHousePrice: 0,
      images: [],
      video: [],
      description: "",
      minimumSellerType: SellerType.NORMAL,
      variantType: VariantType.COLOR_SIZE, // Default to COLOR_SIZE
      isPublic: true,
      allowedSellerIds: [],
      productVariantIds: [],
    },
  })

  // Auto-generate product code when name changes
  useEffect(() => {
    const subscription = methods.watch((value, { name }) => {
      if (name === "name" && value.name) {
        // Generate code from name: uppercase, remove special chars, add timestamp
        const generatedCode = `${value.name
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 10)}-${Date.now().toString().slice(-6)}`
        methods.setValue("code", generatedCode)
      }
    })
    return () => subscription.unsubscribe()
  }, [methods])

  // Sync selected variants with form field
  useEffect(() => {
    methods.setValue("productVariantIds", selectedVariants, { shouldValidate: true })
  }, [selectedVariants, methods])

  // Sync selected sellers with form field
  useEffect(() => {
    methods.setValue("allowedSellerIds", selectedSellers, { shouldValidate: true })
  }, [selectedSellers, methods])

  // Watch variant type changes and fetch corresponding variants
  const variantType = methods.watch("variantType")
  useEffect(() => {
    async function fetchVariantsByType() {
      if (!variantType) return
      
      setLoadingVariants(true)
      setSelectedVariants([]) // Clear selected variants when type changes
      
      try {
        const result = await getProductVariantsByType(variantType)
        
        if (result.success && result.productVariants) {
          setFilteredVariants(result.productVariants)
        } else {
          console.error("Failed to fetch variants:", result.error)
          setFilteredVariants([])
          toast.error("Failed to load product variants")
        }
      } catch (error) {
        console.error("Error fetching variants:", error)
        setFilteredVariants([])
        toast.error("Error loading product variants")
      } finally {
        setLoadingVariants(false)
      }
    }
    
    fetchVariantsByType()
  }, [variantType])

  // Initialize filtered variants on mount with default COLOR_SIZE
  useEffect(() => {
    async function initializeVariants() {
      setLoadingVariants(true)
      try {
        const result = await getProductVariantsByType(VariantType.COLOR_SIZE)
        
        if (result.success && result.productVariants) {
          setFilteredVariants(result.productVariants)
        } else {
          console.error("Failed to initialize variants:", result.error)
        }
      } catch (error) {
        console.error("Error initializing variants:", error)
      } finally {
        setLoadingVariants(false)
      }
    }
    
    initializeVariants()
  }, [])

  const isPublic = methods.watch("isPublic")

  const onSubmit = async (data: CreateProductInput) => {
    console.log("=== FORM SUBMISSION DEBUG ===")
    console.log("Form submission started with data:", data)
    console.log("Selected variants:", selectedVariants)
    console.log("Selected sellers:", selectedSellers)
    console.log("Form validation state:", methods.formState.isValid)
    console.log("Form errors:", methods.formState.errors)

    // Check if form validation is passing
    const validationResult = createProductSchemaRefined.safeParse(data)

    if (!validationResult.success) {
      console.log("=== VALIDATION ERRORS ===")
      console.log("Validation failed with errors:", validationResult.error.errors)
      toast.error("Form validation failed. Please check all required fields.")
      return
    }

    console.log("Validation passed, proceeding with submission")

    startTransition(async () => {
      try {
        console.log("Submitting data:", data)
        const result = await createProductAction(data)
        console.log("Action result:", result)

        if (result.success) {
          toast.success(result.message || "Product created successfully")
          // Navigate to products page after successful creation
          router.push("/dashboards/admin/products")
        } else {
          toast.error(result.error || "Failed to create product")
        }
      } catch (error) {
        console.error("Form submission error:", error)
        toast.error("Something went wrong. Please try again.")
      }
    })
  }

  // Handle new variant creation
  // Function to refresh variants
  const refreshVariants = async () => {
    const variantType = methods.watch("variantType")
    if (!variantType) return
    
    setLoadingVariants(true)
    try {
      const result = await getProductVariantsByType(variantType)
      
      if (result.success && result.productVariants) {
        setFilteredVariants(result.productVariants)
        toast.success("Variants refreshed successfully!")
      } else {
        console.error("Failed to refresh variants:", result.error)
        toast.error("Failed to refresh variants")
      }
    } catch (error) {
      console.error("Error refreshing variants:", error)
      toast.error("Error refreshing variants")
    } finally {
      setLoadingVariants(false)
    }
  }

  const selectedVariantItems = filteredVariants.filter((variant) => selectedVariants.includes(variant.id))

  const selectedSellerItems = options.sellers.filter((seller) => selectedSellers.includes(seller.id))

  const variantSelectOptions = filteredVariants.map((variant) => {
    let description = ""
    if (variant.color || variant.size) {
      const parts = []
      if (variant.color) parts.push(variant.color.name)
      if (variant.size) parts.push(variant.size.name)
      description = parts.join(" - ")
    } else if (variant.customType && variant.customValue) {
      description = `${variant.customType.name}: ${variant.customValue}`
    } else {
      description = "No variant"
    }

    return {
      value: variant.id.toString(),
      label: variant.name,
      description: `${variant.sku} - ${description}`,
      color: variant.color?.hexCode || undefined, // Add hex color for display
    }
  })

  const sellerSelectOptions = options.sellers.map((seller) => ({
    value: seller.id,
    label: `${seller.firstName} ${seller.lastName}`,
    description: seller.email,
  }))

  return (
    <>
      <FormProvider {...methods}>
        <form
          onSubmit={(e) => {
            console.log("=== FORM SUBMISSION DEBUG ===")
            console.log("Submit event fired")
            console.log("Form validation state:", methods.formState.isValid)
            console.log("Form errors:", methods.formState.errors)
            console.log("Selected variants:", selectedVariants)
            console.log("Selected sellers:", selectedSellers)
            console.log("Form values:", methods.getValues())
            
            // Call handleSubmit properly
            methods.handleSubmit(onSubmit, (errors) => {
              console.log("=== VALIDATION ERRORS ===")
              console.log("Validation failed with errors:", errors)
            })(e)
          }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Enter the basic details of the product.</CardDescription>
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
                          {options.providers.map((provider) => (
                            <SelectItem key={provider.id} value={provider.id}>
                              {provider.firstName} {provider.lastName} ({provider.email})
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
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(value) => field.onChange(Number.parseInt(value))}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a category" />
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
                      <FormDescription>The category to which this product belongs.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <RichTextEditor value={field.value} onChange={field.onChange} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Pricing */}
            <Card>
              <CardHeader>
                <CardTitle>Pricing</CardTitle>
                <CardDescription>Set the pricing structure for different user types.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
                          onChange={(e) => field.onChange(Number.parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormDescription>The cost price at which you purchase this product.</FormDescription>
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
                          onChange={(e) => field.onChange(Number.parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormDescription>Price for normal sellers.</FormDescription>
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
                          onChange={(e) => field.onChange(Number.parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormDescription>Price for affiliates with multiple sellers.</FormDescription>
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
                          onChange={(e) => field.onChange(Number.parseFloat(e.target.value) || 0)}
                        />
                      </FormControl>
                      <FormDescription>Price for warehouse/shop owners.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          {/* Media */}
          <Card>
            <CardHeader>
              <CardTitle>Media</CardTitle>
              <CardDescription>Upload product images and videos.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold mb-4">Product Images</h3>
                  <UploadComponent
                    endpoint="imageUploader"
                    value={methods.watch("images")}
                    onChange={(files) => methods.setValue("images", files, { shouldValidate: true })}
                  />
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-4">Product Video (Optional)</h3>
                  <UploadComponent
                    endpoint="videoUploader"
                    value={methods.watch("video")}
                    onChange={(files) => methods.setValue("video", files, { shouldValidate: true })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Product Settings</CardTitle>
              <CardDescription>Configure product status, variant type, and seller access.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                          <SelectItem value={SellerType.NORMAL}>Normal</SelectItem>
                          <SelectItem value={SellerType.PRO}>Pro</SelectItem>
                          <SelectItem value={SellerType.VIP}>VIP</SelectItem>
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

              <Separator />

              {/* Visibility Settings */}
              <div className="space-y-4">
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

                {!isPublic && (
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
              </div>
            </CardContent>
          </Card>

          {/* Product Variants */}
          <Card>
            <CardHeader>
              <CardTitle>Product Variants</CardTitle>
              <CardDescription>
                Select existing variants or create new ones for this product. 
                Variants are filtered based on the selected variant type.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Variant Selection Header with Refresh Button */}
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h4 className="text-sm font-medium">Available Variants</h4>
                  <p className="text-sm text-muted-foreground">
                    Select existing variants for this product. If you need to create new variants, use the variant creation section below.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={refreshVariants}
                  disabled={loadingVariants}
                  className="shrink-0"
                >
                  {loadingVariants ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Refresh
                </Button>
              </div>

              {loadingVariants ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span>Loading variants...</span>
                </div>
              ) : (
                <>
                  <MultiSelect
                    options={variantSelectOptions}
                    selected={selectedVariants.map(String)}
                    onChange={(values) => setSelectedVariants(values.map(Number))}
                    placeholder={
                      filteredVariants.length === 0 
                        ? "No variants available for selected type" 
                        : "Select product variants"
                    }
                    className="w-full"
                  />

                  {filteredVariants.length === 0 && (
                    <div className="text-sm text-muted-foreground p-4 bg-muted rounded-md border border-dashed">
                      <div className="text-center">
                        <p className="font-medium">No variants found for the selected variant type.</p>
                        <p className="mt-1">Create new variants using the section below, then click the refresh button to see them here.</p>
                      </div>
                    </div>
                  )}

                  {selectedVariantItems.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <FormLabel>Selected Variants ({selectedVariantItems.length})</FormLabel>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedVariants([])}
                          className="text-xs"
                        >
                          Clear All
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
                        {selectedVariantItems.map((variant) => {
                          let description = ""
                          if (variant.color || variant.size) {
                            const parts = []
                            if (variant.color) parts.push(variant.color.name)
                            if (variant.size) parts.push(variant.size.name)
                            description = parts.join(" - ")
                          } else if (variant.customType && variant.customValue) {
                            description = `${variant.customType.name}: ${variant.customValue}`
                          } else {
                            description = "No variant"
                          }

                          return (
                            <Badge key={variant.id} variant="outline" className="flex items-center justify-between p-2">
                              <div className="flex items-center gap-2">
                                {variant.color?.hexCode && (
                                  <div
                                    className="w-4 h-4 rounded-full border border-border"
                                    style={{ backgroundColor: variant.color.hexCode }}
                                  />
                                )}
                                <div className="flex flex-col text-left">
                                  <span className="font-medium">{variant.name}</span>
                                  <span className="text-xs text-muted-foreground">{variant.sku}</span>
                                  <span className="text-xs text-muted-foreground">{description}</span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-4 w-4 p-0 hover:bg-transparent"
                                onClick={() => {
                                  setSelectedVariants((prev) => prev.filter((id) => id !== variant.id))
                                }}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </Badge>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline">
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Product
            </Button>
          </div>
        </form>
      </FormProvider>
    </>
  )
}
