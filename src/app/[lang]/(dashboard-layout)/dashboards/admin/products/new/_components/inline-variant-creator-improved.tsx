"use client"

import React, { useCallback, useState } from "react"
import {
  createColorVariant,
  createCustomVariantType,
  createSizeVariant,
  createVariantOnFly,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/products-variants/_lib/actions"
import { toast } from "sonner"
import {
  Check,
  Loader2,
  Palette,
  Plus,
  Ruler,
  Search,
  Shield,
  Tag,
  X,
} from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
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
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

interface VariantFormData {
  variantType: "color-size" | "custom"
  name: string
  sku: string
  colorId?: number
  sizeId?: number
  customTypeId?: number
}

interface InlineVariantCreatorProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onVariantCreated: (variant: any) => void
  embedded?: boolean
  variantOptions?: {
    colors: Array<{ id: number; name: string; hexCode?: string | null }>
    sizes: Array<{ id: number; name: string; sortOrder: number }>
    customTypes: Array<{ id: number; name: string }>
  }
  onClose?: () => void
  dictionary?: AdminDashboardDictionary["products"]["create"]["variantCreator"]
  locale?: LocaleType
}

export function InlineVariantCreator({
  open = false,
  onOpenChange,
  onVariantCreated,
  embedded = false,
  variantOptions,
  onClose,
  dictionary,
  locale: _locale,
}: InlineVariantCreatorProps) {
  // Default English dictionary for backwards compatibility
  const defaultDictionary = {
    variantTypeLabel: "Variant Type",
    colorSizeType: "Color & Size",
    customType: "Custom",
    nameLabel: "Variant Name",
    namePlaceholder: "e.g., Red - M, Blue - L",
    skuLabel: "SKU Code",
    skuPlaceholder: "e.g., VAR-001",
    colorLabel: "Color",
    colorPlaceholder: "Select color...",
    sizeLabel: "Size",
    sizePlaceholder: "Select size...",
    customTypeLabel: "Custom Type",
    customTypePlaceholder: "Select custom type...",
    customValueLabel: "Custom Value",
    customValuePlaceholder: "Enter custom value",
    searchPlaceholder: "Search...",
    noResultsFound: "No results found.",
    createNewColor: "Create new color",
    createNewSize: "Create new size",
    createNewCustomType: "Create new custom type",
    createVariantButton: "Create Variant",
    cancelButton: "Cancel",
    creatingVariant: "Creating...",
    createColorDialogTitle: "Create New Color",
    createColorDialogDescription: "Add a new color to the system.",
    colorNameLabel: "Color Name",
    colorNamePlaceholder: "e.g., Red",
    colorHexLabel: "Color Code",
    createButton: "Create",
    creating: "Creating...",
    createSizeDialogTitle: "Create New Size",
    createSizeDialogDescription: "Add a new size to the system.",
    sizeNameLabel: "Size Name",
    sizeNamePlaceholder: "e.g., Medium",
    sortOrderLabel: "Sort Order",
    sortOrderPlaceholder: "e.g., 10",
    createCustomTypeDialogTitle: "Create New Custom Type",
    createCustomTypeDialogDescription: "Add a new custom type to the system.",
    customTypeNameLabel: "Type Name",
    customTypeNamePlaceholder: "e.g., Material, Pattern",
    toasts: {
      incompleteConfiguration: "Please complete the variant configuration",
      selectColorAndSize: "Please select both color and size",
      selectCustomType: "Please select a custom type",
      variantCreatedSuccess: "Variant created successfully!",
      variantCreatedError: "Failed to create variant",
      enterColorName: "Please enter a color name",
      colorCreatedSuccess: "Color created successfully!",
      colorCreatedError: "Failed to create color",
      enterSizeName: "Please enter a size name",
      sizeCreatedSuccess: "Size created successfully!",
      sizeCreatedError: "Failed to create size",
      enterCustomTypeName: "Please enter a custom type name",
      customTypeCreatedSuccess: "Custom type created successfully!",
      customTypeCreatedError: "Failed to create custom type",
    },
  }

  const dict = dictionary || defaultDictionary

  const [isLoading, setIsLoading] = useState(false)
  const [localVariantOptions, setLocalVariantOptions] = useState(
    variantOptions || { colors: [], sizes: [], customTypes: [] }
  )

  // Form state - controlled components instead of react-hook-form
  const [formData, setFormData] = useState<VariantFormData>({
    variantType: "color-size",
    name: "",
    sku: "",
  })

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
  const [newColorHex, setNewColorHex] = useState("#000000")
  const [newSizeName, setNewSizeName] = useState("")
  const [newSizeOrder, setNewSizeOrder] = useState("")
  const [newCustomTypeName, setNewCustomTypeName] = useState("")

  // Auto-generate variant name and SKU based on selections
  const updateVariantInfo = useCallback(() => {
    if (formData.variantType === "color-size") {
      const color = localVariantOptions.colors.find(
        (c) => c.id === formData.colorId
      )
      const size = localVariantOptions.sizes.find(
        (s) => s.id === formData.sizeId
      )

      if (color && size) {
        const name = `${color.name} - ${size.name}`
        const sku = `${color.name.substring(0, 3).toUpperCase()}-${size.name.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`

        setFormData((prev) => ({ ...prev, name, sku }))
      }
    } else if (formData.variantType === "custom") {
      const customType = localVariantOptions.customTypes.find(
        (ct) => ct.id === formData.customTypeId
      )

      if (customType) {
        const name = customType.name
        const sku = `${customType.name.substring(0, 6).toUpperCase()}-${Date.now().toString().slice(-4)}`

        setFormData((prev) => ({ ...prev, name, sku }))
      }
    }
  }, [
    formData.variantType,
    formData.colorId,
    formData.sizeId,
    formData.customTypeId,
    localVariantOptions,
  ])

  // Update variant info when selections change
  React.useEffect(() => {
    updateVariantInfo()
  }, [updateVariantInfo])

  const handleClose = () => {
    setFormData({
      variantType: "color-size",
      name: "",
      sku: "",
    })
    onOpenChange?.(false)
    onClose?.()
  }

  const handleSubmit = async () => {
    if (!formData.sku) {
      toast.error(dict.toasts.incompleteConfiguration)
      return
    }

    setIsLoading(true)
    try {
      const variantData: any = {
        name: formData.name,
        sku: formData.sku,
      }

      if (formData.variantType === "color-size") {
        if (!formData.colorId || !formData.sizeId) {
          toast.error(dict.toasts.selectColorAndSize)
          return
        }
        variantData.colorId = formData.colorId
        variantData.sizeId = formData.sizeId
      } else if (formData.variantType === "custom") {
        if (!formData.customTypeId) {
          toast.error(dict.toasts.selectCustomType)
          return
        }
        variantData.customTypeId = formData.customTypeId
      }

      const result = await createVariantOnFly(variantData)

      if (result.success && result.data) {
        toast.success(dict.toasts.variantCreatedSuccess)
        onVariantCreated(result.data)
        handleClose()
      } else {
        toast.error(result.error || dict.toasts.variantCreatedError)
      }
    } catch (error) {
      console.error("Error creating variant:", error)
      toast.error(dict.toasts.variantCreatedError)
    } finally {
      setIsLoading(false)
    }
  }

  // Create new color
  const handleCreateColor = async () => {
    if (!newColorName.trim()) {
      toast.error(dict.toasts.enterColorName)
      return
    }

    try {
      const result = await createColorVariant({
        name: newColorName.trim(),
        hexCode: newColorHex,
      })

      if (result.success && result.data) {
        const newColor = result.data
        setLocalVariantOptions((prev) => ({
          ...prev,
          colors: [...prev.colors, newColor],
        }))

        // Auto-select the new color
        setFormData((prev) => ({ ...prev, colorId: newColor.id }))

        setNewColorName("")
        setNewColorHex("#000000")
        setCreateColorOpen(false)
        toast.success(dict.toasts.colorCreatedSuccess)
      } else {
        toast.error(result.error || dict.toasts.colorCreatedError)
      }
    } catch (error) {
      console.error("Error creating color:", error)
      toast.error(dict.toasts.colorCreatedError)
    }
  }

  // Create new size
  const handleCreateSize = async () => {
    if (!newSizeName.trim()) {
      toast.error(dict.toasts.enterSizeName)
      return
    }

    try {
      const result = await createSizeVariant({
        name: newSizeName.trim(),
        sortOrder: parseInt(newSizeOrder) || 0,
      })

      if (result.success && result.data) {
        const newSize = result.data
        setLocalVariantOptions((prev) => ({
          ...prev,
          sizes: [...prev.sizes, newSize].sort(
            (a, b) => a.sortOrder - b.sortOrder
          ),
        }))

        // Auto-select the new size
        setFormData((prev) => ({ ...prev, sizeId: newSize.id }))

        setNewSizeName("")
        setNewSizeOrder("")
        setCreateSizeOpen(false)
        toast.success(dict.toasts.sizeCreatedSuccess)
      } else {
        toast.error(result.error || dict.toasts.sizeCreatedError)
      }
    } catch (error) {
      console.error("Error creating size:", error)
      toast.error(dict.toasts.sizeCreatedError)
    }
  }

  // Create new custom type
  const handleCreateCustomType = async () => {
    if (!newCustomTypeName.trim()) {
      toast.error(dict.toasts.enterCustomTypeName)
      return
    }

    try {
      const result = await createCustomVariantType({
        name: newCustomTypeName.trim(),
      })

      if (result.success && result.data) {
        const newCustomType = result.data
        setLocalVariantOptions((prev) => ({
          ...prev,
          customTypes: [...prev.customTypes, newCustomType],
        }))

        // Auto-select the new custom type
        setFormData((prev) => ({ ...prev, customTypeId: newCustomType.id }))

        setNewCustomTypeName("")
        setCreateCustomTypeOpen(false)
        toast.success(dict.toasts.customTypeCreatedSuccess)
      } else {
        toast.error(result.error || dict.toasts.customTypeCreatedError)
      }
    } catch (error) {
      console.error("Error creating custom type:", error)
      toast.error(dict.toasts.customTypeCreatedError)
    }
  }

  const content = (
    <div className="space-y-8">
      {!embedded && (
        <div className="text-center">
          <h3 className="text-xl font-semibold">Create New Product Variant</h3>
          <p className="text-sm text-muted-foreground mt-2">
            Create a new variant that will be immediately available for
            selection.
          </p>
        </div>
      )}

      {/* Variant Type Selection */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {dict.variantTypeLabel}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RadioGroup
            value={formData.variantType}
            onValueChange={(value) => {
              setFormData((prev) => ({
                ...prev,
                variantType: value as "color-size" | "custom",
                colorId: undefined,
                sizeId: undefined,
                customTypeId: undefined,
                name: "",
                sku: "",
              }))
            }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <div className="relative">
              <RadioGroupItem
                value="color-size"
                id="color-size"
                className="peer sr-only"
              />
              <Label
                htmlFor="color-size"
                className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-background p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex gap-1">
                    <div className="w-4 h-4 rounded-full bg-red-500"></div>
                    <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                    <div className="w-4 h-4 rounded-full bg-green-500"></div>
                  </div>
                  <div className="text-left">
                    <div className="font-semibold">{dict.colorSizeType}</div>
                  </div>
                </div>
              </Label>
            </div>
            <div className="relative">
              <RadioGroupItem
                value="custom"
                id="custom"
                className="peer sr-only"
              />
              <Label
                htmlFor="custom"
                className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-background p-6 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
              >
                <div className="flex items-center gap-3">
                  <Tag className="h-6 w-6" />
                  <div className="text-left">
                    <div className="font-semibold">{dict.customType}</div>
                  </div>
                </div>
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Color & Size Selection */}
      {formData.variantType === "color-size" && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="flex gap-1">
                <Palette className="h-5 w-5 text-pink-500" />
                <Ruler className="h-5 w-5 text-blue-500" />
              </div>
              Color & Size Selection
            </CardTitle>
            <CardDescription>
              Choose the color and size for this variant
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Color Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    {dict.colorLabel}
                  </Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateColorOpen(true)}
                    className="h-8 px-3"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    {dict.createNewColor}
                  </Button>
                </div>
                <Popover
                  open={colorSearchOpen}
                  onOpenChange={setColorSearchOpen}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={colorSearchOpen}
                      className="w-full justify-between h-11"
                    >
                      <div className="flex items-center gap-2">
                        {formData.colorId ? (
                          <>
                            {(() => {
                              const color = localVariantOptions.colors.find(
                                (c) => c.id === formData.colorId
                              )
                              return (
                                <>
                                  {color?.hexCode && (
                                    <div
                                      className="w-4 h-4 rounded border"
                                      style={{ backgroundColor: color.hexCode }}
                                    />
                                  )}
                                  <span>
                                    {color?.name || dict.colorPlaceholder}
                                  </span>
                                </>
                              )
                            })()}
                          </>
                        ) : (
                          dict.colorPlaceholder
                        )}
                      </div>
                      <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder={dict.searchPlaceholder} />
                      <CommandList>
                        <CommandEmpty>
                          <div className="p-4 text-center">
                            <p className="text-sm text-muted-foreground mb-3">
                              {dict.noResultsFound}
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                setCreateColorOpen(true)
                                setColorSearchOpen(false)
                              }}
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              {dict.createNewColor}
                            </Button>
                          </div>
                        </CommandEmpty>
                        <CommandGroup>
                          {localVariantOptions.colors.map((color) => (
                            <CommandItem
                              key={color.id}
                              value={color.name}
                              onSelect={() => {
                                setFormData((prev) => ({
                                  ...prev,
                                  colorId: color.id,
                                }))
                                setColorSearchOpen(false)
                              }}
                            >
                              <Check
                                className={`mr-2 h-4 w-4 ${
                                  formData.colorId === color.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                }`}
                              />
                              <div className="flex items-center gap-2">
                                {color.hexCode && (
                                  <div
                                    className="w-4 h-4 rounded border"
                                    style={{ backgroundColor: color.hexCode }}
                                  />
                                )}
                                {color.name}
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Size Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Ruler className="h-4 w-4" />
                    {dict.sizeLabel}
                  </Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateSizeOpen(true)}
                    className="h-8 px-3"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    {dict.createNewSize}
                  </Button>
                </div>
                <Popover open={sizeSearchOpen} onOpenChange={setSizeSearchOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={sizeSearchOpen}
                      className="w-full justify-between h-11"
                    >
                      {formData.sizeId
                        ? localVariantOptions.sizes.find(
                            (s) => s.id === formData.sizeId
                          )?.name || dict.sizePlaceholder
                        : dict.sizePlaceholder}
                      <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder={dict.searchPlaceholder} />
                      <CommandList>
                        <CommandEmpty>
                          <div className="p-4 text-center">
                            <p className="text-sm text-muted-foreground mb-3">
                              {dict.noResultsFound}
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                setCreateSizeOpen(true)
                                setSizeSearchOpen(false)
                              }}
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              {dict.createNewSize}
                            </Button>
                          </div>
                        </CommandEmpty>
                        <CommandGroup>
                          {localVariantOptions.sizes
                            .sort((a, b) => a.sortOrder - b.sortOrder)
                            .map((size) => (
                              <CommandItem
                                key={size.id}
                                value={size.name}
                                onSelect={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    sizeId: size.id,
                                  }))
                                  setSizeSearchOpen(false)
                                }}
                              >
                                <Check
                                  className={`mr-2 h-4 w-4 ${
                                    formData.sizeId === size.id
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
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Custom Type Selection */}
      {formData.variantType === "custom" && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Tag className="h-5 w-5" />
              {dict.customTypeLabel}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  {dict.customTypeLabel}
                </Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateCustomTypeOpen(true)}
                  className="h-8 px-3"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {dict.createNewCustomType}
                </Button>
              </div>
              <Popover
                open={customTypeSearchOpen}
                onOpenChange={setCustomTypeSearchOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={customTypeSearchOpen}
                    className="w-full justify-between h-11"
                  >
                    {formData.customTypeId
                      ? localVariantOptions.customTypes.find(
                          (ct) => ct.id === formData.customTypeId
                        )?.name || dict.customTypePlaceholder
                      : dict.customTypePlaceholder}
                    <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0">
                  <Command>
                    <CommandInput placeholder={dict.searchPlaceholder} />
                    <CommandList>
                      <CommandEmpty>
                        <div className="p-4 text-center">
                          <p className="text-sm text-muted-foreground mb-3">
                            {dict.noResultsFound}
                          </p>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              setCreateCustomTypeOpen(true)
                              setCustomTypeSearchOpen(false)
                            }}
                          >
                            <Plus className="mr-2 h-4 w-4" />
                            {dict.createNewCustomType}
                          </Button>
                        </div>
                      </CommandEmpty>
                      <CommandGroup>
                        {localVariantOptions.customTypes.map((customType) => (
                          <CommandItem
                            key={customType.id}
                            value={customType.name}
                            onSelect={() => {
                              setFormData((prev) => ({
                                ...prev,
                                customTypeId: customType.id,
                              }))
                              setCustomTypeSearchOpen(false)
                            }}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${
                                formData.customTypeId === customType.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              }`}
                            />
                            {customType.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generated Variant Preview */}
      {formData.sku && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Check className="h-5 w-5 text-primary" />
              Variant Preview
            </CardTitle>
            <CardDescription>
              Here&apos;s how your variant will appear
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">
                    {dict.nameLabel}
                  </Label>
                  <div className="font-medium text-lg">{formData.name}</div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">
                    {dict.skuLabel}
                  </Label>
                  <Badge variant="outline" className="font-mono text-sm w-fit">
                    {formData.sku}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Submit Button for Embedded Mode */}
      {embedded && (
        <div className="flex justify-end pt-4">
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !formData.sku}
            size="lg"
            className="min-w-[200px]"
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLoading ? dict.creatingVariant : dict.createVariantButton}
          </Button>
        </div>
      )}

      {/* Create Color Dialog */}
      <Dialog open={createColorOpen} onOpenChange={setCreateColorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.createColorDialogTitle}</DialogTitle>
            <DialogDescription>
              {dict.createColorDialogDescription}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{dict.colorNameLabel}</Label>
              <Input
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                placeholder={dict.colorNamePlaceholder}
              />
            </div>
            <div>
              <Label>{dict.colorHexLabel}</Label>
              <div className="flex gap-2">
                <Input
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  placeholder="#000000"
                />
                <ColorPicker value={newColorHex} onChange={setNewColorHex} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateColorOpen(false)}>
              {dict.cancelButton}
            </Button>
            <Button onClick={handleCreateColor}>{dict.createButton}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Size Dialog */}
      <Dialog open={createSizeOpen} onOpenChange={setCreateSizeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.createSizeDialogTitle}</DialogTitle>
            <DialogDescription>
              {dict.createSizeDialogDescription}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{dict.sizeNameLabel}</Label>
              <Input
                value={newSizeName}
                onChange={(e) => setNewSizeName(e.target.value)}
                placeholder={dict.sizeNamePlaceholder}
              />
            </div>
            <div>
              <Label>{dict.sortOrderLabel}</Label>
              <Input
                type="number"
                value={newSizeOrder}
                onChange={(e) => setNewSizeOrder(e.target.value)}
                placeholder={dict.sortOrderPlaceholder}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateSizeOpen(false)}>
              {dict.cancelButton}
            </Button>
            <Button onClick={handleCreateSize}>{dict.createButton}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Custom Type Dialog */}
      <Dialog
        open={createCustomTypeOpen}
        onOpenChange={setCreateCustomTypeOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dict.createCustomTypeDialogTitle}</DialogTitle>
            <DialogDescription>
              {dict.createCustomTypeDialogDescription}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{dict.customTypeNameLabel}</Label>
              <Input
                value={newCustomTypeName}
                onChange={(e) => setNewCustomTypeName(e.target.value)}
                placeholder={dict.customTypeNamePlaceholder}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCreateCustomTypeOpen(false)}
            >
              {dict.cancelButton}
            </Button>
            <Button onClick={handleCreateCustomType}>
              {dict.createButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )

  // Return embedded content or dialog based on mode
  if (embedded) {
    return content
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Create New Product Variant</DialogTitle>
              <DialogDescription>
                Create a new variant that will be immediately available for
                selection.
              </DialogDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        {content}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {dict.cancelButton}
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || !formData.sku}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {dict.createVariantButton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
