"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { VariantType } from "@prisma/client"
import { FormProvider, useFieldArray, useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, Shield, X } from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type {
  EditProductInput,
  ProductFormOptions,
  ProductWithRelations,
  SpecialSellerPricingInput,
} from "../types"

import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { updateProductAction } from "../_lib/actions"
import { createEditProductSchemaWithContext } from "../_lib/validations"
import UploadComponent from "./upload"
import { VariantManagementSection } from "./variant-management-section"

interface EditProductFormProps {
  product: ProductWithRelations
  options: ProductFormOptions
  dictionary: AdminDashboardDictionary["products"]
  locale: LocaleType
}

type FormData = {
  id: number
  name: string
  code: string
  providerId: string
  categoryId: number
  buyPrice: number
  sellingPrice: number
  oldPrice?: number
  posPrice: number
  wareHousePrice: number
  images: { url: string; name: string; key: string }[]
  video?: { url: string; name: string; key: string }[]
  description?: string
  ratingStars: number
  variantType: "NONE" | "COLOR_SIZE" | "CUSTOM"
  minimumSellerType: "NORMAL" | "PRO" | "VIP"
  isPublic: boolean
  allowedSellerIds: string[]
  specialSellerPricing: SpecialSellerPricingInput[]
}

const FIELD_ANCHOR_MAP: Record<string, string> = {
  name: "basic-info",
  code: "basic-info",
  providerId: "basic-info",
  categoryId: "basic-info",
  ratingStars: "basic-info",
  variantType: "basic-info",
  buyPrice: "pricing",
  sellingPrice: "pricing",
  oldPrice: "pricing",
  posPrice: "pricing",
  wareHousePrice: "pricing",
  specialSellerPricing: "pricing",
  images: "media",
  video: "media",
  description: "description",
  minimumSellerType: "settings",
  isPublic: "settings",
  allowedSellerIds: "settings",
}

function scrollToFirstError(fieldName: string) {
  const section = FIELD_ANCHOR_MAP[fieldName] ?? fieldName
  const anchor = document.querySelector(`[data-error-anchor="${section}"]`)
  if (anchor) {
    anchor.scrollIntoView({ behavior: "smooth", block: "start" })
    const element = anchor.querySelector("input, select, textarea")
    if (element instanceof HTMLElement) {
      element.focus({ preventScroll: true })
    }
  }
}

