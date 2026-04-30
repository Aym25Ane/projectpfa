import { unstable_noStore as noStore } from "next/cache"

import type {
  ProductVariantWithDetails,
  VariantCommandItem,
  VariantOptions,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

import { productVariantsSearchSchema, variantSearchSchema } from "./validations"

type ProductVariantType = "color-size" | "custom" | "none"

function getVariantTypeWhere(variantType: ProductVariantType) {
  if (variantType === "color-size") {
    return { AND: [{ colorId: { not: null } }, { sizeId: { not: null } }] }
  }

  if (variantType === "custom") {
    return {
      AND: [{ customTypeId: { not: null } }, { customValue: { not: null } }],
    }
  }

  return {
    AND: [
      { colorId: null },
      { sizeId: null },
      { customTypeId: null },
      { customValue: null },
    ],
  }
}

// Get product variants with pagination and filtering
export async function getProductVariants(input: any) {
  await requirePermission("variants:view")

  return await unstable_cache(
    async () => {
      try {
        const {
          page,
          perPage,
          search,
          variantType,
          colorId,
          sizeId,
          customTypeId,
          sort,
          createdAt,
        } = productVariantsSearchSchema.parse(input)

        const offset = (page - 1) * perPage

        // Build where clause
        const filters: any[] = []

        if (search) {
          filters.push({
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
              { color: { name: { contains: search, mode: "insensitive" } } },
              { size: { name: { contains: search, mode: "insensitive" } } },
              {
                customType: { name: { contains: search, mode: "insensitive" } },
              },
              { customValue: { contains: search, mode: "insensitive" } },
            ],
          })
        }

        if (variantType?.length) {
          filters.push({
            OR: variantType.map((type) => getVariantTypeWhere(type)),
          })
        }

        const where: any = filters.length ? { AND: filters } : {}

        if (colorId) {
          where.colorId = colorId
        }

        if (sizeId) {
          where.sizeId = sizeId
        }

        if (customTypeId) {
          where.customTypeId = customTypeId
        }

        if (createdAt && (createdAt[0] || createdAt[1])) {
          where.createdAt = {}
          if (createdAt[0]) where.createdAt.gte = createdAt[0]
          if (createdAt[1]) where.createdAt.lte = createdAt[1]
        }

        // Build orderBy clause
        const orderBy: any = []
        if (sort && sort.length > 0) {
          for (const { field, direction } of sort) {
            if (field === "color") {
              orderBy.push({ color: { name: direction } })
            } else if (field === "size") {
              orderBy.push({ size: { name: direction } })
            } else if (field === "customType") {
              orderBy.push({ customType: { name: direction } })
            } else if (field === "usageCount") {
              orderBy.push({ productAssignments: { _count: direction } })
            } else {
              orderBy.push({ [field]: direction })
            }
          }
        } else {
          orderBy.push({ createdAt: "desc" })
        }

        // Get data with pagination
        const [data, totalCount] = await Promise.all([
          db.productVariant.findMany({
            where,
            include: {
              color: true,
              size: true,
              customType: true,
              _count: {
                select: {
                  productAssignments: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: perPage,
          }),
          db.productVariant.count({ where }),
        ])

        const pageCount = Math.ceil(totalCount / perPage)

        return {
          data: data as ProductVariantWithDetails[],
          pageCount,
          totalCount,
        }
      } catch (_error) {
        console.error("Error fetching product variants:", _error)
        return {
          data: [],
          pageCount: 0,
          totalCount: 0,
        }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["product-variants"],
    }
  )()
}

export async function getProductVariantTypeCounts() {
  await requirePermission("variants:view")

  return await unstable_cache(
    async () => {
      try {
        const [colorSize, custom, none] = await Promise.all([
          db.productVariant.count({ where: getVariantTypeWhere("color-size") }),
          db.productVariant.count({ where: getVariantTypeWhere("custom") }),
          db.productVariant.count({ where: getVariantTypeWhere("none") }),
        ])

        return {
          "color-size": colorSize,
          custom,
          none,
        }
      } catch (_error) {
        console.error("Error fetching product variant type counts:", _error)
        return {
          "color-size": 0,
          custom: 0,
          none: 0,
        }
      }
    },
    ["product-variant-type-counts"],
    {
      revalidate: 1,
      tags: ["product-variants"],
    }
  )()
}

// Get variant options for dropdowns (no caching to ensure latest data locally)
export async function getVariantOptions(): Promise<VariantOptions> {
  await requirePermission("variants:view")

  noStore()

  try {
    const [colors, sizes, customTypes] = await Promise.all([
      db.colorVariant.findMany({
        orderBy: { name: "asc" },
      }),
      db.sizeVariant.findMany({
        orderBy: { sortOrder: "asc" },
      }),
      db.customVariantType.findMany({
        orderBy: { name: "asc" },
      }),
    ])

    return {
      colors,
      sizes,
      customTypes,
    }
  } catch (_error) {
    console.error("Error fetching variant options:", _error)
    return {
      colors: [],
      sizes: [],
      customTypes: [],
    }
  }
}

// Get single product variant
export async function getProductVariant(id: number) {
  await requirePermission("variants:view")

  try {
    const variant = await db.productVariant.findUnique({
      where: { id },
      include: {
        color: true,
        size: true,
        customType: true,
        _count: {
          select: {
            productAssignments: true,
          },
        },
      },
    })

    return variant as ProductVariantWithDetails | null
  } catch (_error) {
    console.error("Error fetching product variant:", _error)
    return null
  }
}

// Get variant command items for command palette (for use in product creation)
export async function getVariantCommandItems(
  search?: string
): Promise<VariantCommandItem[]> {
  await requirePermission("variants:view")

  try {
    const where: any = {}

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { color: { name: { contains: search, mode: "insensitive" } } },
        { size: { name: { contains: search, mode: "insensitive" } } },
        { customType: { name: { contains: search, mode: "insensitive" } } },
        { customValue: { contains: search, mode: "insensitive" } },
      ]
    }

    const variants = await db.productVariant.findMany({
      where,
      include: {
        color: true,
        size: true,
        customType: true,
      },
      orderBy: [{ name: "asc" }, { createdAt: "desc" }],
      take: 20,
    })

    return variants.map((variant: any) => {
      let description = ""
      let type: "color-size" | "custom" | "none" = "none"

      if (variant.color || variant.size) {
        type = "color-size"
        const parts = []
        if (variant.color) parts.push(variant.color.name)
        if (variant.size) parts.push(variant.size.name)
        description = parts.join(" - ")
      } else if (variant.customType && variant.customValue) {
        type = "custom"
        description = `${variant.customType.name}: ${variant.customValue}`
      } else {
        description = "No variant"
      }

      return {
        id: variant.id,
        name: variant.name,
        sku: variant.sku,
        description,
        type,
        colorName: variant.color?.name,
        sizeName: variant.size?.name,
        customTypeName: variant.customType?.name,
        customValue: variant.customValue || undefined,
      }
    })
  } catch (_error) {
    console.error("Error fetching variant command items:", _error)
    return []
  }
}

// Check if SKU exists
export async function checkSkuExists(sku: string, excludeId?: number) {
  await requirePermission("variants:view")

  try {
    const where: any = { sku }

    if (excludeId) {
      where.id = { not: excludeId }
    }

    const variant = await db.productVariant.findFirst({
      where,
      select: { id: true },
    })

    return !!variant
  } catch (_error) {
    console.error("Error checking SKU existence:", _error)
    return false
  }
}

// Get variants for specific filters (used in product creation)
export async function getVariantsForSelection(
  input: Record<string, string | string[] | undefined>
) {
  await requirePermission("variants:view")

  try {
    const { search, colorId, sizeId, customTypeId, limit } =
      variantSearchSchema.parse(input)

    // Build where clause
    const where: any = {}

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { color: { name: { contains: search, mode: "insensitive" } } },
        { size: { name: { contains: search, mode: "insensitive" } } },
        { customType: { name: { contains: search, mode: "insensitive" } } },
        { customValue: { contains: search, mode: "insensitive" } },
      ]
    }

    if (colorId) {
      where.colorId = colorId
    }

    if (sizeId) {
      where.sizeId = sizeId
    }

    if (customTypeId) {
      where.customTypeId = customTypeId
    }

    const data = await db.productVariant.findMany({
      where,
      include: {
        color: true,
        size: true,
        customType: true,
        _count: {
          select: {
            productAssignments: true,
          },
        },
      },
      orderBy: [{ name: "asc" }, { createdAt: "desc" }],
      take: limit,
    })

    return data as ProductVariantWithDetails[]
  } catch (_error) {
    console.error("Error fetching variants for selection:", _error)
    return []
  }
}
