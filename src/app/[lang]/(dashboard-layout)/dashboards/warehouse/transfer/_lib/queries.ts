import { auth } from "@/auth"

import type { TransferHistoryItem } from "../types"
import type { GetTransferHistorySchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Get transfer history following the products table pattern
export async function getTransferHistory(input: GetTransferHistorySchema) {
  await requirePermission("stock:transfer")

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    throw new Error("Unauthorized")
  }

  return await unstable_cache(
    async () => {
      try {
        const { page, perPage, search, category, period, newOnly, sort } = input
        const offset = (page - 1) * perPage

        // Get the warehouse managed by this user
        const warehouse = await db.warehouse.findFirst({
          where: {
            managers: {
              some: { id: session.user.id },
            },
          },
          select: {
            id: true,
            name: true,
          },
        })

        if (!warehouse) {
          return {
            data: [],
            pageCount: 0,
            totalCount: 0,
          }
        }

        // Build where clause for stock movements (transfers to this warehouse)
        const where: any = {
          type: "TRANSFER",
          toWarehouseId: warehouse.id,
          toLocation: "WAREHOUSE",
        }

        const filters: any[] = []

        // Search filter (product name or code)
        if (search) {
          filters.push({
            productVariantAssignment: {
              product: {
                OR: [
                  {
                    name: {
                      contains: search,
                      mode: "insensitive" as const,
                    },
                  },
                  {
                    code: {
                      contains: search,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            },
          })
        }

        // Category filter
        if (category && Array.isArray(category) && category.length > 0) {
          filters.push({
            productVariantAssignment: {
              product: {
                category: {
                  name: {
                    in: category,
                    mode: "insensitive" as const,
                  },
                },
              },
            },
          })
        }

        // Period filter
        if (period && Array.isArray(period) && period.length > 0) {
          const now = new Date()
          const periodFilters: any[] = []

          period.forEach((p) => {
            let startDate: Date
            switch (p) {
              case "24h":
                startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000)
                break
              case "48h":
                startDate = new Date(now.getTime() - 48 * 60 * 60 * 1000)
                break
              case "week":
                startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
                break
              case "month":
                startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
                break
              default:
                return // Skip invalid periods
            }

            periodFilters.push({
              createdAt: {
                gte: startDate,
              },
            })
          })

          if (periodFilters.length > 0) {
            filters.push({ OR: periodFilters })
          }
        }

        // New transfers filter (within 48 hours)
        if (newOnly && Array.isArray(newOnly) && newOnly.includes("true")) {
          const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000)
          filters.push({
            createdAt: {
              gte: fortyEightHoursAgo,
            },
          })
        }

        // Date range filter for transferredAt
        if (input.transferredAt && input.transferredAt.length > 0) {
          const dateFilter: any = {}

          // Handle start date
          if (input.transferredAt[0]) {
            const startDate = new Date(parseInt(input.transferredAt[0]))

            if (!isNaN(startDate.getTime())) {
              startDate.setHours(0, 0, 0, 0)
              dateFilter.gte = startDate
            }
          }

          // Handle end date
          if (input.transferredAt[1]) {
            const endDate = new Date(parseInt(input.transferredAt[1]))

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

        // Get total count for pagination
        const total = await db.stockMovement.count({ where })

        // Build orderBy clause
        const orderBy: any[] = []
        if (sort && Array.isArray(sort)) {
          sort.forEach((sortItem) => {
            const [field, direction] = sortItem.split(".")
            if (field === "transferredAt") {
              orderBy.push({ createdAt: direction || "desc" })
            } else if (field === "quantity") {
              orderBy.push({ quantity: direction || "desc" })
            } else if (field === "product") {
              orderBy.push({
                productVariantAssignment: {
                  product: {
                    name: direction || "asc",
                  },
                },
              })
            }
          })
        }

        // Default sort by transfer date
        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        // Get transfer movements with all related data
        const stockMovements = await db.stockMovement.findMany({
          where,
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  include: {
                    category: true,
                  },
                },
                productVariant: {
                  include: {
                    color: true,
                    size: true,
                    customType: true,
                  },
                },
              },
            },
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy,
          take: perPage,
          skip: offset,
        })

        // Transform to TransferHistoryItem
        const now = new Date()
        const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000)

        const transfers: TransferHistoryItem[] = stockMovements.map(
          (movement) => {
            const assignment = movement.productVariantAssignment
            const product = assignment.product
            const variant = assignment.productVariant

            // Determine variant name
            let variantName = "Standard"
            let colorName = undefined
            let sizeName = undefined
            let customType = undefined
            let customValue = undefined
            let colorHex = undefined

            if (variant.color || variant.size) {
              const parts = []
              if (variant.color) {
                parts.push(variant.color.name)
                colorName = variant.color.name
                colorHex = variant.color.hexCode || undefined
              }
              if (variant.size) {
                parts.push(variant.size.name)
                sizeName = variant.size.name
              }
              variantName = parts.join(" - ")
            } else if (variant.customType) {
              variantName = `${variant.customType.name}: ${variant.customValue}`
              customType = variant.customType.name
              customValue = variant.customValue || undefined
            }

            return {
              id: movement.id,
              quantity: movement.quantity,
              transferredAt: movement.createdAt, // Keep as Date object from Prisma
              isNew: movement.createdAt >= fortyEightHoursAgo,
              notes: movement.notes || undefined,
              product: {
                id: product.id,
                name: product.name,
                code: product.code,
                image: product.images?.[0],
                categoryName: product.category.name,
              },
              variant: {
                id: variant.id,
                name: variantName,
                colorName,
                sizeName,
                customType,
                customValue,
                colorHex,
              },
              transferredBy: {
                id: movement.user.id,
                name: `${movement.user.firstName} ${movement.user.lastName}`,
              },
            }
          }
        )

        const pageCount = Math.ceil(total / perPage)

        return {
          data: transfers,
          pageCount,
          totalCount: total,
        }
      } catch (error) {
        console.error("Error fetching transfer history:", error)
        throw new Error("Failed to fetch transfer history")
      }
    },
    [session.user.id, JSON.stringify(input)],
    {
      revalidate: 60, // 1 minute
      tags: ["transfer-history", `warehouse-${session.user.id}`],
    }
  )()
}