export function EditProductForm({
  product,
  options,
  dictionary,
  locale,
}: EditProductFormProps) {
  const [isPending, startTransition] = useTransition()
  const [selectedSellers, setSelectedSellers] = useState<string[]>(
    product.allowedSellerIds
  )
  const [newSpecialSellerId, setNewSpecialSellerId] = useState<
    string | undefined
  >(undefined)
  const [newSpecialPrice, setNewSpecialPrice] = useState<string>("")
  const createDict = dictionary.create
  const editDict = dictionary.edit

  // Check for restrictions
  const hasOrders = product.productVariantAssignments.some(
    (assignment) => assignment._count.orderItems > 0
  )
  const hasPurchases = product.productVariantAssignments.some(
    (assignment) => assignment._count.purchases > 0
  )
  const hasStockMovements = product.productVariantAssignments.some(
    (assignment) => assignment._count.stockMovements > 0
  )

  const restrictions = {
    canChangeCode: !hasOrders,
    canChangePrices: true,
    hasBusinessRelations: hasOrders || hasPurchases || hasStockMovements,
  }

  const alertsDict = editDict?.alerts ?? {
    title: "",
    codeLocked: "",
    priceNotice: "",
    stockNotice: "",
  }

  const descriptionCardDict = editDict?.descriptionCard ?? {
    title: createDict?.basicInfo?.descriptionLabel ?? "Description",
    description: "",
  }

  const restrictionMessages = [
    !restrictions.canChangeCode ? alertsDict.codeLocked : undefined,
    hasPurchases ? alertsDict.priceNotice : undefined,
    hasStockMovements ? alertsDict.stockNotice : undefined,
  ].filter((message): message is string => Boolean(message))

  const methods = useForm<FormData>({
    resolver: zodResolver(
      createEditProductSchemaWithContext({
        originalProduct: product,
        hasOrders,
        hasPurchases,
        hasStockMovements,
        canChangeCode: !hasOrders,
        canChangeVariantType: !hasOrders,
      })
    ),
    defaultValues: {
      id: product.id,
      name: product.name,
      code: product.code,
      providerId: product.providerId,
      categoryId: product.categoryId,
      buyPrice: product.buyPrice,
      sellingPrice: product.sellingPrice,
      oldPrice: product.oldPrice ?? undefined,
      posPrice: product.posPrice,
      wareHousePrice: product.wareHousePrice,
      images:
        product.images.map((url, index) => ({
          url,
          name: `image-${index}`,
          key: `key-${index}`,
        })) || [],
      video: product.video
        ? [{ url: product.video, name: "video", key: "video-key" }]
        : [],
      description: product.description || "",
      variantType: product.variantType as "NONE" | "COLOR_SIZE" | "CUSTOM",
      minimumSellerType: product.minimumSellerType as "NORMAL" | "PRO" | "VIP",
      ratingStars: product.ratingStars,
      isPublic: product.isPublic,
      allowedSellerIds: product.allowedSellerIds,
      specialSellerPricing: product.specialSellerPrices.map((price) => ({
        sellerId: price.sellerId,
        price: price.price,
      })),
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

  // Sync selected sellers with form field
  useEffect(() => {
    methods.setValue("allowedSellerIds", selectedSellers, {
      shouldValidate: true,
    })
  }, [selectedSellers, methods])

  // Watch isPublic field to manage seller selection visibility
  const isPublic = methods.watch("isPublic")
  const sellerMap = useMemo(() => {
    return new Map((options.sellers || []).map((seller) => [seller.id, seller]))
  }, [options.sellers])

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
          oldPrice:
            typeof data.oldPrice === "number" ? data.oldPrice : undefined,
          posPrice: data.posPrice,
          wareHousePrice: data.wareHousePrice,
          images: data.images,
          video: data.video,
          description: data.description,
          ratingStars: data.ratingStars,
          variantType: data.variantType as any,
          minimumSellerType: data.minimumSellerType as any,
          isPublic: data.isPublic,
          allowedSellerIds: data.allowedSellerIds,
          specialSellerPricing: (data.specialSellerPricing || []).map(
            (entry) => ({
              sellerId: entry.sellerId,
              price: entry.price,
            })
          ),
        }

        const result = await updateProductAction(formattedData)

        if (result.success) {
          toast.success(result.message || editDict.toasts.updateSuccess)
          // Refresh the page to show updated data
          window.location.reload()
        } else {
          toast.error(editDict.toasts.updateError, {
            description: result.error,
          })
        }
      } catch (error) {
        console.error("Error updating product:", error)
        toast.error(editDict.toasts.unexpectedError)
      }
    })
  }

  const selectedSellerItems =
    options.sellers?.filter((seller) => selectedSellers.includes(seller.id)) ||
    []

  const sellerSelectOptions =
    options.sellers?.map((seller) => ({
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
            <strong>{alertsDict.title}</strong>
            {restrictionMessages.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 ps-5">
                {restrictionMessages.map((message, index) => (
                  <li key={index}>{message}</li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}

      <FormProvider {...methods}>
        <form
          onSubmit={(e) => {
            methods.handleSubmit(onSubmit, (errors) => {
              const firstKey = Object.keys(errors)[0]
              if (firstKey) {
                const firstError = errors[firstKey as keyof typeof errors]
                const message =
                  firstError && typeof firstError === "object" && "message" in firstError
                    ? String(firstError.message)
                    : createDict.toasts.validationFailed
                toast.error(message)
                scrollToFirstError(firstKey)
              } else {
                toast.error(createDict.toasts.validationFailed)
              }
            })(e)
          }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <Card data-error-anchor="basic-info">
              <CardHeader>
                <CardTitle>{createDict.basicInfo.title}</CardTitle>
                <CardDescription>
                  {createDict.basicInfo.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={methods.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{createDict.basicInfo.nameLabel}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={createDict.basicInfo.namePlaceholder}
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
                        {createDict.basicInfo.providerLabel}
                      </FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                createDict.basicInfo.providerPlaceholder
                              }
                            />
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
                        {editDict.basicInfo.codeLabel}
                        {!restrictions.canChangeCode && (
                          <Badge variant="secondary" className="text-xs">
                            <Shield className="h-3 w-3 mr-1" />
                            {editDict.basicInfo.protectedBadge}
                          </Badge>
                        )}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={editDict.basicInfo.codePlaceholder}
                          disabled={!restrictions.canChangeCode}
                        />
                      </FormControl>
                      {!restrictions.canChangeCode && (
                        <FormDescription className="text-amber-600">
                          {editDict.basicInfo.codeLockedDescription}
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
                        <FormLabel>
                          {createDict.basicInfo.categoryLabel}
                        </FormLabel>
                        <Select
                          value={field.value?.toString()}
                          onValueChange={(value) =>
                            field.onChange(parseInt(value))
                          }
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={
                                  createDict.basicInfo.categoryPlaceholder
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
                          {createDict.basicInfo.categoryDescription}
                        </FormDescription>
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
                          {createDict.settings.variantTypeLabel}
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
                              {createDict.settings.variantTypes.none}
                            </SelectItem>
                            <SelectItem value={VariantType.COLOR_SIZE}>
                              {createDict.settings.variantTypes.colorSize}
                            </SelectItem>
                            <SelectItem value={VariantType.CUSTOM}>
                              {createDict.settings.variantTypes.custom}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={methods.control}
                  name="ratingStars"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{createDict.basicInfo.ratingLabel}</FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(value) =>
                          field.onChange(Number.parseInt(value, 10))
                        }
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                createDict.basicInfo.ratingPlaceholder
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[0, 1, 2, 3, 4, 5].map((option) => {
                            const optionKey =
                              option.toString() as keyof typeof createDict.basicInfo.ratingOptions
                            return (
                              <SelectItem
                                key={option}
                                value={option.toString()}
                              >
                                {createDict.basicInfo.ratingOptions[optionKey]}
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {createDict.basicInfo.ratingDescription}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Pricing Information */}
            <Card data-error-anchor="pricing">
              <CardHeader>
                <CardTitle>{createDict.pricing.title}</CardTitle>
                <CardDescription>
                  {createDict.pricing.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={methods.control}
                    name="buyPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {createDict.pricing.buyPriceLabel}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder={createDict.pricing.buyPricePlaceholder}
                            {...field}
                            onChange={(e) =>
                              field.onChange(parseFloat(e.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormDescription>
                          {createDict.pricing.buyPriceDescription}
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
                          {createDict.pricing.sellingPriceLabel}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder={
                              createDict.pricing.sellingPricePlaceholder
                            }
                            {...field}
                            onChange={(e) =>
                              field.onChange(parseFloat(e.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormDescription>
                          {createDict.pricing.sellingPriceDescription}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={methods.control}
                    name="oldPrice"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>
                          {createDict.pricing.oldPriceLabel}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder={createDict.pricing.oldPricePlaceholder}
                            value={
                              field.value === undefined || field.value === null
                                ? ""
                                : field.value
                            }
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
                          {createDict.pricing.oldPriceDescription}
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
                        <FormLabel>
                          {createDict.pricing.posPriceLabel}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder={createDict.pricing.posPricePlaceholder}
                            {...field}
                            onChange={(e) =>
                              field.onChange(parseFloat(e.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormDescription>
                          {createDict.pricing.posPriceDescription}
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
                          {createDict.pricing.warehousePriceLabel}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder={
                              createDict.pricing.warehousePricePlaceholder
                            }
                            {...field}
                            onChange={(e) =>
                              field.onChange(parseFloat(e.target.value) || 0)
                            }
                          />
                        </FormControl>
                        <FormDescription>
                          {createDict.pricing.warehousePriceDescription}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-2 pt-2">
                  <h4 className="text-sm font-medium">
                    {createDict.pricing.specialSellerPricing?.title ||
                      "Special Seller Pricing"}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {createDict.pricing.specialSellerPricing?.description ||
                      "Specify custom price for selected sellers."}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Select
                      value={newSpecialSellerId}
                      onValueChange={setNewSpecialSellerId}
                    >
                      <FormControl>
                        <SelectTrigger className="min-w-[12rem]">
                          <SelectValue
                            placeholder={
                              createDict.pricing.specialSellerPricing
                                ?.sellerSelectPlaceholder
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(options.sellers || [])
                          .filter(
                            (seller) =>
                              !specialSellerPricingFields.some(
                                (field) => field.sellerId === seller.id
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
                        createDict.pricing.specialSellerPricing
                          ?.pricePlaceholder
                      }
                      value={newSpecialPrice}
                      onChange={(event) =>
                        setNewSpecialPrice(event.target.value)
                      }
                      className="w-36"
                      type="number"
                      step="0.01"
                    />

                    <Button
                      type="button"
                      onClick={() => {
                        if (!newSpecialSellerId) {
                          toast.error(createDict.toasts.validationFailed)
                          return
                        }

                        const parsedPrice = Number.parseFloat(newSpecialPrice)

                        if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
                          toast.error(createDict.toasts.validationFailed)
                          return
                        }

                        const existing = methods
                          .getValues("specialSellerPricing")
                          .some(
                            (entry) => entry.sellerId === newSpecialSellerId
                          )

                        if (existing) {
                          toast.error(
                            createDict.toasts?.validationFailed ||
                              "Seller already has a special price"
                          )
                          return
                        }

                        appendSpecialSellerPricing({
                          sellerId: newSpecialSellerId,
                          price: parsedPrice,
                        })
                        setNewSpecialSellerId(undefined)
                        setNewSpecialPrice("")
                      }}
                    >
                      {createDict.pricing.specialSellerPricing?.addButton ||
                        "Add"}
                    </Button>
                  </div>

                  {specialSellerPricingFields.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <h5 className="text-sm font-medium">
                          {createDict.pricing.specialSellerPricing?.listTitle ||
                            "Current special prices"}
                        </h5>
                        <Badge variant="outline" className="text-xs">
                          {specialSellerPricingFields.length}
                        </Badge>
                      </div>
                      <div className="flex flex-col gap-2">
                        {specialSellerPricingFields.map((field, idx) => {
                          const seller = sellerMap.get(field.sellerId)
                          const priceFieldName =
                            `specialSellerPricing.${idx}.price` as const
                          const sellerFieldName =
                            `specialSellerPricing.${idx}.sellerId` as const

                          return (
                            <div
                              key={field.id}
                              className="flex flex-col gap-2 rounded bg-muted p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 space-y-1 text-sm">
                                <div className="break-words font-medium">
                                  {seller
                                    ? `${seller.firstName} ${seller.lastName}`
                                    : field.sellerId}
                                </div>
                                {seller?.email ? (
                                  <div className="break-words text-xs text-muted-foreground">
                                    {seller.email}
                                  </div>
                                ) : null}
                              </div>
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <input
                                  type="hidden"
                                  defaultValue={field.sellerId}
                                  {...methods.register(sellerFieldName)}
                                />
                                <Input
                                  type="number"
                                  step="0.01"
                                  className="w-32"
                                  defaultValue={field.price}
                                  {...methods.register(priceFieldName, {
                                    valueAsNumber: true,
                                    setValueAs: (value) => {
                                      if (value === "" || value === null) {
                                        return undefined
                                      }
                                      const parsed = Number.parseFloat(value)
                                      return Number.isNaN(parsed)
                                        ? undefined
                                        : parsed
                                    },
                                  })}
                                />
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

          {/* Media Upload */}
          <Card data-error-anchor="media">
            <CardHeader>
              <CardTitle>{createDict.media.title}</CardTitle>
              <CardDescription>{createDict.media.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={methods.control}
                name="images"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{createDict.media.imagesLabel}</FormLabel>
                    <FormControl>
                      <UploadComponent
                        endpoint="imageUploader"
                        value={field.value}
                        onChange={field.onChange}
                        dictionary={createDict.media}
                        locale={locale}
                      />
                    </FormControl>
                    <FormDescription>
                      {editDict.media.imagesDescription}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={methods.control}
                name="video"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{createDict.media.videoLabel}</FormLabel>
                    <FormControl>
                      <UploadComponent
                        endpoint="videoUploader"
                        value={field.value || []}
                        onChange={field.onChange}
                        dictionary={createDict.media}
                        locale={locale}
                      />
                    </FormControl>
                    <FormDescription>
                      {editDict.media.videoDescription}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Product Description */}
          <Card data-error-anchor="description">
            <CardHeader>
              <CardTitle>{descriptionCardDict.title}</CardTitle>
              <CardDescription>
                {descriptionCardDict.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={methods.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {createDict.basicInfo.descriptionLabel}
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

          {/* Access Control */}
          <Card data-error-anchor="settings">
            <CardHeader>
              <CardTitle>{createDict.settings.title}</CardTitle>
              <CardDescription>
                {createDict.settings.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={methods.control}
                name="minimumSellerType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {createDict.settings.minimumSellerTypeLabel}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NORMAL">
                          {createDict.settings.sellerTypes.normal}
                        </SelectItem>
                        <SelectItem value="PRO">
                          {createDict.settings.sellerTypes.pro}
                        </SelectItem>
                        <SelectItem value="VIP">
                          {createDict.settings.sellerTypes.vip}
                        </SelectItem>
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
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>
                        {createDict.settings.publicProductLabel}
                      </FormLabel>
                      <FormDescription>
                        {createDict.settings.publicProductDescription}
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              {!isPublic && options.sellers && (
                <div className="space-y-2">
                  <FormLabel>
                    {createDict.settings.allowedSellersLabel}
                  </FormLabel>
                  <MultiSelect
                    options={sellerSelectOptions}
                    selected={selectedSellers}
                    onChange={setSelectedSellers}
                    placeholder={createDict.settings.allowedSellersPlaceholder}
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
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {editDict.actions.updating}
                </>
              ) : (
                editDict.actions.updateButton
              )}
            </Button>
          </div>

          {/* Product Variants Management */}
          <VariantManagementSection
            product={product}
            onVariantsChange={() => window.location.reload()}
            dictionary={dictionary}
            locale={locale}
          />
        </form>
      </FormProvider>
    </>
  )
}
