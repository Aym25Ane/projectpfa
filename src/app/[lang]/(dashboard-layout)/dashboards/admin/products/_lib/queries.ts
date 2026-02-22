"use server"

import type { ProductWithRelations } from "../types"
import type { GetProductsSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings like "DRAFT,AVAILABLE"
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getProducts(input: GetProductsSchema) {
  await requirePermission("products:view")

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

        if (input.code) {
          filters.push({
            code: {
              contains: input.code,
              mode: "insensitive" as const,
            },
          })
        }

        // Combined search for name, code, and description
        if (input.search) {
          filters.push({
            OR: [
              {
                name: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                code: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                description: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Status filter
        if (input.status) {
          const statusValues = parseFilterValue(input.status)
          if (statusValues.length > 0) {
            filters.push({
              status: {
                in: statusValues,
              },
            })
          }
        }

        // Category filter
        if (input.category) {
          const categoryValues = parseFilterValue(input.category)
          if (categoryValues.length > 0) {
            filters.push({
              category: {
                name: {
                  in: categoryValues,
                },
              },
            })
          }
        }

        // Variant type filter
        if (input.variantType) {
          const variantTypeValues = parseFilterValue(input.variantType)
          if (variantTypeValues.length > 0) {
            filters.push({
              variantType: {
                in: variantTypeValues,
              },
            })
          }
        }

        // Minimum seller type filter
        if (input.minimumSellerType) {
          const sellerTypeValues = parseFilterValue(input.minimumSellerType)
          if (sellerTypeValues.length > 0) {
            filters.push({
              minimumSellerType: {
                in: sellerTypeValues,
              },
            })
          }
        }

        // Public/Private filter
        if (input.isPublic !== undefined) {
          const publicValues = parseFilterValue(input.isPublic)
          if (publicValues.length > 0) {
            if (publicValues.length === 1) {
              // Single value - direct boolean comparison
              filters.push({
                isPublic: publicValues[0] === "true",
              })
            } else {
              // Multiple values - use OR condition
              const booleanValues = publicValues.map((val) => val === "true")
              if (
                booleanValues.includes(true) &&
                booleanValues.includes(false)
              ) {
                // Both true and false selected - no filter needed (show all)
              } else {
                // Only one type selected
                filters.push({
                  isPublic: booleanValues[0],
                })
              }
            }
          }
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

        // Build orderBy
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
              // Special handling for category sorting
              orderBy.push({
                category: {
                  name: desc ? "desc" : "asc",
                },
              })
            } else if (id === "providerId") {
              // Special handling for provider sorting
              orderBy.push({
                providerId: desc ? "desc" : "asc",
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

        const [data, total] = await Promise.all([
          db.product.findMany({
            where,
            include: {
              category: true,
              productVariantAssignments: {
                include: {
                  productVariant: {
                    include: {
                      color: true,
                      size: true,
                      customType: true,
                    },
                  },
                },
              },
              _count: {
                select: {
                  productVariantAssignments: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.perPage,
          }),
          db.product.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.perPage)
        return {
          data: data as ProductWithRelations[],
          pageCount,
          totalCount: total,
        }
      } catch (error) {
        console.error("Error fetching products:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["products", "product-status-counts"],
    }
  )()
}

export async function getProductStatusCounts() {
  await requirePermission("products:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.product.groupBy({
          by: ["status"],
          _count: {
            status: true,
          },
        })

        return counts.reduce(
          (acc, { status, _count }) => {
            acc[status] = _count.status
            return acc
          },
          {} as Record<string, number>
        )
      } catch (error) {
        console.error("Error fetching product status counts:", error)
        return {}
      }
    },
    ["product-status-counts"],
    {
      revalidate: 60,
      tags: ["product-status-counts"],
    }
  )()
}

export async function getProductCategoryCounts() {
  await requirePermission("products:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.product.groupBy({
          by: ["categoryId"],
          _count: {
            categoryId: true,
          },
        })

        // Get category names
        const categoryIds = counts.map((c) => c.categoryId)
        const categories = await db.category.findMany({
          where: {
            id: {
              in: categoryIds,
            },
          },
          select: {
            id: true,
            name: true,
          },
        })

        const categoryMap = categories.reduce(
          (acc, cat) => {
            acc[cat.id] = cat.name
            return acc
          },
          {} as Record<number, string>
        )

        return counts.reduce(
          (acc, { categoryId, _count }) => {
            const categoryName =
              categoryMap[categoryId] || `Category ${categoryId}`
            acc[categoryName] = _count.categoryId
            return acc
          },
          {} as Record<string, number>
        )
      } catch (error) {
        console.error("Error fetching product category counts:", error)
        return {}
      }
    },
    ["product-category-counts"],
    {
      revalidate: 300, // 5 minutes
      tags: ["product-category-counts"],
    }
  )()
}

export async function getProductVariantTypeCounts() {
  await requirePermission("products:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.product.groupBy({
          by: ["variantType"],
          _count: {
            variantType: true,
          },
        })

        return counts.reduce(
          (acc, { variantType, _count }) => {
            acc[variantType] = _count.variantType
            return acc
          },
          {} as Record<string, number>
        )
      } catch (error) {
        console.error("Error fetching product variant type counts:", error)
        return {}
      }
    },
    ["product-variant-type-counts"],
    {
      revalidate: 300,
      tags: ["product-variant-type-counts"],
    }
  )()
}
