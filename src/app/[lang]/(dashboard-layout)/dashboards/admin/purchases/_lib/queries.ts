"use server"

import type { PurchaseBatchWithRelations } from "../types"
import type { GetPurchaseBatchesSchema } from "./validations"

import { getWarehouses } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/queries"
import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getPurchaseBatches(input: GetPurchaseBatchesSchema) {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        const where: any = {}
        const filters: any[] = []

        // Apply basic filters
        if (input.adminId) {
          const adminValues = parseFilterValue(input.adminId)
          if (adminValues.length > 0) {
            filters.push({
              adminId: {
                in: adminValues,
              },
            })
          }
        }

        // Combined search for admin name and notes
        if (input.search) {
          filters.push({
            OR: [
              {
                admin: {
                  OR: [
                    {
                      firstName: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                    {
                      lastName: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                    {
                      email: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                  ],
                },
              },
              {
                notes: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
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

            if (id === "admin") {
              // Special handling for admin sorting (by name)
              orderBy.push({
                admin: {
                  firstName: desc ? "desc" : "asc",
                },
              })
            } else if (id === "search") {
              // For search column, sort by createdAt
              orderBy.push({
                createdAt: desc ? "desc" : "asc",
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
          db.purchaseBatch.findMany({
            where,
            include: {
              admin: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              purchases: {
                include: {
                  stockMovements: {
                    where: {
                      type: "TRANSFER",
                    },
                    select: {
                      id: true,
                      type: true,
                      quantity: true,
                      fromLocation: true,
                      fromWarehouseId: true,
                      toLocation: true,
                      toWarehouseId: true,
                      purchaseId: true,
                      orderId: true,
                      userId: true,
                      barcodeId: true,
                      posSaleId: true,
                      notes: true,
                      createdAt: true,
                      toWarehouse: {
                        select: {
                          id: true,
                          name: true,
                          city: true,
                        },
                      },
                    },
                  },
                  product: {
                    select: {
                      id: true,
                      name: true,
                      code: true,
                    },
                  },
                  productVariantAssignment: {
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
                },
              },
              _count: {
                select: {
                  purchases: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.perPage,
          }),
          db.purchaseBatch.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.perPage)
        return {
          data: data as PurchaseBatchWithRelations[],
          pageCount,
          totalCount: total,
        }
      } catch (error) {
        console.error("Error fetching purchase batches:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["purchase-batches"],
    }
  )()
}

export async function getPurchaseBatchAdminCounts() {
  await requirePermission("purchases:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.purchaseBatch.groupBy({
          by: ["adminId"],
          _count: {
            adminId: true,
          },
        })

        // Get admin names
        const adminIds = counts.map((c) => c.adminId)
        const admins = await db.user.findMany({
          where: {
            id: {
              in: adminIds,
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        })

        const adminMap = admins.reduce(
          (acc, admin) => {
            acc[admin.id] = `${admin.firstName} ${admin.lastName}`
            return acc
          },
          {} as Record<string, string>
        )

        // Return both name-based and ID-based mappings
        const result = {
          byName: {} as Record<string, number>,
          byId: {} as Record<string, string>, // maps ID to name
        }

        counts.forEach(({ adminId, _count }) => {
          const adminName = adminMap[adminId] || `Admin ${adminId}`
          result.byName[adminName] = _count.adminId
          result.byId[adminId] = adminName
        })

        return result
      } catch (error) {
        console.error("Error fetching purchase batch admin counts:", error)
        return { byName: {}, byId: {} }
      }
    },
    ["purchase-batch-admin-counts"],
    {
      revalidate: 300, // 5 minutes
      tags: ["purchase-batch-admin-counts"],
    }
  )()
}

export async function getPurchaseTransferWarehouses() {
  try {
    return await getWarehouses()
  } catch (error) {
    console.error("Error fetching purchase transfer warehouses:", error)
    return []
  }
}
