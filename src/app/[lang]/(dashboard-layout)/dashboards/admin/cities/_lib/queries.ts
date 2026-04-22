"use server"

import type { GetCitiesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

function parseFilterValues(value: string | string[] | undefined) {
  if (!value) return []

  const values = Array.isArray(value) ? value : [value]

  return values
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export async function getCities(input: GetCitiesSchema) {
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
                name: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
              {
                normalizedName: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        const isActiveValues = parseFilterValues(input.isActive)
        if (isActiveValues.length === 1) {
          filters.push({ isActive: isActiveValues[0] === "true" })
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        const orderBy: any[] = []
        const sortableFields = new Set([
          "name",
          "normalizedName",
          "isActive",
          "createdAt",
          "updatedAt",
        ])

        if (input.sort && input.sort.length > 0) {
          for (const sortItem of input.sort) {
            const [field, direction] = sortItem.split(".")
            if (!field) continue

            if (
              field === "select" ||
              field === "actions" ||
              field === "search" ||
              field === "references" ||
              field === "activePricing" ||
              field === "localLinks" ||
              field === "returnFee"
            ) {
              continue
            }

            if (!sortableFields.has(field)) {
              continue
            }

            orderBy.push({ [field]: direction === "desc" ? "desc" : "asc" })
          }
        }

        if (orderBy.length === 0) {
          orderBy.push({ name: "asc" })
        }

        const [data, total] = await Promise.all([
          db.city.findMany({
            where,
            include: {
              pricingPolicies: {
                where: {
                  isActive: true,
                  effectiveFrom: { lte: new Date() },
                  OR: [
                    { effectiveTo: null },
                    { effectiveTo: { gt: new Date() } },
                  ],
                },
                orderBy: {
                  effectiveFrom: "desc",
                },
                select: {
                  id: true,
                  baseFee: true,
                  localFee: true,
                  returnFee: true,
                  currency: true,
                  effectiveFrom: true,
                  effectiveTo: true,
                },
                take: 1,
              },
              warehousePricingOverrides: {
                where: {
                  isActive: true,
                },
                select: {
                  warehouseId: true,
                  overrideFee: true,
                  overrideLocalFee: true,
                  warehouse: {
                    select: {
                      name: true,
                      city: true,
                    },
                  },
                },
                orderBy: {
                  warehouse: {
                    name: "asc",
                  },
                },
              },
              _count: {
                select: {
                  deliveryFees: true,
                  companyCities: true,
                  warehousePolicies: true,
                  pricingPolicies: true,
                  warehousePricingOverrides: true,
                  orders: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.perPage,
          }),
          db.city.count({ where }),
        ])

        return {
          data,
          pageCount: Math.ceil(total / input.perPage),
          total,
        }
      } catch (error) {
        console.error("Error fetching cities:", error)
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
      tags: ["cities"],
    }
  )()
}

export async function getCityStatusCounts() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        const grouped = await db.city.groupBy({
          by: ["isActive"],
          _count: { isActive: true },
        })

        return grouped.map((entry) => ({
          isActive: entry.isActive,
          count: entry._count.isActive,
        }))
      } catch (error) {
        console.error("Error fetching city status counts:", error)
        return []
      }
    },
    ["city-status-counts"],
    {
      revalidate: 60,
      tags: ["cities"],
    }
  )()
}

export async function getActiveWarehousesForCities() {
  await requirePermission("delivery-fees:view")

  return await unstable_cache(
    async () => {
      try {
        return await db.warehouse.findMany({
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            city: true,
            isSystem: true,
            systemType: true,
          },
          orderBy: {
            name: "asc",
          },
        })
      } catch (error) {
        console.error("Error fetching active warehouses for cities:", error)
        return []
      }
    },
    ["cities-active-warehouses"],
    {
      revalidate: 60,
      tags: ["cities", "warehouses"],
    }
  )()
}
