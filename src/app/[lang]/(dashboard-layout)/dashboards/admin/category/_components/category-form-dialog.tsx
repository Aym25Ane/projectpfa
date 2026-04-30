"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import type { DictionaryType } from "@/lib/get-dictionary"
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "../_lib/validations"
import type { CategoryWithProductCount } from "../types"

import { Button } from "@/components/ui/button"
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { createCategory, updateCategory } from "../_lib/actions"

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: CategoryWithProductCount | null
  onSuccess?: () => void
  dictionary: DictionaryType["adminDashboard"]["categories"]
}

// Helper function to generate slug from name
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // Remove special characters
    .replace(/[\s_-]+/g, "-") // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, "") // Remove leading/trailing hyphens
}

function createCategoryFormSchema(
  validation: DictionaryType["adminDashboard"]["categories"]["validation"]
) {
  return z.object({
    name: z
      .string()
      .min(1, validation.nameRequired)
      .max(100, validation.nameMax)
      .refine((val) => val.trim().length > 0, validation.nameEmpty),
    slug: z
      .string()
      .min(1, validation.slugRequired)
      .max(100, validation.slugMax)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, validation.slugFormat)
      .refine((val) => val.trim().length > 0, validation.slugEmpty),
    description: z
      .string()
      .max(500, validation.descriptionMax)
      .optional()
      .nullable()
      .transform((val) => val || undefined),
  })
}

function getActionErrorMessage(
  error: string | undefined,
  dictionary: DictionaryType["adminDashboard"]["categories"]
) {
  if (!error) {
    return dictionary.toasts.somethingWentWrong
  }

  const errorMap: Record<string, string> = {
    "A category with this slug already exists": dictionary.errors.slugExists,
    "Category not found": dictionary.errors.notFound,
    "Failed to create category": dictionary.errors.createFailed,
    "Failed to update category": dictionary.errors.updateFailed,
  }

  return errorMap[error] ?? error
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSuccess,
  dictionary,
}: CategoryFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = !!category
  const categorySchema = createCategoryFormSchema(dictionary.validation)
  const formSchema = isEditing
    ? categorySchema.extend({
        id: z.number().positive(dictionary.validation.invalidCategoryId),
      })
    : categorySchema

  const form = useForm<CreateCategoryInput | UpdateCategoryInput>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      ...(isEditing &&
        category && {
          id: category.id,
          name: category.name,
          slug: category.slug,
          description: category.description || "",
        }),
    },
  })

  // Reset form when dialog opens/closes or category changes
  useEffect(() => {
    if (open) {
      if (isEditing && category) {
        form.reset({
          id: category.id,
          name: category.name,
          slug: category.slug,
          description: category.description || "",
        })
      } else {
        form.reset({
          name: "",
          slug: "",
          description: "",
        })
      }
    }
  }, [open, category, isEditing, form])

  // Auto-generate slug from name (only when creating)
  const nameValue = form.watch("name")
  useEffect(() => {
    if (!isEditing && nameValue) {
      const slug = generateSlug(nameValue)
      form.setValue("slug", slug, { shouldValidate: false })
    }
  }, [nameValue, isEditing, form])

  async function onSubmit(data: CreateCategoryInput | UpdateCategoryInput) {
    setIsLoading(true)

    try {
      const result = isEditing
        ? await updateCategory(data as UpdateCategoryInput)
        : await createCategory(data as CreateCategoryInput)

      if (result.success) {
        toast.success(
          isEditing ? dictionary.toasts.updated : dictionary.toasts.created
        )
        onOpenChange(false)
        form.reset()
        onSuccess?.()
      } else {
        toast.error(getActionErrorMessage(result.error, dictionary))
      }
    } catch (error) {
      toast.error(dictionary.toasts.somethingWentWrong)
      console.error("Category form submission error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? dictionary.form.editTitle
              : dictionary.form.createTitle}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? dictionary.form.editDescription
              : dictionary.form.createDescription}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{dictionary.form.nameLabel}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={dictionary.form.namePlaceholder}
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{dictionary.form.slugLabel}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={dictionary.form.slugPlaceholder}
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormDescription>
                    {dictionary.form.slugDescription}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{dictionary.form.descriptionLabel}</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={dictionary.form.descriptionPlaceholder}
                      className="resize-none"
                      rows={3}
                      {...field}
                      disabled={isLoading}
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
                {dictionary.actions.cancel}
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? isEditing
                    ? dictionary.actions.updating
                    : dictionary.actions.creating
                  : isEditing
                    ? dictionary.actions.updateCategory
                    : dictionary.actions.createCategory}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
