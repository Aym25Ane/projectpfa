"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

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
import { createCategorySchema, updateCategorySchema } from "../_lib/validations"

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category?: CategoryWithProductCount | null
  onSuccess?: () => void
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

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSuccess,
}: CategoryFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = !!category

  const form = useForm<CreateCategoryInput | UpdateCategoryInput>({
    resolver: zodResolver(
      isEditing ? updateCategorySchema : createCategorySchema
    ),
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
          isEditing
            ? "Category updated successfully"
            : "Category created successfully"
        )
        onOpenChange(false)
        form.reset()
        onSuccess?.()
      } else {
        toast.error(result.error || "Something went wrong")
      }
    } catch (error) {
      toast.error("Something went wrong")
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
            {isEditing ? "Edit Category" : "Create Category"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the category information below."
              : "Create a new category for organizing your products."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter category name"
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
                  <FormLabel>Slug</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="category-slug"
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormDescription>
                    URL-friendly version of the name. Only lowercase letters,
                    numbers, and hyphens.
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
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter category description (optional)"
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
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? isEditing
                    ? "Updating..."
                    : "Creating..."
                  : isEditing
                    ? "Update Category"
                    : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
