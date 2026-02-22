import { cache } from "react"

import type { CategoriesResponse, CategoryWithProductCount } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { categoriesSearchSchema } from "./validations"

// Base include for category with product count
const categoryInclude = {
  _count: {
    select: { products: true },
  },
} as const

// Build where clause helper
function buildWhereClause(
  search?: string,
  createdAt?: [Date | undefined, Date | undefined]
) {
  const where: any = {}

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ]
  }

  if (createdAt && (createdAt[0] || createdAt[1])) {
    where.createdAt = {}
    if (createdAt[0]) where.createdAt.gte = createdAt[0]
    if (createdAt[1]) where.createdAt.lte = createdAt[1]
  }

  return where
}

// Get all categories with search and pagination
export const getCategories = cache(
  async (
    searchParams: Record<string, string | string[] | undefined>
  ): Promise<CategoriesResponse> => {
    await requirePermission("categories:view")

    try {
      const { search, page, limit, sort, createdAt } =
        categoriesSearchSchema.parse(searchParams)
      const offset = (page - 1) * limit
      const where = buildWhereClause(search, createdAt)
      const orderBy = sort.map((s: any) => ({ [s.field]: s.direction }))

      const [categories, totalCount] = await Promise.all([
        db.category.findMany({
          where,
          include: categoryInclude,
          orderBy,
          skip: offset,
          take: limit,
        }),
        db.category.count({ where }),
      ])

      return {
        data: categories as CategoryWithProductCount[],
        totalCount,
        pageCount: Math.ceil(totalCount / limit),
      }
    } catch (error) {
      console.error("Error fetching categories:", error)
      return { data: [], totalCount: 0, pageCount: 0 }
    }
  }
)

// Get single category by ID
export const getCategoryById = cache(async (id: number) => {
  await requirePermission("categories:view")

  try {
    return (await db.category.findUnique({
      where: { id },
      include: categoryInclude,
    })) as CategoryWithProductCount | null
  } catch (error) {
    console.error("Error fetching category:", error)
    return null
  }
})

// Get categories for dropdown/select
export const getCategoriesForSelect = cache(async () => {
  await requirePermission("categories:view")

  try {
    return await db.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    })
  } catch (error) {
    console.error("Error fetching categories for select:", error)
    return []
  }
})
