"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { DictionaryType } from "@/lib/get-dictionary"
import type {
  CreateColorVariantInput,
  CreateCustomVariantTypeInput,
  CreateSizeVariantInput,
  UpdateColorVariantInput,
  UpdateCustomVariantTypeInput,
  UpdateSizeVariantInput,
} from "../_lib/validations"
import type { VariantWithCategory } from "../types"
import { VariantCategory } from "../types"

import { Button } from "@/components/ui/button"
import { ColorPicker } from "@/components/ui/color-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  createColorVariant,
  createCustomVariantType,
  createSizeVariant,
  updateColorVariant,
  updateCustomVariantType,
  updateSizeVariant,
} from "../_lib/actions"
import {
  createColorVariantSchema,
  createCustomVariantTypeSchema,
  createSizeVariantSchema,
  updateColorVariantSchema,
  updateCustomVariantTypeSchema,
  updateSizeVariantSchema,
} from "../_lib/validations"

interface VariantFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: VariantWithCategory | null
  onSuccess?: () => void
  dictionary: DictionaryType["adminDashboard"]["variants"]
}

export function VariantFormDialog({
  open,
  onOpenChange,
  variant,
  onSuccess,
  dictionary,
}: VariantFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<VariantCategory>(
    variant?.category || VariantCategory.COLOR
  )

  const isEditing = !!variant
  const { formDialog, table } = dictionary

  const colorForm = useForm<CreateColorVariantInput | UpdateColorVariantInput>({
    resolver: zodResolver(
      isEditing ? updateColorVariantSchema : createColorVariantSchema
    ),
    defaultValues: {
      name: "",
      hexCode: "",
    },
  })

  const sizeForm = useForm<CreateSizeVariantInput | UpdateSizeVariantInput>({
    resolver: zodResolver(
      isEditing ? updateSizeVariantSchema : createSizeVariantSchema
    ),
    defaultValues: {
      name: "",
      sortOrder: 1,
    },
  })

  const customForm = useForm<
    CreateCustomVariantTypeInput | UpdateCustomVariantTypeInput
  >({
    resolver: zodResolver(
      isEditing ? updateCustomVariantTypeSchema : createCustomVariantTypeSchema
    ),
    defaultValues: {
      name: "",
    },
  })

  useEffect(() => {
    if (open) {
      if (variant) {
        setSelectedCategory(variant.category)

        if (variant.category === VariantCategory.COLOR) {
          colorForm.reset({
            ...(isEditing && { id: variant.id }),
            name: variant.name,
            hexCode: variant.hexCode || "",
          } as any)
        } else if (variant.category === VariantCategory.SIZE) {
          sizeForm.reset({
            ...(isEditing && { id: variant.id }),
            name: variant.name,
            sortOrder: variant.sortOrder || 1,
          } as any)
        } else if (variant.category === VariantCategory.CUSTOM) {
          customForm.reset({
            ...(isEditing && { id: variant.id }),
            name: variant.name,
          } as any)
        }
      } else {
        setSelectedCategory(VariantCategory.COLOR)
        colorForm.reset({ name: "", hexCode: "" })
        sizeForm.reset({ name: "", sortOrder: 1 })
        customForm.reset({ name: "" })
      }
    }
  }, [open, variant, isEditing, colorForm, sizeForm, customForm])

  const onSubmit = async (data: any) => {
    setIsLoading(true)

    try {
      let result

      if (selectedCategory === VariantCategory.COLOR) {
        result = isEditing
          ? await updateColorVariant(data)
          : await createColorVariant(data)
      } else if (selectedCategory === VariantCategory.SIZE) {
        result = isEditing
          ? await updateSizeVariant(data)
          : await createSizeVariant(data)
      } else if (selectedCategory === VariantCategory.CUSTOM) {
        result = isEditing
          ? await updateCustomVariantType(data)
          : await createCustomVariantType(data)
      }

      if (result?.success) {
        toast.success(
          isEditing
            ? formDialog.toasts.updatedSuccess
            : formDialog.toasts.createdSuccess
        )
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(result?.error?.message || formDialog.toasts.error)
      }
    } catch (_error) {
      toast.error(formDialog.toasts.error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? formDialog.editTitle : formDialog.createTitle}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? formDialog.editDescription
              : formDialog.createDescription}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!isEditing && (
            <div className="space-y-2">
              <label className="text-sm font-medium">
                {formDialog.categoryLabel}
              </label>
              <Select
                value={selectedCategory}
                onValueChange={(value) =>
                  setSelectedCategory(value as VariantCategory)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder={formDialog.categoryPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={VariantCategory.COLOR}>
                    {table.categories.COLOR}
                  </SelectItem>
                  <SelectItem value={VariantCategory.SIZE}>
                    {table.categories.SIZE}
                  </SelectItem>
                  <SelectItem value={VariantCategory.CUSTOM}>
                    {table.categories.CUSTOM}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedCategory === VariantCategory.COLOR && (
            <Form {...colorForm}>
              <form
                onSubmit={colorForm.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={colorForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{formDialog.nameLabel}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={formDialog.namePlaceholders.color}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={colorForm.control}
                  name="hexCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{formDialog.colorLabel}</FormLabel>
                      <FormControl>
                        <ColorPicker
                          value={field.value}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isLoading}
                  >
                    {formDialog.cancel}
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading
                      ? formDialog.saving
                      : isEditing
                        ? formDialog.update
                        : formDialog.create}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}

          {selectedCategory === VariantCategory.SIZE && (
            <Form {...sizeForm}>
              <form
                onSubmit={sizeForm.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={sizeForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{formDialog.nameLabel}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={formDialog.namePlaceholders.size}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={sizeForm.control}
                  name="sortOrder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{formDialog.sortOrderLabel}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="1"
                          {...field}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value ? parseInt(e.target.value) : 1
                            )
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isLoading}
                  >
                    {formDialog.cancel}
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading
                      ? formDialog.saving
                      : isEditing
                        ? formDialog.update
                        : formDialog.create}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}

          {selectedCategory === VariantCategory.CUSTOM && (
            <Form {...customForm}>
              <form
                onSubmit={customForm.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={customForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{formDialog.nameLabel}</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={formDialog.namePlaceholders.custom}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isLoading}
                  >
                    {formDialog.cancel}
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading
                      ? formDialog.saving
                      : isEditing
                        ? formDialog.update
                        : formDialog.create}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
