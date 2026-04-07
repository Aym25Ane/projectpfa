import type {
  ColorVariant,
  CustomVariantType,
  SizeVariant,
} from "@prisma/client"

// Base variant types from Prisma
export type ColorVariantType = ColorVariant
export type SizeVariantType = SizeVariant
export type CustomVariantTypeType = CustomVariantType

// Variant category enum
export enum VariantCategory {
  COLOR = "COLOR",
  SIZE = "SIZE",
  CUSTOM = "CUSTOM",
}

// Union type for all variant types
export type VariantType =
  | ColorVariantType
  | SizeVariantType
  | CustomVariantTypeType

// Extended variant with category info for display
export interface VariantWithCategory {
  id: number
  name: string
  category: VariantCategory
  hexCode?: string // For colors
  sortOrder?: number // For sizes
  createdAt: Date
  updatedAt: Date
  _count?: {
    productVariants: number
  }
}

// For creating new variants
export interface CreateColorVariantData {
  name: string
  hexCode?: string
}

export interface CreateSizeVariantData {
  name: string
  sortOrder: number
}

export interface CreateCustomVariantTypeData {
  name: string
}

// For updating existing variants
export interface UpdateColorVariantData {
  id: number
  name: string
  hexCode?: string
}

export interface UpdateSizeVariantData {
  id: number
  name: string
  sortOrder: number
}

export interface UpdateCustomVariantTypeData {
  id: number
  name: string
}

// Union types for forms
export type CreateVariantData =
  | CreateColorVariantData
  | CreateSizeVariantData
  | CreateCustomVariantTypeData
export type UpdateVariantData =
  | UpdateColorVariantData
  | UpdateSizeVariantData
  | UpdateCustomVariantTypeData

// For data table filters
export interface VariantFilters {
  search?: string
  category?: VariantCategory
  createdAt?: [Date | undefined, Date | undefined]
}

// For data table sorting
export interface VariantSort {
  field: string
  direction: "asc" | "desc"
}

// API response types
export interface VariantsResponse {
  data: VariantWithCategory[]
  totalCount: number
  pageCount: number
}

// Form types
export interface VariantFormData {
  category: VariantCategory
  name: string
  hexCode?: string
  sortOrder?: number
}
