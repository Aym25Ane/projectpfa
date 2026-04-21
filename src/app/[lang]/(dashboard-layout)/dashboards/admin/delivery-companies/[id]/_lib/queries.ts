"use server"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export interface CompanyCityMappingRow {
  id: number
  cityId: number | null
  cityName: string | null
  normalizedName: string | null
  externalCityId: string | null
  externalName: string | null
  isCanonicalMapped: boolean
  isActive: boolean
  lastSyncedAt: Date | null
}

export interface CompanyCityMappingProviderCounts {
  mapped: number
  unmapped: number
}

function parseSort(sortParam: string | string[] | undefined) {
  if (!sortParam) return [] as string[]

  if (Array.isArray(sortParam)) return sortParam

  try {
    const parsed = JSON.parse(sortParam)
    if (Array.isArray(parsed)) {
      return parsed.map((item: any) => {
        if (typeof item === "object" && item.id) {
          return `${item.id}.${item.desc ? "desc" : "asc"}`
        }
        return String(item)
      })
    }
  } catch {
    // ignore and fallback below
  }

  return sortParam
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
}

function parseFilterValues(value: string | string[] | undefined) {
  if (!value) return [] as string[]

  const values = Array.isArray(value) ? value : [value]
  return values
    .flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export async function getCompanyCityMappings(
  companyId: number,
  searchParams: Record<string, string | string[] | undefined>
) {
  await requirePermission("delivery-companies:view")

  const page = parseInt((searchParams.page as string) || "1")
  const perPage = parseInt((searchParams.perPage as string) || "10")
  const search = searchParams.search as string | undefined
  const isActiveFilters = parseFilterValues(searchParams.isActive)
  const mappingStatusFilters = parseFilterValues(searchParams.mappingStatus)
  const sort = parseSort(searchParams.sort)

  return await unstable_cache(
    async () => {
      try {
        const offset = (page - 1) * perPage

        const where: any = { companyId }
        const filters: any[] = []

        if (search) {
          filters.push({
            OR: [
              {
                city: {
                  name: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                city: {
                  normalizedName: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
              },
              {
                externalName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                externalCityId: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        if (isActiveFilters.length === 1) {
          filters.push({ isActive: isActiveFilters[0] === "true" })
        }

        if (mappingStatusFilters.length === 1) {
          const mappingStatus = mappingStatusFilters[0]

          if (mappingStatus === "mapped") {
            filters.push({ NOT: { cityId: null } })
          }

          if (mappingStatus === "unmapped") {
            filters.push({ cityId: null })
          }
        }

        if (filters.length > 0) {
          where.AND = filters
        }

        const orderBy: any[] = []
        const allowedDirectSortFields = new Set([
          "isActive",
          "externalCityId",
          "externalName",
          "lastSyncedAt",
        ])

        if (sort.length > 0) {
          for (const sortItem of sort) {
            const [field, direction] = sortItem.split(".")
            if (!field) continue

            if (field === "cityName" || field === "name") {
              orderBy.push({
                city: { name: direction === "desc" ? "desc" : "asc" },
              })
              continue
            }

            if (field === "search") {
              orderBy.push({
                city: { name: direction === "desc" ? "desc" : "asc" },
              })
              continue
            }

            if (
              field === "referencesCount" ||
              field === "usage" ||
              field === "routingCoverage" ||
              field === "actions" ||
              field === "select"
            ) {
              continue
            }

            if (!allowedDirectSortFields.has(field)) {
              continue
            }

            orderBy.push({ [field]: direction === "desc" ? "desc" : "asc" })
          }
        }

        if (orderBy.length === 0) {
          orderBy.push({ city: { name: "asc" } }, { externalName: "asc" })
        }

        const total = await db.deliveryCompanyCity.count({ where })
        const safePageCount = Math.max(1, Math.ceil(total / perPage))
        const safePage = total === 0 ? 1 : Math.min(page, safePageCount)
        const safeOffset = (safePage - 1) * perPage

        const mappings = await db.deliveryCompanyCity.findMany({
          where,
          include: {
            city: {
              select: {
                id: true,
                name: true,
                normalizedName: true,
              },
            },
          },
          orderBy,
          skip: safeOffset,
          take: perPage,
        })

        const data: CompanyCityMappingRow[] = mappings.map((mapping) => {
          return {
            id: mapping.id,
            cityId: mapping.cityId,
            cityName: mapping.city?.name ?? null,
            normalizedName: mapping.city?.normalizedName ?? null,
            externalCityId: mapping.externalCityId,
            externalName: mapping.externalName,
            isCanonicalMapped: mapping.cityId !== null,
            isActive: mapping.isActive,
            lastSyncedAt: mapping.lastSyncedAt,
          }
        })

        return {
          data,
          pageCount: Math.ceil(total / perPage),
          total,
        }
      } catch (error) {
        console.error("Error fetching company city mappings:", error)
        return { data: [], pageCount: 0, total: 0 }
      }
    },
    [
      `company-city-mappings-${companyId}`,
      JSON.stringify({
        page,
        perPage,
        search,
        isActiveFilters,
        mappingStatusFilters,
        sort,
      }),
    ],
    {
      revalidate: 30,
      tags: ["delivery-companies", `company-city-mappings-${companyId}`],
    }
  )()
}

export async function getCompanyCityMappingProviderCounts(
  companyId: number
): Promise<CompanyCityMappingProviderCounts> {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        const [mapped, unmapped] = await Promise.all([
          db.deliveryCompanyCity.count({
            where: {
              companyId,
              NOT: {
                cityId: null,
              },
            },
          }),
          db.deliveryCompanyCity.count({
            where: {
              companyId,
              cityId: null,
            },
          }),
        ])

        return {
          mapped,
          unmapped,
        }
      } catch (error) {
        console.error("Error fetching provider mapping counts:", error)
        return {
          mapped: 0,
          unmapped: 0,
        }
      }
    },
    [`company-city-mapping-provider-counts-${companyId}`],
    {
      revalidate: 60,
      tags: ["delivery-companies", `company-city-mappings-${companyId}`],
    }
  )()
}

export async function getCompanyCityMappingStatusCounts(companyId: number) {
  await requirePermission("delivery-companies:view")

  return await unstable_cache(
    async () => {
      try {
        const grouped = await db.deliveryCompanyCity.groupBy({
          by: ["isActive"],
          where: { companyId },
          _count: { isActive: true },
        })

        return grouped.map((entry) => ({
          isActive: entry.isActive,
          count: entry._count.isActive,
        }))
      } catch (error) {
        console.error(
          "Error fetching company city mapping status counts:",
          error
        )
        return []
      }
    },
    [`company-city-mapping-status-counts-${companyId}`],
    {
      revalidate: 60,
      tags: ["delivery-companies", `company-city-mappings-${companyId}`],
    }
  )()
}

export async function searchCitiesForCompanyMapping(
  search: string,
  offset: number,
  limit: number
) {
  await requirePermission("delivery-companies:view")

  try {
    const query = search.trim()

    const where = query
      ? {
          isActive: true,
          OR: [
            {
              name: {
                contains: query,
                mode: "insensitive" as const,
              },
            },
            {
              normalizedName: {
                contains: query,
                mode: "insensitive" as const,
              },
            },
          ],
        }
      : {
          isActive: true,
        }

    const [cities, total] = await Promise.all([
      db.city.findMany({
        where,
        select: {
          id: true,
          name: true,
          normalizedName: true,
        },
        orderBy: {
          name: "asc",
        },
        skip: offset,
        take: limit,
      }),
      db.city.count({ where }),
    ])

    return {
      cities,
      total,
      hasMore: offset + cities.length < total,
    }
  } catch (error) {
    console.error("Error searching canonical cities for mapping:", error)
    return {
      cities: [],
      total: 0,
      hasMore: false,
    }
  }
}
