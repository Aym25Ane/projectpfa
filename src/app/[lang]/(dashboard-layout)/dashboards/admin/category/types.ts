import type { Category } from "@prisma/client"

// Base category type from Prisma
export type CategoryType = Category

// For creating new categories
export interface CreateCategoryData {
  name: string
  slug: string
  description?: string
}

// For updating existing categories
export interface UpdateCategoryData {
  id: number
  name: string
  slug: string
  description?: string
}

// Extended category with product count for display
export interface CategoryWithProductCount extends Category {
  _count: {
    products: number
  }
}

// For data table filters
export interface CategoryFilters {
  search?: string
  createdAt?: [Date | undefined, Date | undefined]
}

// For data table sorting
export interface CategorySort {
  field: keyof Category
  direction: "asc" | "desc"
}

// API response types
export interface CategoriesResponse {
  data: CategoryWithProductCount[]
  totalCount: number
  pageCount: number
}
