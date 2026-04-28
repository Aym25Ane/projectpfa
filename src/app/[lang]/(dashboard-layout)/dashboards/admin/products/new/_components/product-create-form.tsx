"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType, VariantType } from "@prisma/client"
import {
  FormProvider,
  useFieldArray,
  useForm,
} from "react-hook-form"
import type { FieldErrors } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, RefreshCw, X } from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { CreateProductInput } from "../_lib/validations"
import type { ProductFormOptions, ProductVariantWithRelations } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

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

interface ErrorSummaryItem {
  field: string
  message: string
}

const FIELD_ANCHOR_MAP: Record<string, string> = {
  name: "basic-info",
  code: "basic-info",
  providerId: "basic-info",
  categoryId: "basic-info",
  ratingStars: "basic-info",
  description: "basic-info",
  buyPrice: "pricing",
  sellingPrice: "pricing",
  oldPrice: "pricing",
  posPrice: "pricing",
  wareHousePrice: "pricing",
  specialSellerPricing: "pricing",
  images: "media",
  video: "media",
  minimumSellerType: "settings",
  variantType: "settings",
  isPublic: "settings",
  allowedSellerIds: "visibility",
  productVariantIds: "variants",
}

function collectErrorSummary(
  errors: FieldErrors<CreateProductInput>
): ErrorSummaryItem[] {
  const items: ErrorSummaryItem[] = []
  const seen = new Set<string>()

  const walk = (node: unknown, path: string[] = []) => {
    if (!node || typeof node !== "object") {
      return
    }

    const withMessage = node as { message?: unknown }
    if (typeof withMessage.message === "string" && path.length > 0) {
      const field = path[0]
      if (!seen.has(field)) {
        seen.add(field)
        items.push({
          field,
          message: withMessage.message,
        })
      }
      return
    }

    if (Array.isArray(node)) {
      node.forEach((child, index) => {
        walk(child, [...path, index.toString()])
      })
      return
    }

    Object.entries(node).forEach(([key, value]) => {
      if (key === "ref" || key === "type" || key === "types") {
        return
      }

      walk(value, [...path, key])
    })
  }

  walk(errors)
  return items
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

  const scrollToFirstError = (fieldName?: string | null) => {
    if (!fieldName) {
      return
    }

    const anchor = FIELD_ANCHOR_MAP[fieldName] ?? fieldName

    const selector = [
      `[data-error-anchor=\"${anchor}\"]`,
      `[name=\"${fieldName}\"]`,
      `[data-field=\"${fieldName}\"]`,
    ].join(",")

    const element = document.querySelector(selector)
    if (!element) {
      return
    }

    element.scrollIntoView({ behavior: "smooth", block: "center" })
    if (element instanceof HTMLElement) {
      element.focus({ preventScroll: true })
    }
  }

  const errorSummary = useMemo(
    () => collectErrorSummary(methods.formState.errors),
    [methods.formState.errors]
  )

  const onSubmit = async (data: CreateProductInput) => {
    startTransition(async () => {
      try {
        const result = await createProductAction(data)

        if (result.success) {
          toast.success(
            result.message || dictionary.toasts.productCreatedSuccess
          )
          // Navigate to products page after successful creation
          router.push(
            ensureLocalizedPathname("/dashboards/admin/products", locale)
          )
        } else {
          if (result.error?.toLowerCase().includes("product code")) {
            methods.setError("code", {
              type: "server",
              message: result.error,
            })
            scrollToFirstError("code")
          }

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
            methods.handleSubmit(onSubmit, (errors) => {
              const summary = collectErrorSummary(errors)
              const firstError = summary[0]

              if (firstError) {
                toast.error(firstError.message)
                scrollToFirstError(firstError.field)
              } else {
                toast.error(dictionary.toasts.validationFailed)
              }
            })(e)
          }}
          className="space-y-6"
        >
          {errorSummary.length > 0 && (
            <Card className="border-red-500/40" data-error-anchor="form-error-summary">
              <CardHeader>
                <CardTitle className="text-red-600">
                  {dictionary.toasts.validationFailed}
                </CardTitle>
                <CardDescription>
                  Please fix the following fields before creating the product.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1 text-sm text-red-700">
                  {errorSummary.map((item) => (
                    <li key={`${item.field}-${item.message}`}>{item.message}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <Card data-error-anchor="basic-info">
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
                        name={field.name}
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
                        name={field.name}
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
                        name={field.name}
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

                <Input
                  type="hidden"
                  name="description"
                  value={methods.watch("description") || ""}
                  readOnly
                />
              </CardContent>
            </Card>

            {/* Pricing */}
            <Card data-error-anchor="pricing">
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
                          name={field.name}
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

                  <div className="flex flex-wrap gap-2 items-center mt-2">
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
                              className="flex flex-col gap-2 rounded bg-muted p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 text-sm space-y-1">
                                <div className="font-medium break-words">
                                  {seller
                                    ? `${seller.firstName} ${seller.lastName}`
                                    : field.sellerId}
                                </div>
                                {seller?.email ? (
                                  <div className="text-xs text-muted-foreground break-words">
                                    {seller.email}
                                  </div>
                                ) : null}
                              </div>
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <span className="text-sm font-medium text-muted-foreground sm:text-base">
                                  {dictionary.pricing.specialSellerPricing
                                    ?.priceLabel || "Price"}
                                  : {field.price}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="self-start sm:self-auto"
                                  onClick={() =>
                                    removeSpecialSellerPricing(idx)
                                  }
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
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
          <Card data-error-anchor="media">
            <CardHeader>
              <CardTitle>{dictionary.media.title}</CardTitle>
              <CardDescription>{dictionary.media.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Input
                    type="hidden"
                    name="images"
                    value={methods.watch("images").length.toString()}
                    readOnly
                  />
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
                  {methods.formState.errors.images?.message ? (
                    <p className="mt-2 text-sm font-medium text-destructive">
                      {methods.formState.errors.images.message}
                    </p>
                  ) : null}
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
          <Card data-error-anchor="settings">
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
                        name={field.name}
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
                        name={field.name}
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
                  <div className="space-y-2" data-error-anchor="visibility">
                    <Input
                      type="hidden"
                      name="allowedSellerIds"
                      value={selectedSellers.join(",")}
                      readOnly
                    />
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
                    {methods.formState.errors.allowedSellerIds?.message ? (
                      <p className="text-sm font-medium text-destructive">
                        {methods.formState.errors.allowedSellerIds.message}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Product Variants */}
          <Card data-error-anchor="variants">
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
                  <Input
                    type="hidden"
                    name="productVariantIds"
                    value={selectedVariants.join(",")}
                    readOnly
                  />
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

                  {methods.formState.errors.productVariantIds?.message ? (
                    <p className="text-sm font-medium text-destructive">
                      {methods.formState.errors.productVariantIds.message}
                    </p>
                  ) : null}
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
