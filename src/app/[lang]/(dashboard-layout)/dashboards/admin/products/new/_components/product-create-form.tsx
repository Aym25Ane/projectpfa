"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType, VariantType } from "@prisma/client"
import { FormProvider, useFieldArray, useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, RefreshCw, X } from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { CreateProductInput } from "../_lib/validations"
import type { ProductFormOptions, ProductVariantWithRelations } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import RichTextEditor from "@/components/rich-text-editor"
import { createProductAction } from "../_lib/actions"
import { getProductVariantsByType } from "../_lib/queries"
import { createProductSchemaRefined } from "../_lib/validations"
import UploadComponent from "./upload"

interface ProductCreateFormProps {
  options: ProductFormOptions
  dictionary: AdminDashboardDictionary["products"]["create"]
  locale: LocaleType
}

export default function ProductCreateForm({
  options,
  dictionary,
  locale,
}: ProductCreateFormProps) {
  const [isPending, startTransition] = useTransition()
  const [selectedVariants, setSelectedVariants] = useState<number[]>([])
  const [selectedSellers, setSelectedSellers] = useState<string[]>([])
  const [filteredVariants, setFilteredVariants] = useState<
    ProductVariantWithRelations[]
  >(options.productVariants)
  const [loadingVariants, setLoadingVariants] = useState(false)
  const [newSpecialSellerId, setNewSpecialSellerId] = useState<
    string | undefined
  >(undefined)
  const [newSpecialPrice, setNewSpecialPrice] = useState<string>("")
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
      posPrice: 0,
      wareHousePrice: 0,
      images: [],
      video: [],
      description: "",
      ratingStars: 0,
      minimumSellerType: SellerType.NORMAL,
      variantType: VariantType.COLOR_SIZE, // Default to COLOR_SIZE
      isPublic: true,
      allowedSellerIds: [],
      productVariantIds: [],
      specialSellerPricing: [],
    },
  })

  const {
    fields: specialSellerPricingFields,
    append: appendSpecialSellerPricing,
    remove: removeSpecialSellerPricing,
  } = useFieldArray({
    control: methods.control,
    name: "specialSellerPricing",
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
    methods.setValue("productVariantIds", selectedVariants, {
      shouldValidate: true,
    })
  }, [selectedVariants, methods])

  // Sync selected sellers with form field
  useEffect(() => {
    methods.setValue("allowedSellerIds", selectedSellers, {
      shouldValidate: true,
    })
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
          toast.error(dictionary.toasts.variantsLoadError)
        }
      } catch (error) {
        console.error("Error fetching variants:", error)
        setFilteredVariants([])
        toast.error(dictionary.toasts.variantsLoadErrorGeneric)
      } finally {
        setLoadingVariants(false)
      }
    }

    fetchVariantsByType()
  }, [
    variantType,
    dictionary.toasts.variantsLoadError,
    dictionary.toasts.variantsLoadErrorGeneric,
  ])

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
      console.log(
        "Validation failed with errors:",
        validationResult.error.errors
      )
      toast.error(dictionary.toasts.validationFailed)
      return
    }

    console.log("Validation passed, proceeding with submission")

    startTransition(async () => {
      try {
        console.log("Submitting data:", data)
        const result = await createProductAction(data)
        console.log("Action result:", result)

        if (result.success) {
          toast.success(
            result.message || dictionary.toasts.productCreatedSuccess
          )
          // Navigate to products page after successful creation
          router.push("/dashboards/admin/products")
        } else {
          toast.error(result.error || dictionary.toasts.productCreatedError)
        }
      } catch (error) {
        console.error("Form submission error:", error)
        toast.error(dictionary.toasts.somethingWentWrong)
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
        toast.success(dictionary.toasts.variantsRefreshedSuccess)
      } else {
        console.error("Failed to refresh variants:", result.error)
        toast.error(dictionary.toasts.variantsRefreshError)
      }
    } catch (error) {
      console.error("Error refreshing variants:", error)
      toast.error(dictionary.toasts.variantsRefreshErrorGeneric)
    } finally {
      setLoadingVariants(false)
    }
  }

  const selectedVariantItems = filteredVariants.filter((variant) =>
    selectedVariants.includes(variant.id)
  )

  const selectedSellerItems = options.sellers.filter((seller) =>
    selectedSellers.includes(seller.id)
  )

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
                <CardTitle>{dictionary.basicInfo.title}</CardTitle>
                <CardDescription>
                  {dictionary.basicInfo.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={methods.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.basicInfo.nameLabel}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={dictionary.basicInfo.namePlaceholder}
                          {...field}
                        />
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
                      <FormLabel>
                        {dictionary.basicInfo.providerLabel}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                dictionary.basicInfo.providerPlaceholder
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {options.providers.map((provider) => (
                            <SelectItem key={provider.id} value={provider.id}>
                              {provider.firstName} {provider.lastName} (
                              {provider.email})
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
                      <FormLabel>
                        {dictionary.basicInfo.categoryLabel}
                      </FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(value) =>
                          field.onChange(Number.parseInt(value))
                        }
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                dictionary.basicInfo.categoryPlaceholder
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {options.categories.map((category) => (
                            <SelectItem
                              key={category.id}
                              value={category.id.toString()}
                            >
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {dictionary.basicInfo.categoryDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="ratingStars"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.basicInfo.ratingLabel}</FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(value) =>
                          field.onChange(Number.parseInt(value))
                        }
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                dictionary.basicInfo.ratingPlaceholder
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[0, 1, 2, 3, 4, 5].map((option) => {
                            const key =
                              option.toString() as keyof typeof dictionary.basicInfo.ratingOptions
                            return (
                              <SelectItem key={key} value={option.toString()}>
                                {dictionary.basicInfo.ratingOptions[key]}
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {dictionary.basicInfo.ratingDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {dictionary.basicInfo.descriptionLabel}
                      </FormLabel>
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

            {/* Pricing */}
            <Card>
              <CardHeader>
                <CardTitle>{dictionary.pricing.title}</CardTitle>
                <CardDescription>
                  {dictionary.pricing.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={methods.control}
                  name="buyPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.pricing.buyPriceLabel}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={dictionary.pricing.buyPricePlaceholder}
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.buyPriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="sellingPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {dictionary.pricing.sellingPriceLabel}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={
                            dictionary.pricing.sellingPricePlaceholder
                          }
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.sellingPriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="oldPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.pricing.oldPriceLabel}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={dictionary.pricing.oldPricePlaceholder}
                          value={field.value === undefined ? "" : field.value}
                          onChange={(event) => {
                            const value = event.target.value
                            field.onChange(
                              value === ""
                                ? undefined
                                : Number.parseFloat(value)
                            )
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.oldPriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="posPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.pricing.posPriceLabel}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={dictionary.pricing.posPricePlaceholder}
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.posPriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="wareHousePrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {dictionary.pricing.warehousePriceLabel}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={
                            dictionary.pricing.warehousePricePlaceholder
                          }
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseFloat(e.target.value) || 0
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.warehousePriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Old price and rating */}
                <FormField
                  control={methods.control}
                  name="oldPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{dictionary.pricing.oldPriceLabel}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder={dictionary.pricing.oldPricePlaceholder}
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              Number.parseFloat(e.target.value) || undefined
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.oldPriceDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={methods.control}
                  name="ratingStars"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {dictionary.pricing.ratingStarsLabel}
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={String(field.value)}
                          onValueChange={(v) => field.onChange(Number(v))}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {[0, 1, 2, 3, 4, 5].map((n) => (
                              <SelectItem key={n} value={String(n)}>
                                {n}{" "}
                                {dictionary.pricing.ratingStarsSuffix ??
                                  "stars"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormDescription>
                        {dictionary.pricing.ratingStarsDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Special seller pricing */}
                <div className="space-y-2 pt-2">
                  <h4 className="text-sm font-medium">
                    {dictionary.pricing.specialSellerPricing?.title ||
                      "Special Seller Pricing"}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {dictionary.pricing.specialSellerPricing?.description ||
                      "Specify custom price for selected sellers."}
                  </p>

                  <div className="flex gap-2 items-center mt-2">
                    <Select
                      value={newSpecialSellerId}
                      onValueChange={(v) => setNewSpecialSellerId(v)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              dictionary.pricing.specialSellerPricing
                                ?.sellerSelectPlaceholder
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {options.sellers
                          .filter(
                            (s) =>
                              !specialSellerPricingFields.some(
                                (f) => f.sellerId === s.id
                              )
                          )
                          .map((seller) => (
                            <SelectItem key={seller.id} value={seller.id}>
                              {seller.firstName} {seller.lastName} (
                              {seller.email})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>

                    <Input
                      placeholder={
                        dictionary.pricing.specialSellerPricing
                          ?.pricePlaceholder
                      }
                      value={newSpecialPrice}
                      onChange={(e) => setNewSpecialPrice(e.target.value)}
                      className="w-40"
                      type="number"
                      step="0.01"
                    />

                    <Button
                      type="button"
                      onClick={() => {
                        if (!newSpecialSellerId || !newSpecialPrice) {
                          toast.error(dictionary.toasts.validationFailed)
                          return
                        }

                        appendSpecialSellerPricing({
                          sellerId: newSpecialSellerId,
                          price: Number(newSpecialPrice),
                        })
                        setNewSpecialSellerId(undefined)
                        setNewSpecialPrice("")
                      }}
                    >
                      {dictionary.pricing.specialSellerPricing?.addButton ||
                        "Add"}
                    </Button>
                  </div>

                  {specialSellerPricingFields.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <h5 className="text-sm font-medium">
                        {dictionary.pricing.specialSellerPricing?.listTitle ||
                          "Current special prices"}
                      </h5>
                      <div className="flex flex-col gap-2">
                        {specialSellerPricingFields.map((field, idx) => {
                          const seller = options.sellers.find(
                            (s) => s.id === field.sellerId
                          )
                          return (
                            <div
                              key={field.id}
                              className="flex items-center justify-between p-2 bg-muted rounded"
                            >
                              <div className="text-sm">
                                <div className="font-medium">
                                  {seller
                                    ? `${seller.firstName} ${seller.lastName}`
                                    : field.sellerId}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {dictionary.pricing.specialSellerPricing
                                    ?.priceLabel || "Price"}
                                  : {field.price}
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeSpecialSellerPricing(idx)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Media */}
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.media.title}</CardTitle>
              <CardDescription>{dictionary.media.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold mb-4">
                    {dictionary.media.imagesHeading}
                  </h3>
                  <UploadComponent
                    endpoint="imageUploader"
                    value={methods.watch("images")}
                    onChange={(files) =>
                      methods.setValue("images", files, {
                        shouldValidate: true,
                      })
                    }
                    dictionary={dictionary.media}
                    locale={locale}
                  />
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-4">
                    {dictionary.media.videoHeading}
                  </h3>
                  <UploadComponent
                    endpoint="videoUploader"
                    value={methods.watch("video")}
                    onChange={(files) =>
                      methods.setValue("video", files, { shouldValidate: true })
                    }
                    dictionary={dictionary.media}
                    locale={locale}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.settings.title}</CardTitle>
              <CardDescription>
                {dictionary.settings.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={methods.control}
                  name="minimumSellerType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {dictionary.settings.minimumSellerTypeLabel}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={SellerType.NORMAL}>
                            {dictionary.settings.sellerTypes.normal}
                          </SelectItem>
                          <SelectItem value={SellerType.PRO}>
                            {dictionary.settings.sellerTypes.pro}
                          </SelectItem>
                          <SelectItem value={SellerType.VIP}>
                            {dictionary.settings.sellerTypes.vip}
                          </SelectItem>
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
                      <FormLabel>
                        {dictionary.settings.variantTypeLabel}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={VariantType.NONE}>
                            {dictionary.settings.variantTypes.none}
                          </SelectItem>
                          <SelectItem value={VariantType.COLOR_SIZE}>
                            {dictionary.settings.variantTypes.colorSize}
                          </SelectItem>
                          <SelectItem value={VariantType.CUSTOM}>
                            {dictionary.settings.variantTypes.custom}
                          </SelectItem>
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
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          {dictionary.settings.publicProductLabel}
                        </FormLabel>
                        <FormDescription>
                          {dictionary.settings.publicProductDescription}
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                {!isPublic && (
                  <div className="space-y-2">
                    <FormLabel>
                      {dictionary.settings.allowedSellersLabel}
                    </FormLabel>
                    <MultiSelect
                      options={sellerSelectOptions}
                      selected={selectedSellers}
                      onChange={setSelectedSellers}
                      placeholder={
                        dictionary.settings.allowedSellersPlaceholder
                      }
                      className="w-full"
                    />
                    {selectedSellerItems.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {selectedSellerItems.map((seller) => (
                          <Badge
                            key={seller.id}
                            variant="secondary"
                            className="flex items-center gap-1"
                          >
                            {seller.firstName} {seller.lastName}
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-4 w-4 p-0 hover:bg-transparent"
                              onClick={() => {
                                setSelectedSellers((prev) =>
                                  prev.filter((id) => id !== seller.id)
                                )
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
              <CardTitle>{dictionary.variants.title}</CardTitle>
              <CardDescription>
                {dictionary.variants.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Variant Selection Header with Refresh Button */}
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h4 className="text-sm font-medium">
                    {dictionary.variants.availableVariantsHeading}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {dictionary.variants.availableVariantsDescription}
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
                  {dictionary.variants.refreshButton}
                </Button>
              </div>

              {loadingVariants ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span>{dictionary.variants.loadingVariants}</span>
                </div>
              ) : (
                <>
                  <MultiSelect
                    options={variantSelectOptions}
                    selected={selectedVariants.map(String)}
                    onChange={(values) =>
                      setSelectedVariants(values.map(Number))
                    }
                    placeholder={
                      filteredVariants.length === 0
                        ? dictionary.variants.noVariantsPlaceholder
                        : dictionary.variants.selectPlaceholder
                    }
                    className="w-full"
                  />

                  {filteredVariants.length === 0 && (
                    <div className="text-sm text-muted-foreground p-4 bg-muted rounded-md border border-dashed">
                      <div className="text-center">
                        <p className="font-medium">
                          {dictionary.variants.noVariantsFound}
                        </p>
                        <p className="mt-1">
                          {dictionary.variants.noVariantsHelp}
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedVariantItems.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <FormLabel>
                          {dictionary.variants.selectedVariantsLabel.replace(
                            "{count}",
                            selectedVariantItems.length.toString()
                          )}
                        </FormLabel>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedVariants([])}
                          className="text-xs"
                        >
                          {dictionary.variants.clearAllButton}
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
                          } else if (
                            variant.customType &&
                            variant.customValue
                          ) {
                            description = `${variant.customType.name}: ${variant.customValue}`
                          } else {
                            description = dictionary.variants.noVariantLabel
                          }

                          return (
                            <Badge
                              key={variant.id}
                              variant="outline"
                              className="flex items-center justify-between p-2"
                            >
                              <div className="flex items-center gap-2">
                                {variant.color?.hexCode && (
                                  <div
                                    className="w-4 h-4 rounded-full border border-border"
                                    style={{
                                      backgroundColor: variant.color.hexCode,
                                    }}
                                  />
                                )}
                                <div className="flex flex-col text-left">
                                  <span className="font-medium">
                                    {variant.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {variant.sku}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {description}
                                  </span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-4 w-4 p-0 hover:bg-transparent"
                                onClick={() => {
                                  setSelectedVariants((prev) =>
                                    prev.filter((id) => id !== variant.id)
                                  )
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
              {dictionary.actions.cancelButton}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {dictionary.actions.createButton}
            </Button>
          </div>
        </form>
      </FormProvider>
    </>
  )
}
