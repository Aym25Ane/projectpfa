"use client"

import React, { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { ArrowLeft, Check, Loader2, Plus, Search } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ProductVariantFormData, VariantOptions } from "../../types"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ColorPicker } from "@/components/ui/color-picker"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  createColorVariant,
  createCustomVariantType,
  createProductVariant,
  createSizeVariant,
} from "../../_lib/actions"
import { productVariantFormSchema } from "../../_lib/validations"

interface ProductVariantCreateFormProps {
  variantOptions: VariantOptions
  dictionary: DictionaryType["adminDashboard"]["productVariants"]
}

export function ProductVariantCreateForm({
  variantOptions,
  dictionary,
}: ProductVariantCreateFormProps) {
  const router = useRouter()
  const { create: t, variantTypes } = dictionary
  const getToastError = (error: string) =>
    (t.toasts.errors as Record<string, string>)[error] ?? error
  const [isLoading, setIsLoading] = useState(false)
  const [localVariantOptions, setLocalVariantOptions] = useState(variantOptions)

  // Command component states
  const [colorSearchOpen, setColorSearchOpen] = useState(false)
  const [sizeSearchOpen, setSizeSearchOpen] = useState(false)
  const [customTypeSearchOpen, setCustomTypeSearchOpen] = useState(false)

  // Create new option dialogs
  const [createColorOpen, setCreateColorOpen] = useState(false)
  const [createSizeOpen, setCreateSizeOpen] = useState(false)
  const [createCustomTypeOpen, setCreateCustomTypeOpen] = useState(false)

  // New option form states
  const [newColorName, setNewColorName] = useState("")
  const [newColorHex, setNewColorHex] = useState("")
  const [newSizeName, setNewSizeName] = useState("")
  const [newCustomTypeName, setNewCustomTypeName] = useState("")
  const [isCreatingColor, setIsCreatingColor] = useState(false)
  const [isCreatingSize, setIsCreatingSize] = useState(false)
  const [isCreatingCustomType, setIsCreatingCustomType] = useState(false)

  const form = useForm<ProductVariantFormData>({
    resolver: zodResolver(productVariantFormSchema),
    defaultValues: {
      name: "",
      sku: "",
      variantType: "none",
      colorId: undefined,
      sizeId: undefined,
      customTypeId: undefined,
      customValue: "",
    },
  })

  const watchedVariantType = form.watch("variantType")
  const watchedColorId = form.watch("colorId")
  const watchedSizeId = form.watch("sizeId")
  const watchedCustomTypeId = form.watch("customTypeId")
  const watchedCustomValue = form.watch("customValue")

  // Auto-generate SKU and name
  const generateVariantSku = useCallback(() => {
    const variantType = form.getValues("variantType")

    if (variantType === "color-size") {
      const colorId = form.getValues("colorId")
      const sizeId = form.getValues("sizeId")

      if (colorId && sizeId) {
        const color = localVariantOptions.colors.find((c) => c.id === colorId)
        const size = localVariantOptions.sizes.find((s) => s.id === sizeId)

        if (color && size) {
          const sku = `${color.name.toLowerCase().replace(/\s+/g, "-")}-${size.name.toLowerCase().replace(/\s+/g, "-")}`
          const name = `${color.name} - ${size.name}`
          form.setValue("sku", sku)
          form.setValue("name", name)
        }
      }
    } else if (variantType === "custom") {
      const customTypeId = form.getValues("customTypeId")
      const customValue = form.getValues("customValue")

      if (customTypeId && customValue) {
        const customType = localVariantOptions.customTypes.find(
          (ct) => ct.id === customTypeId
        )

        if (customType) {
          const sku = `${customType.name.toLowerCase().replace(/\s+/g, "-")}-${customValue.toLowerCase().replace(/\s+/g, "-")}`
          const name = `${customType.name}: ${customValue}`
          form.setValue("sku", sku)
          form.setValue("name", name)
        }
      }
    } else {
      const sku = "no-variant"
      const name = "No Variant"
      form.setValue("sku", sku)
      form.setValue("name", name)
    }
  }, [form, localVariantOptions])

  React.useEffect(() => {
    generateVariantSku()
  }, [
    watchedVariantType,
    watchedColorId,
    watchedSizeId,
    watchedCustomTypeId,
    watchedCustomValue,
    generateVariantSku,
  ])

  const onSubmit = async (data: ProductVariantFormData) => {
    setIsLoading(true)
    try {
      const result = await createProductVariant({
        name: data.name,
        sku: data.sku,
        colorId: data.variantType === "color-size" ? data.colorId : undefined,
        sizeId: data.variantType === "color-size" ? data.sizeId : undefined,
        customTypeId:
          data.variantType === "custom" ? data.customTypeId : undefined,
        customValue:
          data.variantType === "custom" ? data.customValue : undefined,
      })

      if (result.error) {
        toast.error(getToastError(result.error))
      } else {
        toast.success(t.toasts.productVariantCreated)
      }
    } catch (_error) {
      toast.error(t.toasts.failedToCreateProductVariant)
      console.error("Error creating product variant:")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle creating new color
  const handleCreateColor = async () => {
    if (!newColorName.trim()) {
      toast.error(t.toasts.enterColorName)
      return
    }

    setIsCreatingColor(true)
    try {
      const result = await createColorVariant({
        name: newColorName.trim(),
        hexCode: newColorHex.trim() || undefined,
      })

      if (result.error) {
        toast.error(getToastError(result.error))
      } else {
        toast.success(t.toasts.colorCreated)
        const newColor = {
          ...result.data!,
          createdAt: new Date(),
          updatedAt: new Date(),
          hexCode: result.data!.hexCode || null,
        }
        setLocalVariantOptions((prev) => ({
          ...prev,
          colors: [...prev.colors, newColor],
        }))
        form.setValue("colorId", result.data!.id)
        setCreateColorOpen(false)
        setNewColorName("")
        setNewColorHex("")
      }
    } catch (_error) {
      toast.error(t.toasts.failedToCreateColor)
    } finally {
      setIsCreatingColor(false)
    }
  }

  // Handle creating new size
  const handleCreateSize = async () => {
    if (!newSizeName.trim()) {
      toast.error(t.toasts.enterSizeName)
      return
    }

    setIsCreatingSize(true)
    try {
      const result = await createSizeVariant({
        name: newSizeName.trim(),
      })

      if (result.error) {
        toast.error(getToastError(result.error))
      } else {
        toast.success(t.toasts.sizeCreated)
        const newSize = {
          ...result.data!,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
        setLocalVariantOptions((prev) => ({
          ...prev,
          sizes: [...prev.sizes, newSize].sort(
            (a, b) => a.sortOrder - b.sortOrder
          ),
        }))
        form.setValue("sizeId", result.data!.id)
        setCreateSizeOpen(false)
        setNewSizeName("")
      }
    } catch (_error) {
      toast.error(t.toasts.failedToCreateSize)
    } finally {
      setIsCreatingSize(false)
    }
  }

  // Handle creating new custom type
  const handleCreateCustomType = async () => {
    if (!newCustomTypeName.trim()) {
      toast.error(t.toasts.enterCustomTypeName)
      return
    }

    setIsCreatingCustomType(true)
    try {
      const result = await createCustomVariantType({
        name: newCustomTypeName.trim(),
      })

      if (result.error) {
        toast.error(getToastError(result.error))
      } else {
        toast.success(t.toasts.customTypeCreated)
        const newCustomType = {
          ...result.data!,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
        setLocalVariantOptions((prev) => ({
          ...prev,
          customTypes: [...prev.customTypes, newCustomType],
        }))
        form.setValue("customTypeId", result.data!.id)
        setCreateCustomTypeOpen(false)
        setNewCustomTypeName("")
      }
    } catch (_error) {
      toast.error(t.toasts.failedToCreateCustomType)
    } finally {
      setIsCreatingCustomType(false)
    }
  }

  return (
    <div className="container max-w-none px-6 py-8">
      <Card className="w-full">
        <CardHeader>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t.actions.back}
            </Button>
            <div>
              <CardTitle>{t.title}</CardTitle>
              <CardDescription>{t.description}</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Variant Type Selection */}
              <FormField
                control={form.control}
                name="variantType"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>{t.fields.variantType}</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex flex-col space-y-2"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="none" id="none" />
                          <Label htmlFor="none">{variantTypes.none}</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="color-size" id="color-size" />
                          <Label htmlFor="color-size">
                            {variantTypes["color-size"]}
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="custom" id="custom" />
                          <Label htmlFor="custom">
                            {t.fields.customVariant}
                          </Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Color & Size Selection */}
              {watchedVariantType === "color-size" && (
                <Tabs defaultValue="select" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="select">{t.tabs.select}</TabsTrigger>
                    <TabsTrigger value="create">{t.tabs.create}</TabsTrigger>
                  </TabsList>

                  <TabsContent value="select" className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {/* Color Selection */}
                      <FormField
                        control={form.control}
                        name="colorId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t.fields.color}</FormLabel>
                            <Popover
                              open={colorSearchOpen}
                              onOpenChange={setColorSearchOpen}
                            >
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className="w-full justify-between"
                                  >
                                    {field.value
                                      ? localVariantOptions.colors.find(
                                          (c) => c.id === field.value
                                        )?.name || t.placeholders.selectColor
                                      : t.placeholders.selectColor}
                                    <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-full p-0">
                                <Command>
                                  <CommandInput
                                    placeholder={t.placeholders.searchColors}
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {t.empty.noColors}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {localVariantOptions.colors.map(
                                        (color) => (
                                          <CommandItem
                                            key={color.id}
                                            onSelect={() => {
                                              form.setValue("colorId", color.id)
                                              setColorSearchOpen(false)
                                            }}
                                          >
                                            <Check
                                              className={`mr-2 h-4 w-4 ${
                                                field.value === color.id
                                                  ? "opacity-100"
                                                  : "opacity-0"
                                              }`}
                                            />
                                            <div className="flex items-center gap-2">
                                              {color.hexCode && (
                                                <div
                                                  className="w-4 h-4 rounded border"
                                                  style={{
                                                    backgroundColor:
                                                      color.hexCode,
                                                  }}
                                                />
                                              )}
                                              {color.name}
                                            </div>
                                          </CommandItem>
                                        )
                                      )}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Size Selection */}
                      <FormField
                        control={form.control}
                        name="sizeId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t.fields.size}</FormLabel>
                            <Popover
                              open={sizeSearchOpen}
                              onOpenChange={setSizeSearchOpen}
                            >
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className="w-full justify-between"
                                  >
                                    {field.value
                                      ? localVariantOptions.sizes.find(
                                          (s) => s.id === field.value
                                        )?.name || t.placeholders.selectSize
                                      : t.placeholders.selectSize}
                                    <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-full p-0">
                                <Command>
                                  <CommandInput
                                    placeholder={t.placeholders.searchSizes}
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {t.empty.noSizes}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {localVariantOptions.sizes
                                        .sort(
                                          (a, b) => a.sortOrder - b.sortOrder
                                        )
                                        .map((size) => (
                                          <CommandItem
                                            key={size.id}
                                            onSelect={() => {
                                              form.setValue("sizeId", size.id)
                                              setSizeSearchOpen(false)
                                            }}
                                          >
                                            <Check
                                              className={`mr-2 h-4 w-4 ${
                                                field.value === size.id
                                                  ? "opacity-100"
                                                  : "opacity-0"
                                              }`}
                                            />
                                            {size.name}
                                          </CommandItem>
                                        ))}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="create" className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{t.createOptions.color.label}</Label>
                        <Dialog
                          open={createColorOpen}
                          onOpenChange={setCreateColorOpen}
                        >
                          <DialogTrigger asChild>
                            <Button variant="outline" className="w-full">
                              <Plus className="mr-2 h-4 w-4" />
                              {t.createOptions.color.button}
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>
                                {t.createOptions.color.title}
                              </DialogTitle>
                              <DialogDescription>
                                {t.createOptions.color.description}
                              </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="color-name">
                                  {t.createOptions.color.nameLabel}
                                </Label>
                                <Input
                                  id="color-name"
                                  placeholder={
                                    t.createOptions.color.namePlaceholder
                                  }
                                  value={newColorName}
                                  onChange={(e) =>
                                    setNewColorName(e.target.value)
                                  }
                                />
                              </div>
                              <div>
                                <Label htmlFor="color-hex">
                                  {t.fields.color}
                                </Label>
                                <ColorPicker
                                  value={newColorHex}
                                  onChange={setNewColorHex}
                                />
                              </div>
                            </div>

                            <DialogFooter>
                              <Button
                                variant="outline"
                                onClick={() => setCreateColorOpen(false)}
                              >
                                {t.actions.cancel}
                              </Button>
                              <Button
                                onClick={handleCreateColor}
                                disabled={isCreatingColor}
                              >
                                {isCreatingColor && (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                {t.createOptions.color.submit}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>

                      <div className="space-y-2">
                        <Label>{t.createOptions.size.label}</Label>
                        <Dialog
                          open={createSizeOpen}
                          onOpenChange={setCreateSizeOpen}
                        >
                          <DialogTrigger asChild>
                            <Button variant="outline" className="w-full">
                              <Plus className="mr-2 h-4 w-4" />
                              {t.createOptions.size.button}
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>
                                {t.createOptions.size.title}
                              </DialogTitle>
                              <DialogDescription>
                                {t.createOptions.size.description}
                              </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="size-name">
                                  {t.createOptions.size.nameLabel}
                                </Label>
                                <Input
                                  id="size-name"
                                  placeholder={
                                    t.createOptions.size.namePlaceholder
                                  }
                                  value={newSizeName}
                                  onChange={(e) =>
                                    setNewSizeName(e.target.value)
                                  }
                                />
                              </div>
                            </div>

                            <DialogFooter>
                              <Button
                                variant="outline"
                                onClick={() => setCreateSizeOpen(false)}
                              >
                                {t.actions.cancel}
                              </Button>
                              <Button
                                onClick={handleCreateSize}
                                disabled={isCreatingSize}
                              >
                                {isCreatingSize && (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                )}
                                {t.createOptions.size.submit}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              )}

              {/* Custom Variant Selection */}
              {watchedVariantType === "custom" && (
                <Tabs defaultValue="select" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="select">{t.tabs.select}</TabsTrigger>
                    <TabsTrigger value="create">{t.tabs.create}</TabsTrigger>
                  </TabsList>

                  <TabsContent value="select" className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {/* Custom Type Selection */}
                      <FormField
                        control={form.control}
                        name="customTypeId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t.fields.customType}</FormLabel>
                            <Popover
                              open={customTypeSearchOpen}
                              onOpenChange={setCustomTypeSearchOpen}
                            >
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className="w-full justify-between"
                                  >
                                    {field.value
                                      ? localVariantOptions.customTypes.find(
                                          (ct) => ct.id === field.value
                                        )?.name || t.placeholders.selectType
                                      : t.placeholders.selectType}
                                    <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-full p-0">
                                <Command>
                                  <CommandInput
                                    placeholder={
                                      t.placeholders.searchCustomTypes
                                    }
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {t.empty.noCustomTypes}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {localVariantOptions.customTypes.map(
                                        (customType) => (
                                          <CommandItem
                                            key={customType.id}
                                            onSelect={() => {
                                              form.setValue(
                                                "customTypeId",
                                                customType.id
                                              )
                                              setCustomTypeSearchOpen(false)
                                            }}
                                          >
                                            <Check
                                              className={`mr-2 h-4 w-4 ${
                                                field.value === customType.id
                                                  ? "opacity-100"
                                                  : "opacity-0"
                                              }`}
                                            />
                                            {customType.name}
                                          </CommandItem>
                                        )
                                      )}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Custom Value */}
                      <FormField
                        control={form.control}
                        name="customValue"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t.fields.customValue}</FormLabel>
                            <FormControl>
                              <Input
                                placeholder={t.placeholders.customValue}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="create" className="space-y-4">
                    <div className="space-y-2">
                      <Label>{t.createOptions.customType.label}</Label>
                      <Dialog
                        open={createCustomTypeOpen}
                        onOpenChange={setCreateCustomTypeOpen}
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" className="w-full">
                            <Plus className="mr-2 h-4 w-4" />
                            {t.createOptions.customType.button}
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>
                              {t.createOptions.customType.title}
                            </DialogTitle>
                            <DialogDescription>
                              {t.createOptions.customType.description}
                            </DialogDescription>
                          </DialogHeader>

                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="custom-type-name">
                                {t.createOptions.customType.nameLabel}
                              </Label>
                              <Input
                                id="custom-type-name"
                                placeholder={
                                  t.createOptions.customType.namePlaceholder
                                }
                                value={newCustomTypeName}
                                onChange={(e) =>
                                  setNewCustomTypeName(e.target.value)
                                }
                              />
                            </div>
                          </div>

                          <DialogFooter>
                            <Button
                              variant="outline"
                              onClick={() => setCreateCustomTypeOpen(false)}
                            >
                              {t.actions.cancel}
                            </Button>
                            <Button
                              onClick={handleCreateCustomType}
                              disabled={isCreatingCustomType}
                            >
                              {isCreatingCustomType && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              )}
                              {t.createOptions.customType.submit}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </TabsContent>
                </Tabs>
              )}

              {/* Generated SKU Display */}
              <div className="space-y-2">
                <Label>{t.fields.generatedSku}</Label>
                <Input
                  value={form.watch("sku")}
                  readOnly
                  className="bg-muted"
                  placeholder={t.placeholders.generatedSku}
                />
              </div>
            </form>
          </Form>
        </CardContent>

        <CardFooter className="flex justify-between">
          <Button
            variant="outline"
            onClick={() => router.back()}
            disabled={isLoading}
          >
            {t.actions.cancel}
          </Button>
          <Button
            onClick={form.handleSubmit(onSubmit)}
            disabled={isLoading || !form.watch("sku")}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t.actions.createVariant}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