// Get category counts for filtering
export async function getTransferCategoryCounts() {
  await requirePermission("stock:transfer")

  const session = await auth()
  if (!session?.user?.id) {
    return {}
  }

  return await unstable_cache(
    async () => {
      try {
        // Get the warehouse managed by this user
        const warehouse = await db.warehouse.findFirst({
          where: {
            managers: {
              some: { id: session.user.id },
            },
          },
          select: {
            id: true,
          },
        })

        if (!warehouse) {
          return {}
        }

        // Get category names for these transfers
        const categoryData = await db.stockMovement.findMany({
          where: {
            type: "TRANSFER",
            toWarehouseId: warehouse.id,
            toLocation: "WAREHOUSE",
          },
          include: {
            productVariantAssignment: {
              include: {
                product: {
                  include: {
                    category: true,
                  },
                },
              },
            },
          },
          distinct: ["productVariantAssignmentId"],
        })

        const counts: Record<string, number> = {}
        categoryData.forEach((movement) => {
          const categoryName =
            movement.productVariantAssignment.product.category.name
          counts[categoryName] = (counts[categoryName] || 0) + 1
        })

        return counts
      } catch (error) {
        console.error("Error fetching category counts:", error)
        return {}
      }
    },
    [session.user.id],
    {
      revalidate: 300, // 5 minutes
      tags: ["transfer-categories", `warehouse-${session.user.id}`],
    }
  )()
}

// Get period counts for filtering
export async function getTransferPeriodCounts() {
  await requirePermission("stock:transfer")

  const session = await auth()
  if (!session?.user?.id) {
    return {}
  }

  return await unstable_cache(
    async () => {
      try {
        // Get the warehouse managed by this user
        const warehouse = await db.warehouse.findFirst({
          where: {
            managers: {
              some: { id: session.user.id },
            },
          },
          select: {
            id: true,
          },
        })

        if (!warehouse) {
          return {}
        }

        const now = new Date()
        const periods = {
          "24h": new Date(now.getTime() - 24 * 60 * 60 * 1000),
          "48h": new Date(now.getTime() - 48 * 60 * 60 * 1000),
          week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
          month: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
        }

        const counts: Record<string, number> = {}

        for (const [period, startDate] of Object.entries(periods)) {
          const count = await db.stockMovement.count({
            where: {
              type: "TRANSFER",
              toWarehouseId: warehouse.id,
              toLocation: "WAREHOUSE",
              createdAt: {
                gte: startDate,
              },
            },
          })
          counts[period] = count
        }

        return counts
      } catch (error) {
        console.error("Error fetching period counts:", error)
        return {}
      }
    },
    [session.user.id],
    {
      revalidate: 300, // 5 minutes
      tags: ["transfer-periods", `warehouse-${session.user.id}`],
    }
  )()
}

// Legacy function for backward compatibility
export async function getTransferCategories() {
  await requirePermission("stock:transfer")

  return await unstable_cache(
    async () => {
      try {
        const categories = await db.category.findMany({
          select: {
            id: true,
            name: true,
            slug: true,
          },
          orderBy: {
            name: "asc",
          },
        })

        return categories
      } catch (error) {
        console.error("Error fetching categories:", error)
        throw new Error("Failed to fetch categories")
      }
    },
    ["transfer-categories"],
    {
      revalidate: 3600, // 1 hour
      tags: ["categories"],
    }
  )()
}
