"use client"

import { useEffect, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { VariantType } from "@prisma/client"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, Shield, X } from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type {
  EditProductInput,
  ProductFormOptions,
  ProductWithRelations,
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
  posPrice: number
  wareHousePrice: number
  images: { url: string; name: string; key: string }[]
  video?: { url: string; name: string; key: string }[]
  description?: string
  variantType: "NONE" | "COLOR_SIZE" | "CUSTOM"
  minimumSellerType: "NORMAL" | "PRO" | "VIP"
  isPublic: boolean
  allowedSellerIds: string[]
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
      isPublic: product.isPublic,
      allowedSellerIds: product.allowedSellerIds,
    },
  })

  // Sync selected sellers with form field
  useEffect(() => {
    methods.setValue("allowedSellerIds", selectedSellers, {
      shouldValidate: true,
    })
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
          posPrice: data.posPrice,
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
        <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
            <Card>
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
              </CardContent>
            </Card>

            {/* Pricing Information */}
            <Card>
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
              </CardContent>
            </Card>
          </div>

          {/* Media Upload */}
          <Card>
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
          <Card>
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
          <Card>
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

          {/* Product Variants Management */}
          <VariantManagementSection
            product={product}
            onVariantsChange={() => window.location.reload()}
            dictionary={dictionary}
            locale={locale}
          />

          {/* Submit Button */}
          <div className="flex justify-end pt-6">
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
        </form>
      </FormProvider>
    </>
  )
}
