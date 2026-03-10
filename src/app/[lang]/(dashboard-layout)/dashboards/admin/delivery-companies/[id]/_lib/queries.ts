"use server"

import type { DeliveryFeeWithRelations } from "../../../deliveryFee/types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Get delivery fees for a specific company with pagination and filtering
export async function getDeliveryFeesForCompany(
  companyId: number,
  searchParams: Record<string, string | string[] | undefined>
) {
  await requirePermission("delivery-companies:view")

  const page = parseInt((searchParams.page as string) || "1")
  const perPage = parseInt((searchParams.perPage as string) || "10")
  const search = searchParams.search as string | undefined
  const city = searchParams.city as string | undefined
  const warehouseId = searchParams.warehouseId as string | undefined
  const deliveryType = searchParams.deliveryType as string | undefined

  return await unstable_cache(
    async () => {
      try {
        const offset = (page - 1) * perPage

        // Build where clause - always filter by companyId
        const where: any = { companyId }
        const filters: any[] = []

        // Search filter
        if (search) {
          filters.push({
            OR: [
              {
                reference: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                city: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // City filter
        if (city) {
          filters.push({
            city: {
              contains: city,
              mode: "insensitive" as const,
            },
          })
        }

        // Warehouse filter
        if (warehouseId) {
          if (warehouseId === "none") {
            filters.push({
              warehouses: {
                none: { isLocalFeeLink: true },
              },
            })
          } else {
            filters.push({
              warehouses: {
                some: {
                  warehouseId: parseInt(warehouseId),
                  isLocalFeeLink: true,
                },
              },
            })
          }
        }

        // Delivery type filter
        if (deliveryType) {
          filters.push({ deliveryType })
        }

        if (filters.length > 0) {
          where.AND = filters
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
          orderBy: { city: "asc" },
          skip: offset,
          take: perPage,
        })

        const pageCount = Math.ceil(total / perPage)

        return {
          data: deliveryFees as DeliveryFeeWithRelations[],
          pageCount,
          total,
        }
      } catch (error) {
        console.error("Error fetching delivery fees for company:", error)
        return { data: [], pageCount: 0, total: 0 }
      }
    },
    [`delivery-fees-company-${companyId}`, JSON.stringify(searchParams)],
    {
      revalidate: 30,
      tags: ["delivery-fees", `delivery-fees-company-${companyId}`],
    }
  )()
}

// Get all warehouses for filter dropdown
export async function getWarehouses() {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        const warehouses = await db.warehouse.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
        })
        return { warehouses }
      } catch (error) {
        console.error("Error fetching warehouses:", error)
        return { warehouses: [] }
      }
    },
    ["warehouses-for-company-delivery-fees"],
    {
      revalidate: 300,
      tags: ["warehouses"],
    }
  )()
}

// Get warehouse counts for filters (for a specific company)
export async function getWarehouseCounts() {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        // Get counts from the junction table
        const warehouseGroups = await db.deliveryFeeWarehouse.groupBy({
          by: ["warehouseId"],
          where: { isLocalFeeLink: true },
          _count: { warehouseId: true },
        })

        const warehouseIds = warehouseGroups.map((w) => w.warehouseId)

        const warehouses = await db.warehouse.findMany({
          where: { id: { in: warehouseIds } },
          select: { id: true, name: true },
        })

        // Also count delivery fees with no local-fee-link warehouse
        const noWarehouseCount = await db.deliveryFee.count({
          where: {
            warehouses: {
              none: { isLocalFeeLink: true },
            },
          },
        })

        return [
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
      } catch (error) {
        console.error("Error fetching warehouse counts:", error)
        return []
      }
    },
    ["company-delivery-fee-warehouse-counts"],
    {
      revalidate: 60,
      tags: ["delivery-fees", "warehouses"],
    }
  )()
}

// Get delivery type counts for filters
export async function getDeliveryTypeCounts() {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        const deliveryTypes = await db.deliveryFee.groupBy({
          by: ["deliveryType"],
          _count: { deliveryType: true },
        })

        return deliveryTypes.map((dt) => ({
          deliveryType: dt.deliveryType,
          count: dt._count.deliveryType,
        }))
      } catch (error) {
        console.error("Error fetching delivery type counts:", error)
        return []
      }
    },
    ["company-delivery-fee-delivery-type-counts"],
    {
      revalidate: 60,
      tags: ["delivery-fees"],
    }
  )()
}

// Get company statistics
export async function getCompanyStats(companyId: number) {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        const [totalCities, avgFees, warehouseCount] = await Promise.all([
          db.deliveryFee.count({ where: { companyId } }),
          db.deliveryFee.aggregate({
            where: { companyId },
            _avg: { fee: true, returnFee: true },
            _min: { fee: true },
            _max: { fee: true },
          }),
          db.warehouse.count({ where: { deliveryCompanyId: companyId } }),
        ])

        return {
          totalCities,
          averageFee: avgFees._avg.fee || 0,
          averageReturnFee: avgFees._avg.returnFee || 0,
          minFee: avgFees._min.fee || 0,
          maxFee: avgFees._max.fee || 0,
          warehouseCount,
        }
      } catch (error) {
        console.error("Error fetching company stats:", error)
        return {
          totalCities: 0,
          averageFee: 0,
          averageReturnFee: 0,
          minFee: 0,
          maxFee: 0,
          warehouseCount: 0,
        }
      }
    },
    [`company-${companyId}-stats`],
    {
      revalidate: 60,
      tags: ["delivery-fees", `delivery-fees-company-${companyId}`],
    }
  )()
}
