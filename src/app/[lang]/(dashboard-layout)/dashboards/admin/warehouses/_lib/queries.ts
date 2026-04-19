"use server"

import type { GetWarehousesSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

function isMissingColumnError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2022"
  )
}

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings like "true,false"
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getWarehouses(input: GetWarehousesSchema) {
  await requirePermission("warehouses:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.per_page

        const where: any = {}
        const filters: any[] = []

        // Combined search for name, address, city, and manager name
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
                address: {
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
                managers: {
                  some: {
                    firstName: {
                      contains: input.search,
                      mode: "insensitive" as const,
                    },
                  },
                },
              },
              {
                managers: {
                  some: {
                    lastName: {
                      contains: input.search,
                      mode: "insensitive" as const,
                    },
                  },
                },
              },
            ],
          })
        }

        // Active status filter
        if (input.isActive !== undefined) {
          const activeValues = parseFilterValue(input.isActive)
          if (activeValues.length > 0) {
            if (activeValues.length === 1) {
              // Single value - direct boolean comparison
              filters.push({
                isActive: activeValues[0] === "true",
              })
            } else {
              // Multiple values - use OR condition
              const booleanValues = activeValues.map((val) => val === "true")
              if (
                booleanValues.includes(true) &&
                booleanValues.includes(false)
              ) {
                // Both true and false selected - no filter needed (show all)
              } else {
                // Only one type selected
                filters.push({
                  isActive: booleanValues[0],
                })
              }
            }
          }
        }

        // Seller dashboard visibility filter
        if (input.isVisibleToSeller !== undefined) {
          const visibleValues = parseFilterValue(input.isVisibleToSeller)
          if (visibleValues.length > 0) {
            if (visibleValues.length === 1) {
              filters.push({
                isVisibleToSeller: visibleValues[0] === "true",
              })
            } else {
              const booleanValues = visibleValues.map((val) => val === "true")
              if (
                booleanValues.includes(true) &&
                booleanValues.includes(false)
              ) {
                // Both selected, no filter needed
              } else {
                filters.push({
                  isVisibleToSeller: booleanValues[0],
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

            if (id === "manager") {
              // Special handling for manager sorting - sort by first manager's firstName
              // Note: Sorting by relation array is complex, falling back to name sort
              orderBy.push({
                name: desc ? "desc" : "asc",
              })
            } else if (id === "search") {
              // For search column, sort by warehouse name
              orderBy.push({
                name: desc ? "desc" : "asc",
              })
            } else if (
              id === "name" ||
              id === "address" ||
              id === "city" ||
              id === "isActive" ||
              id === "isVisibleToSeller" ||
              id === "createdAt" ||
              id === "routingPriority"
            ) {
              orderBy.push({
                [id]: desc ? "desc" : "asc",
              })
            } else {
              continue
            }
          }
        }

        // If no valid sorts were found, use default
        if (orderBy.length === 0) {
          orderBy.push({ createdAt: "desc" })
        }

        let data: any[] = []
        const total = await db.warehouse.count({ where })

        try {
          data = await db.warehouse.findMany({
            where,
            select: {
              id: true,
              name: true,
              address: true,
              city: true,
              isActive: true,
              isVisibleToSeller: true,
              isSystem: true,
              systemType: true,
              createdAt: true,
              updatedAt: true,
              routingPriority: true,
              managers: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              deliveryCompany: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  logo: true,
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.per_page,
          })
        } catch (error) {
          if (!isMissingColumnError(error)) {
            throw error
          }

          const fallbackOrderBy = orderBy.filter(
            (entry) =>
              !Object.prototype.hasOwnProperty.call(entry, "routingPriority")
          )

          const safeOrderBy =
            fallbackOrderBy.length > 0
              ? fallbackOrderBy
              : [{ createdAt: "desc" }]

          const fallbackRows = await db.warehouse.findMany({
            where,
            select: {
              id: true,
              name: true,
              address: true,
              city: true,
              isActive: true,
              isVisibleToSeller: true,
              isSystem: true,
              systemType: true,
              createdAt: true,
              updatedAt: true,
              managers: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                },
              },
              deliveryCompany: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  logo: true,
                },
              },
            },
            orderBy: safeOrderBy,
            skip: offset,
            take: input.per_page,
          })

          data = fallbackRows.map((row) => ({
            ...row,
            routingPriority: 0,
          }))
        }

        const pageCount = Math.ceil(total / input.per_page)
        return { data, pageCount, totalCount: total }
      } catch (error) {
        console.error("Error fetching warehouses:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["warehouses"],
    }
  )()
}

export async function getWarehouseStatusCounts() {
  await requirePermission("warehouses:view")

  return unstable_cache(
    async () => {
      try {
        const counts = await db.warehouse.groupBy({
          where: {},
          by: ["isActive"],
          _count: {
            isActive: true,
          },
        })

        return counts.reduce(
          (acc, { isActive, _count }) => {
            acc[isActive ? "active" : "inactive"] = _count.isActive
            return acc
          },
          { active: 0, inactive: 0 }
        )
      } catch (error) {
        console.error("Error fetching warehouse status counts:", error)
        return { active: 0, inactive: 0 }
      }
    },
    ["warehouse-status-counts"],
    {
      revalidate: 3600,
    }
  )()
}

// Get managers (users with manager roles)
export async function getManagers() {
  await requirePermission("warehouses:view")

  return unstable_cache(
    async () => {
      try {
        const managers = await db.user.findMany({
          where: {
            userRoles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      permission: {
                        name: "dashboard:warehouse:access",
                      },
                    },
                  },
                },
              },
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        })

        return managers
      } catch (error) {
        console.error("Error fetching managers:", error)
        return []
      }
    },
    ["warehouse-managers"],
    {
      revalidate: 60,
      tags: ["managers"],
    }
  )()
}

// Get available users who can be warehouse managers (not already managing a warehouse)
// Only includes users with the "dashboard:warehouse:access" permission
export async function getAvailableManagers() {
  await requirePermission("warehouses:view")

  return unstable_cache(
    async () => {
      try {
        const users = await db.user.findMany({
          where: {
            managedWarehouseId: null, // Users who are not already managing a warehouse
            // Only users with warehouse dashboard access permission
            userRoles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      permission: {
                        name: "dashboard:warehouse:access",
                      },
                    },
                  },
                },
              },
            },
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        })

        return users
      } catch (error) {
        console.error("Error fetching available managers:", error)
        return []
      }
    },
    ["available-warehouse-managers"],
    {
      revalidate: 60,
      tags: ["available-managers"],
    }
  )()
}

// Get available managers plus current managers of a specific warehouse (for editing)
// Only includes users with the "dashboard:warehouse:access" permission
export async function getAvailableManagersForWarehouse(warehouseId: number) {
  await requirePermission("warehouses:view")

  return unstable_cache(
    async () => {
      try {
        const users = await db.user.findMany({
          where: {
            // Only users with warehouse dashboard access permission
            userRoles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      permission: {
                        name: "dashboard:warehouse:access",
                      },
                    },
                  },
                },
              },
            },
            OR: [
              { managedWarehouseId: null }, // Users not managing any warehouse
              { managedWarehouseId: warehouseId }, // Current managers of this warehouse
            ],
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            managedWarehouseId: true,
          },
          orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
        })

        return users
      } catch (error) {
        console.error("Error fetching available managers for warehouse:", error)
        return []
      }
    },
    [`available-warehouse-managers-${warehouseId}`],
    {
      revalidate: 60,
      tags: ["available-managers"],
    }
  )()
}
