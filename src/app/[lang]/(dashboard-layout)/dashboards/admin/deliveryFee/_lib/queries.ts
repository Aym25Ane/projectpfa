"use server"

import type { DeliveryFeeStatistics, DeliveryFeeWithRelations } from "../types"
import type { GetDeliveryFeesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Get delivery fees with pagination and filtering
export async function getDeliveryFees(input: GetDeliveryFeesSchema) {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        // Build where clause
        const where: any = {}
        const filters: any[] = []

        // Search filter
        if (input.search) {
          filters.push({
            OR: [
              {
                reference: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                city: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                warehouses: {
                  some: {
                    isLocalFeeLink: true,
                    warehouse: {
                      name: {
                        contains: input.search,
                        mode: "insensitive" as const,
                      },
                    },
                  },
                },
              },
            ],
          })
        }

        // City filter
        if (input.city) {
          filters.push({
            city: {
              contains: input.city,
              mode: "insensitive" as const,
            },
          })
        }

        // Warehouse filter
        if (input.warehouseId) {
          if (input.warehouseId === "none") {
            filters.push({
              warehouses: {
                none: { isLocalFeeLink: true },
              },
            })
          } else {
            filters.push({
              warehouses: {
                some: {
                  warehouseId: parseInt(input.warehouseId),
                  isLocalFeeLink: true,
                },
              },
            })
          }
        }

        // Company filter - filter by delivery company
        if (input.companyId) {
          filters.push({
            companyId: input.companyId,
          })
        }

        // Delivery type filter
        if (input.deliveryType) {
          filters.push({
            deliveryType: input.deliveryType,
          })
        }

        // Default filter
        if (input.isDefault) {
          filters.push({
            isDefault: input.isDefault === "true",
          })
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        // Build order by clause
        const orderBy: any[] = []
        if (input.sort && input.sort.length > 0) {
          for (const sortItem of input.sort) {
            const [field, direction] = sortItem.split(".")
            if (field === "warehouse") {
              orderBy.push({
                warehouse: {
                  name: direction === "desc" ? "desc" : "asc",
                },
              })
            } else {
              orderBy.push({
                [field]: direction === "desc" ? "desc" : "asc",
              })
            }
          }
        } else {
          orderBy.push({ createdAt: "desc" })
        }

        // Get total count
        const total = await db.deliveryFee.count({ where })

        // Get delivery fees
        const deliveryFees = await db.deliveryFee.findMany({
          where,
          include: {
            warehouses: {
              where: { isLocalFeeLink: true },
              include: {
                warehouse: true,
              },
            },
          },
          orderBy,
          skip: offset,
          take: input.perPage,
        })

        const pageCount = Math.ceil(total / input.perPage)

        return {
          data: deliveryFees as DeliveryFeeWithRelations[],
          pageCount,
          total,
        }
      } catch (error) {
        console.error("Error fetching delivery fees:", error)
        return {
          data: [],
          pageCount: 0,
          total: 0,
        }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 30, // 30 seconds
      tags: ["delivery-fees"],
    }
  )()
}

// Get delivery fee statistics
export async function getDeliveryFeeStatistics() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const [stats, totalCities, totalWarehouses] = await Promise.all([
          db.deliveryFee.aggregate({
            _count: true,
            _avg: {
              fee: true,
              returnFee: true,
            },
          }),
          db.deliveryFee.groupBy({
            by: ["city"],
          }),
          db.deliveryFeeWarehouse.groupBy({
            by: ["warehouseId"],
            where: { isLocalFeeLink: true },
          }),
        ])

        const statistics: DeliveryFeeStatistics = {
          totalFees: stats._count || 0,
          totalCities: totalCities.length,
          totalWarehouses: totalWarehouses.length,
          averageDeliveryFee: stats._avg?.fee || 0,
          averageReturnFee: stats._avg?.returnFee || 0,
        }

        return statistics
      } catch (error) {
        console.error("Error fetching delivery fee statistics:", error)
        return {
          totalFees: 0,
          totalCities: 0,
          totalWarehouses: 0,
          averageDeliveryFee: 0,
          averageReturnFee: 0,
        } as DeliveryFeeStatistics
      }
    },
    ["delivery-fee-statistics"],
    {
      revalidate: 60, // 1 minute
      tags: ["delivery-fees", "delivery-fee-statistics"],
    }
  )()
}

// Get all warehouses for filter dropdown
export async function getWarehouses() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: {
            isActive: true,
          },
          orderBy: {
            name: "asc",
          },
        })

        return { warehouses }
      } catch (error) {
        console.error("Error fetching warehouses:", error)
        return { warehouses: [] }
      }
    },
    ["warehouses-for-delivery-fees"],
    {
      revalidate: 300, // 5 minutes
      tags: ["warehouses", "delivery-fees"],
    }
  )()
}

