"use server"

import type { VariantWithCategory } from "../types"
import type { GetVariantsSchema } from "./validations"
import { VariantCategory } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings like "COLOR,SIZE"
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

// Base include for variants with product count
const variantInclude = {
  _count: {
    select: { productVariants: true },
  },
} as const

// Transform variants to unified format
function transformVariantToUnified(
  variant: any,
  category: VariantCategory
): VariantWithCategory {
  return {
    id: variant.id,
    name: variant.name,
    category,
    hexCode: variant.hexCode,
    sortOrder: variant.sortOrder,
    createdAt: variant.createdAt,
    updatedAt: variant.updatedAt,
    _count: variant._count,
  }
}

export async function getVariants(input: GetVariantsSchema) {
  await requirePermission("variants:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        const where: any = {}
        const filters: any[] = []

        // Apply basic filters
        if (input.name) {
          filters.push({
            name: {
              contains: input.name,
              mode: "insensitive" as const,
            },
          })
        }

        // Combined search for name
        if (input.search) {
          filters.push({
            name: {
              contains: input.search,
              mode: "insensitive" as const,
            },
          })
        }

        // Date range filter
        if (input.createdAt && input.createdAt.length > 0) {
          const dateFilter: any = {}

          // Handle start date
          if (input.createdAt[0]) {
            const startDate = new Date(parseInt(input.createdAt[0]))

            if (!isNaN(startDate.getTime())) {
              startDate.setHours(0, 0, 0, 0)
              dateFilter.gte = startDate
            }
          }

          // Handle end date
          if (input.createdAt[1]) {
            const endDate = new Date(parseInt(input.createdAt[1]))

            if (!isNaN(endDate.getTime())) {
              endDate.setHours(23, 59, 59, 999)
              dateFilter.lte = endDate
            }
          }

          if (Object.keys(dateFilter).length > 0) {
            filters.push({ createdAt: dateFilter })
          }
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        // Build orderBy exactly like products
        const orderBy: any[] = []
        if (input.sort && input.sort.length > 0) {
          const sortItems = Array.isArray(input.sort)
            ? input.sort
            : [input.sort]
          for (const sortItem of sortItems) {
            // Parse sort string format: "columnId.desc" or "columnId.asc"
            const [id, direction] = sortItem.split(".")

            // Skip if id is empty or undefined
            if (!id || id.trim() === "") {
              continue
            }

            const desc = direction === "desc"

            if (id === "category") {
              // For category sorting, we'll sort by name within each category
              orderBy.push({
                name: desc ? "desc" : "asc",
              })
            } else if (id === "search") {
              // For search column, sort by name
              orderBy.push({
                name: desc ? "desc" : "asc",
              })
            } else {
              orderBy.push({
                [id]: desc ? "desc" : "asc",
              })
            }
          }
        }

        // If no valid sorts were found, use default
        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        let allVariants: VariantWithCategory[] = []
        let totalCount = 0

        // Handle category filtering
        const categoryValues = input.category
          ? parseFilterValue(input.category)
          : []
        const shouldFilterByCategory = categoryValues.length > 0

        // Determine which categories to fetch
        const categoriesToFetch = shouldFilterByCategory
          ? categoryValues
              .map((c) => c.toUpperCase() as VariantCategory)
              .filter((c) => Object.values(VariantCategory).includes(c))
          : [
              VariantCategory.COLOR,
              VariantCategory.SIZE,
              VariantCategory.CUSTOM,
            ]

        if (categoriesToFetch.length === 0) {
          return { data: [], pageCount: 0 }
        }

        // Fetch data for each category
        const promises: Promise<any>[] = []
        const countPromises: Promise<number>[] = []

        if (categoriesToFetch.includes(VariantCategory.COLOR)) {
          promises.push(
            db.colorVariant.findMany({
              where,
              include: variantInclude,
              orderBy,
            })
          )
          countPromises.push(db.colorVariant.count({ where }))
        } else {
          promises.push(Promise.resolve([]))
          countPromises.push(Promise.resolve(0))
        }

        if (categoriesToFetch.includes(VariantCategory.SIZE)) {
          promises.push(
            db.sizeVariant.findMany({
              where,
              include: variantInclude,
              orderBy,
            })
          )
          countPromises.push(db.sizeVariant.count({ where }))
        } else {
          promises.push(Promise.resolve([]))
          countPromises.push(Promise.resolve(0))
        }

        if (categoriesToFetch.includes(VariantCategory.CUSTOM)) {
          promises.push(
            db.customVariantType.findMany({
              where,
              include: variantInclude,
              orderBy,
            })
          )
          countPromises.push(db.customVariantType.count({ where }))
        } else {
          promises.push(Promise.resolve([]))
          countPromises.push(Promise.resolve(0))
        }

        const [colors, sizes, customs, colorCount, sizeCount, customCount] =
          await Promise.all([...promises, ...countPromises])

        // Transform and combine variants
        const transformedColors = (colors as any[]).map((v) =>
          transformVariantToUnified(v, VariantCategory.COLOR)
        )
        const transformedSizes = (sizes as any[]).map((v) =>
          transformVariantToUnified(v, VariantCategory.SIZE)
        )
        const transformedCustoms = (customs as any[]).map((v) =>
          transformVariantToUnified(v, VariantCategory.CUSTOM)
        )

        allVariants = [
          ...transformedColors,
          ...transformedSizes,
          ...transformedCustoms,
        ]
        totalCount =
          (colorCount as number) +
          (sizeCount as number) +
          (customCount as number)

        // Apply sorting to combined results if needed
        if (input.sort && input.sort.length > 0) {
          const sortItem = input.sort[0]
          const [field, direction] = sortItem.split(".")
          const desc = direction === "desc"

          if (field === "category") {
            allVariants.sort((a, b) => {
              const aVal = a.category
              const bVal = b.category
              return desc ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal)
            })
          } else if (field === "name" || field === "search") {
            allVariants.sort((a, b) => {
              const aVal = a.name?.toLowerCase() || ""
              const bVal = b.name?.toLowerCase() || ""
              return desc ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal)
            })
          } else if (field === "createdAt" || field === "updatedAt") {
            allVariants.sort((a, b) => {
              const aVal = new Date(
                a[field as keyof VariantWithCategory] as string
              ).getTime()
              const bVal = new Date(
                b[field as keyof VariantWithCategory] as string
              ).getTime()
              return desc ? bVal - aVal : aVal - bVal
            })
          }
        }

        // Apply pagination manually for combined results
        const paginatedVariants = allVariants.slice(
          offset,
          offset + input.perPage
        )

        const pageCount = Math.ceil(totalCount / input.perPage)
        return { data: paginatedVariants, pageCount, totalCount }
      } catch (error) {
        console.error("Error fetching variants:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1, // Same as products for immediate updates
      tags: ["variants"],
    }
  )()
}

// Get variant category counts for filtering
const getVariantCategoryCountsCached = unstable_cache(
  async (): Promise<Record<string, number>> => {
    try {
      const [colorCount, sizeCount, customCount] = await Promise.all([
        db.colorVariant.count(),
        db.sizeVariant.count(),
        db.customVariantType.count(),
      ])

      return {
        COLOR: colorCount,
        SIZE: sizeCount,
        CUSTOM: customCount,
      }
    } catch (error) {
      console.error("Error getting variant category counts:", error)
      return {}
    }
  },
  ["variant-category-counts"],
  {
    revalidate: 300, // 5 minutes
    tags: ["variants"],
  }
)

export async function getVariantCategoryCounts(): Promise<
  Record<string, number>
> {
  await requirePermission("variants:view")
  return getVariantCategoryCountsCached()
}
