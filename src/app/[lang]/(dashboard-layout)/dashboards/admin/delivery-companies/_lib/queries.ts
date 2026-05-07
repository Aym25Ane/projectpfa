import { cache } from "react"

import type {
  DeliveryCompaniesResponse,
  DeliveryCompanyWithRelations,
  DeliveryCompanyWithStats,
} from "../types"

import { requireAnyPermission, requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { deliveryCompaniesSearchSchema } from "./validations"

const deliveryCompanyListSelect = {
  id: true,
  name: true,
  code: true,
  description: true,
  logo: true,
  website: true,
  apiBaseUrl: true,
  blMode: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      cities: true,
      warehouses: true,
    },
  },
} as const

const deliveryCompanyDetailSelect = {
  id: true,
  name: true,
  code: true,
  description: true,
  logo: true,
  website: true,
  apiBaseUrl: true,
  webhookEndpoint: true,
  supportsPolling: true,
  pollingIntervalMin: true,
  lastPolledAt: true,
  defaultInitialStatusId: true,
  blMode: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  warehouses: {
    select: { id: true, name: true, city: true },
  },
  _count: {
    select: {
      cities: true,
      warehouses: true,
    },
  },
} as const

// Build where clause helper for companies
function buildCompanyWhereClause(search?: string, isActive?: boolean) {
  const where: any = {}

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { code: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ]
  }

  if (isActive !== undefined) {
    where.isActive = isActive
  }

  return where
}

// Get all delivery companies with search and pagination
export const getDeliveryCompanies = cache(
  async (
    searchParams: Record<string, string | string[] | undefined>
  ): Promise<DeliveryCompaniesResponse> => {
    await requirePermission("delivery-companies:view")

    try {
      const { search, isActive, page, perPage, sort } =
        deliveryCompaniesSearchSchema.parse(searchParams)
      const offset = (page - 1) * perPage
      const where = buildCompanyWhereClause(search, isActive)
      const orderBy = sort.map((s: any) => ({ [s.field]: s.direction }))

      const [companies, totalCount] = await Promise.all([
        db.deliveryCompany.findMany({
          where,
          select: deliveryCompanyListSelect,
          orderBy,
          skip: offset,
          take: perPage,
        }),
        db.deliveryCompany.count({ where }),
      ])

      return {
        data: companies as DeliveryCompanyWithStats[],
        totalCount,
        pageCount: Math.ceil(totalCount / perPage),
      }
    } catch (error) {
      console.error("Error fetching delivery companies:", error)
      return { data: [], totalCount: 0, pageCount: 0 }
    }
  }
)

// Get ALL delivery companies without pagination (for card grid with client-side filtering)
export const getAllDeliveryCompanies = cache(
  async (): Promise<DeliveryCompanyWithStats[]> => {
    await requireAnyPermission([
      "delivery-companies:view",
      "delivery-companies:manage",
    ])

    try {
      const companies = await db.deliveryCompany.findMany({
        select: deliveryCompanyListSelect,
        orderBy: [{ name: "asc" }],
      })
      return companies as DeliveryCompanyWithStats[]
    } catch (error) {
      console.error("Error fetching all delivery companies:", error)
      return []
    }
  }
)

// Get single delivery company by ID with full relations
export const getDeliveryCompanyById = cache(
  async (id: number): Promise<DeliveryCompanyWithRelations | null> => {
    await requirePermission("delivery-companies:view")

    try {
      return (await db.deliveryCompany.findUnique({
        where: { id },
        select: deliveryCompanyDetailSelect,
      })) as DeliveryCompanyWithRelations | null
    } catch (error) {
      console.error("Error fetching delivery company:", error)
      return null
    }
  }
)

// Get delivery companies for dropdown/select
export const getDeliveryCompaniesForSelect = cache(async () => {
  await requirePermission("delivery-companies:view")

  try {
    return await db.deliveryCompany.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        _count: {
          select: { cities: true },
        },
      },
      orderBy: { name: "asc" },
    })
  } catch (error) {
    console.error("Error fetching delivery companies for select:", error)
    return []
  }
})

// Get statistics for delivery companies
export const getDeliveryCompanyStats = cache(async () => {
  await requirePermission("delivery-companies:view")

  try {
    const [totalCompanies, activeCompanies, totalCities, warehousesAssigned] =
      await Promise.all([
        db.deliveryCompany.count(),
        db.deliveryCompany.count({ where: { isActive: true } }),
        db.deliveryCompanyCity.count({ where: { isActive: true } }),
        db.warehouse.count({
          where: { deliveryCompanyId: { not: null } },
        }),
      ])

    return {
      totalCompanies,
      activeCompanies,
      totalCities,
      warehousesAssigned,
    }
  } catch (error) {
    console.error("Error fetching stats:", error)
    return {
      totalCompanies: 0,
      activeCompanies: 0,
      totalCities: 0,
      warehousesAssigned: 0,
    }
  }
})

// Search cities/delivery fees for a warehouse (used in order creation)
export const searchCitiesForWarehouse = cache(
  async (warehouseId: number, query: string, limit = 50) => {
    await requirePermission("delivery-companies:view")

    try {
      // Get warehouse's delivery company
      const warehouse = await db.warehouse.findUnique({
        where: { id: warehouseId },
        select: { deliveryCompanyId: true },
      })

      if (!warehouse?.deliveryCompanyId) {
        // Fallback: return cities from any delivery fee
        return await db.deliveryFee.findMany({
          where: {
            city: { contains: query, mode: "insensitive" },
          },
          include: {
            company: {
              select: { id: true, name: true, code: true },
            },
          },
          take: limit,
          orderBy: { city: "asc" },
        })
      }

      // Return cities from warehouse's delivery company
      return await db.deliveryFee.findMany({
        where: {
          companyId: warehouse.deliveryCompanyId,
          city: { contains: query, mode: "insensitive" },
        },
        include: {
          company: {
            select: { id: true, name: true, code: true },
          },
        },
        take: limit,
        orderBy: { city: "asc" },
      })
    } catch (error) {
      console.error("Error searching cities:", error)
      return []
    }
  }
)

// Get all active delivery companies for dropdown/select (simple list)
export const getActiveDeliveryCompanies = cache(async () => {
  await requireAnyPermission(["delivery-companies:view", "settings:view"])

  try {
    return await db.deliveryCompany.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        logo: true,
        _count: {
          select: { cities: true },
        },
      },
      orderBy: { name: "asc" },
    })
  } catch (error) {
    console.error("Error fetching active delivery companies:", error)
    return []
  }
})