// Get delivery fee by ID
export async function getDeliveryFeeById(id: number) {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const deliveryFee = await db.deliveryFee.findUnique({
          where: { id },
          include: {
            warehouses: {
              where: { isLocalFeeLink: true },
              include: {
                warehouse: true,
              },
            },
          },
        })

        return deliveryFee as DeliveryFeeWithRelations | null
      } catch (error) {
        console.error("Error fetching delivery fee:", error)
        return null
      }
    },
    [`delivery-fee-${id}`],
    {
      revalidate: 30,
      tags: ["delivery-fees", `delivery-fee-${id}`],
    }
  )()
}

// Get filter options for the UI
export async function getDeliveryFeeFilters() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const [warehouses, cities] = await Promise.all([
          db.warehouse.findMany({
            where: { isActive: true },
            select: {
              id: true,
              name: true,
              city: true,
              _count: {
                select: {
                  deliveryFees: { where: { isLocalFeeLink: true } },
                },
              },
            },
            orderBy: { name: "asc" },
          }),
          db.deliveryFee.groupBy({
            by: ["city"],
            _count: {
              city: true,
            },
            orderBy: {
              city: "asc",
            },
          }),
        ])

        return {
          warehouses: warehouses.map((w) => ({
            label: `${w.name} (${w.city})`,
            value: w.id.toString(),
            count: w._count.deliveryFees,
          })),
          cities: cities.map((c) => ({
            label: c.city,
            value: c.city,
            count: c._count.city,
          })),
        }
      } catch (error) {
        console.error("Error fetching delivery fee filters:", error)
        return {
          warehouses: [],
          cities: [],
        }
      }
    },
    ["delivery-fee-filters"],
    {
      revalidate: 300, // 5 minutes
      tags: ["delivery-fees", "warehouses"],
    }
  )()
}

// Get warehouse counts for filters
export async function getWarehouseCounts() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        // Get counts from the junction table
        const warehouseGroups = await db.deliveryFeeWarehouse.groupBy({
          by: ["warehouseId"],
          where: { isLocalFeeLink: true },
          _count: {
            warehouseId: true,
          },
        })

        const warehouseIds = warehouseGroups.map((w) => w.warehouseId)

        const warehouses = await db.warehouse.findMany({
          where: {
            id: {
              in: warehouseIds,
            },
          },
          select: {
            id: true,
            name: true,
          },
        })

        // Also count delivery fees with no local-fee-link warehouse
        const noWarehouseCount = await db.deliveryFee.count({
          where: {
            warehouses: {
              none: { isLocalFeeLink: true },
            },
          },
        })

        const result = [
          ...warehouseGroups.map((group) => {
            const warehouse = warehouses.find((w) => w.id === group.warehouseId)
            return {
              warehouseId: group.warehouseId,
              warehouse: warehouse || null,
              count: group._count.warehouseId,
            }
          }),
          {
            warehouseId: null,
            warehouse: null,
            count: noWarehouseCount,
          },
        ]

        return result
      } catch (error) {
        console.error("Error fetching warehouse counts:", error)
        return []
      }
    },
    ["delivery-fee-warehouse-counts"],
    {
      revalidate: 60,
      tags: ["delivery-fees", "warehouses"],
    }
  )()
}

// Get delivery type counts for filters
export async function getDeliveryTypeCounts() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const deliveryTypes = await db.deliveryFee.groupBy({
          by: ["deliveryType"],
          _count: {
            deliveryType: true,
          },
        })

        const result = deliveryTypes.map((dt) => ({
          deliveryType: dt.deliveryType,
          count: dt._count.deliveryType,
        }))

        return result
      } catch (error) {
        console.error("Error fetching delivery type counts:", error)
        return []
      }
    },
    ["delivery-fee-delivery-type-counts"],
    {
      revalidate: 60,
      tags: ["delivery-fees"],
    }
  )()
}

// Get city counts for filters
export async function getCityCounts() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const cities = await db.deliveryFee.groupBy({
          by: ["city"],
          _count: {
            city: true,
          },
        })

        const result = cities.map((c) => ({
          city: c.city,
          count: c._count.city,
        }))

        return result
      } catch (error) {
        console.error("Error fetching city counts:", error)
        return []
      }
    },
    ["delivery-fee-city-counts"],
    {
      revalidate: 60,
      tags: ["delivery-fees"],
    }
  )()
}
