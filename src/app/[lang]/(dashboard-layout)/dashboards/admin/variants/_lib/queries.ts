import { cache } from "react"
import { db } from "@/lib/prisma"
import { variantsSearchSchema } from "./validations"
import { VariantCategory } from "../types"
import type { 
  VariantWithCategory, 
  VariantsResponse 
} from "../types"

// Base include for variants with product count
const variantInclude = {
  _count: {
    select: { productVariants: true },
  },
} as const

// Build where clause helper
function buildWhereClause(search?: string, category?: VariantCategory, createdAt?: [Date | undefined, Date | undefined]) {
  const where: any = {}

  if (search) {
    where.name = { contains: search, mode: "insensitive" }
  }

  if (createdAt && (createdAt[0] || createdAt[1])) {
    where.createdAt = {}
    if (createdAt[0]) where.createdAt.gte = createdAt[0]
    if (createdAt[1]) where.createdAt.lte = createdAt[1]
  }

  return where
}

// Transform variants to unified format
function transformVariantToUnified(variant: any, category: VariantCategory): VariantWithCategory {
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

// Get all variants with search and pagination
export const getVariants = cache(
  async (searchParams: Record<string, string | string[] | undefined>): Promise<VariantsResponse> => {
    try {
      const { search, page, limit, sort, category, createdAt } = variantsSearchSchema.parse(searchParams)
      const offset = (page - 1) * limit
      const orderBy = sort.map((s: any) => ({ [s.field]: s.direction }))

      let allVariants: VariantWithCategory[] = []
      let totalCount = 0

      // If category filter is specified, only fetch that category
      if (category) {
        const where = buildWhereClause(search, category, createdAt)
        
        if (category === VariantCategory.COLOR) {
          const [colors, count] = await Promise.all([
            db.colorVariant.findMany({
              where,
              include: variantInclude,
              orderBy,
              skip: offset,
              take: limit,
            }),
            db.colorVariant.count({ where }),
          ])
          allVariants = colors.map(v => transformVariantToUnified(v, VariantCategory.COLOR))
          totalCount = count
        } else if (category === VariantCategory.SIZE) {
          const [sizes, count] = await Promise.all([
            db.sizeVariant.findMany({
              where,
              include: variantInclude,
              orderBy,
              skip: offset,
              take: limit,
            }),
            db.sizeVariant.count({ where }),
          ])
          allVariants = sizes.map(v => transformVariantToUnified(v, VariantCategory.SIZE))
          totalCount = count
        } else if (category === VariantCategory.CUSTOM) {
          const [customs, count] = await Promise.all([
            db.customVariantType.findMany({
              where,
              include: variantInclude,
              orderBy,
              skip: offset,
              take: limit,
            }),
            db.customVariantType.count({ where }),
          ])
          allVariants = customs.map(v => transformVariantToUnified(v, VariantCategory.CUSTOM))
          totalCount = count
        }
      } else {
        // Fetch all categories and combine
        const where = buildWhereClause(search, undefined, createdAt)
        
        const [colors, sizes, customs, colorCount, sizeCount, customCount] = await Promise.all([
          db.colorVariant.findMany({
            where,
            include: variantInclude,
            orderBy,
          }),
          db.sizeVariant.findMany({
            where,
            include: variantInclude,
            orderBy,
          }),
          db.customVariantType.findMany({
            where,
            include: variantInclude,
            orderBy,
          }),
          db.colorVariant.count({ where }),
          db.sizeVariant.count({ where }),
          db.customVariantType.count({ where }),
        ])

        // Transform and combine all variants
        const transformedColors = colors.map(v => transformVariantToUnified(v, VariantCategory.COLOR))
        const transformedSizes = sizes.map(v => transformVariantToUnified(v, VariantCategory.SIZE))
        const transformedCustoms = customs.map(v => transformVariantToUnified(v, VariantCategory.CUSTOM))

        allVariants = [...transformedColors, ...transformedSizes, ...transformedCustoms]
        totalCount = colorCount + sizeCount + customCount

        // Apply pagination manually for combined results
        allVariants = allVariants.slice(offset, offset + limit)
      }

      return {
        data: allVariants,
        totalCount,
        pageCount: Math.ceil(totalCount / limit),
      }
    } catch (error) {
      console.error("Error fetching variants:", error)
      return { data: [], totalCount: 0, pageCount: 0 }
    }
  }
)

// Get single variant by ID and category
export const getVariantById = cache(async (id: number, category: VariantCategory) => {
  try {
    let variant: any = null

    if (category === VariantCategory.COLOR) {
      variant = await db.colorVariant.findUnique({
        where: { id },
        include: variantInclude,
      })
    } else if (category === VariantCategory.SIZE) {
      variant = await db.sizeVariant.findUnique({
        where: { id },
        include: variantInclude,
      })
    } else if (category === VariantCategory.CUSTOM) {
      variant = await db.customVariantType.findUnique({
        where: { id },
        include: variantInclude,
      })
    }

    return variant ? transformVariantToUnified(variant, category) : null
  } catch (error) {
    console.error("Error fetching variant:", error)
    return null
  }
})

// Get variants for dropdown/select by category
export const getVariantsByCategory = cache(async (category: VariantCategory) => {
  try {
    let variants: any[] = []

    if (category === VariantCategory.COLOR) {
      variants = await db.colorVariant.findMany({
        select: { id: true, name: true, hexCode: true },
        orderBy: { name: "asc" },
      })
    } else if (category === VariantCategory.SIZE) {
      variants = await db.sizeVariant.findMany({
        select: { id: true, name: true, sortOrder: true },
        orderBy: { sortOrder: "asc" },
      })
    } else if (category === VariantCategory.CUSTOM) {
      variants = await db.customVariantType.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    }

    return variants
  } catch (error) {
    console.error("Error fetching variants by category:", error)
    return []
  }
})

// Get next sort order for sizes
export const getNextSizeVariantSortOrder = cache(async () => {
  try {
    const lastSize = await db.sizeVariant.findFirst({
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    })
    return (lastSize?.sortOrder || 0) + 1
  } catch (error) {
    console.error("Error getting next sort order:", error)
    return 1
  }
})
