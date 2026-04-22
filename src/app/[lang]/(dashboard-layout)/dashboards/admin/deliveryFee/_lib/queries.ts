"use server"

import type { DeliveryFeeStatistics, DeliveryFeeWithRelations } from "../types"
import type { GetDeliveryFeesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getDeliveryFees(input: GetDeliveryFeesSchema) {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        const where: any = {}
        const filters: any[] = []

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
            ],
          })
        }

        if (input.city) {
          filters.push({
            city: {
              contains: input.city,
              mode: "insensitive" as const,
            },
          })
        }

        if (input.warehouseId) {
          if (input.warehouseId === "none") {
            filters.push({
              cityId: {
                notIn: (
                  await db.cityWarehousePricingOverride.findMany({
                    where: { isActive: true },
                    select: { cityId: true },
                  })
                ).map((row) => row.cityId),
              },
            })
          } else {
            const cityIdsForWarehouse =
              await db.cityWarehousePricingOverride.findMany({
                where: {
                  warehouseId: parseInt(input.warehouseId),
                  isActive: true,
                },
                select: { cityId: true },
              })
            filters.push({
              cityId: {
                in: cityIdsForWarehouse.map((row) => row.cityId),
              },
            })
          }
        }

        if (input.companyId) {
          filters.push({
            companyId: input.companyId,
          })
        }

        if (input.deliveryType) {
          filters.push({
            deliveryType: input.deliveryType,
          })
        }

        if (input.isDefault) {
          filters.push({
            isDefault: input.isDefault === "true",
          })
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        const orderBy: any[] = []
        if (input.sort && input.sort.length > 0) {
          for (const sortItem of input.sort) {
            const [field, direction] = sortItem.split(".")
            orderBy.push({
              [field]: direction === "desc" ? "desc" : "asc",
            })
          }
        } else {
          orderBy.push({ createdAt: "desc" })
        }

        const total = await db.deliveryFee.count({ where })

        const deliveryFees = await db.deliveryFee.findMany({
          where,
          orderBy,
          skip: offset,
          take: input.perPage,
        })

        const cityIds = [
          ...new Set(
            deliveryFees
              .map((fee) => fee.cityId)
              .filter((id): id is number => id !== null)
          ),
        ]

        const overrides = cityIds.length
          ? await db.cityWarehousePricingOverride.findMany({
              where: {
                cityId: { in: cityIds },
                isActive: true,
              },
              select: {
                cityId: true,
                warehouseId: true,
                warehouse: {
                  select: { name: true, city: true },
                },
              },
            })
          : []

        const overridesByCityId = new Map<number, typeof overrides>()
        for (const row of overrides) {
          const list = overridesByCityId.get(row.cityId) ?? []
          list.push(row)
          overridesByCityId.set(row.cityId, list)
        }

        const enriched: DeliveryFeeWithRelations[] = deliveryFees.map((fee) => {
          const cityOverrides = overridesByCityId.get(fee.cityId ?? 0) ?? []
          return {
            ...fee,
            linkedWarehouses: cityOverrides.map((row) => ({
              warehouseId: row.warehouseId,
              warehouseName: row.warehouse.name,
              warehouseCity: row.warehouse.city,
            })),
          }
        })

        const pageCount = Math.ceil(total / input.perPage)

        return {
          data: enriched,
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
      revalidate: 30,
      tags: ["delivery-fees"],
    }
  )()
}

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
          db.cityWarehousePricingOverride.groupBy({
            by: ["warehouseId"],
            where: { isActive: true },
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
      revalidate: 60,
      tags: ["delivery-fees", "delivery-fee-statistics"],
    }
  )()
}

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
      revalidate: 300,
      tags: ["warehouses", "delivery-fees"],
    }
  )()
}

export async function getDeliveryFeeById(id: number) {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const deliveryFee = await db.deliveryFee.findUnique({
          where: { id },
        })

        if (!deliveryFee) return null

        let linkedWarehouses: DeliveryFeeWithRelations["linkedWarehouses"] = []

        if (deliveryFee.cityId) {
          const overrides = await db.cityWarehousePricingOverride.findMany({
            where: {
              cityId: deliveryFee.cityId,
              isActive: true,
            },
            select: {
              warehouseId: true,
              warehouse: {
                select: { name: true, city: true },
              },
            },
          })

          linkedWarehouses = overrides.map((row) => ({
            warehouseId: row.warehouseId,
            warehouseName: row.warehouse.name,
            warehouseCity: row.warehouse.city,
          }))
        }

        return {
          ...deliveryFee,
          linkedWarehouses,
        } as DeliveryFeeWithRelations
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

        const overrideCounts = await db.cityWarehousePricingOverride.groupBy({
          by: ["warehouseId"],
          where: { isActive: true },
          _count: { warehouseId: true },
        })

        const countByWarehouseId = new Map(
          overrideCounts.map((row) => [row.warehouseId, row._count.warehouseId])
        )

        return {
          warehouses: warehouses.map((w) => ({
            label: `${w.name} (${w.city})`,
            value: w.id.toString(),
            count: countByWarehouseId.get(w.id) ?? 0,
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
      revalidate: 300,
      tags: ["delivery-fees", "warehouses"],
    }
  )()
}

export async function getWarehouseCounts() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const warehouseGroups = await db.cityWarehousePricingOverride.groupBy({
          by: ["warehouseId"],
          where: { isActive: true },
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

        const overrideCityIds = await db.cityWarehousePricingOverride.findMany({
          where: { isActive: true },
          select: { cityId: true },
        })
        const overrideCityIdSet = new Set(
          overrideCityIds.map((row) => row.cityId)
        )

        const noWarehouseCount = await db.deliveryFee.count({
          where: {
            cityId: {
              notIn: Array.from(overrideCityIdSet),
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
