"use server"

import { SellerType } from "@prisma/client"

import type { GetUsersSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

// Utility function to convert string or array to array
function parseFilterValue(value: string | string[] | undefined): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  // Handle comma-separated strings like "admin,subadmin"
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
}

export async function getUsers(input: GetUsersSchema) {
  await requirePermission("users:view")

  return await unstable_cache(
    async () => {
      try {
        const offset = (input.page - 1) * input.perPage

        const where: any = {}
        const filters: any[] = []

        // Apply basic filters
        if (input.email) {
          filters.push({
            email: {
              contains: input.email,
              mode: "insensitive" as const,
            },
          })
        }

        // Combined search for firstName, lastName, and phone
        if (input.search) {
          filters.push({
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
                phone: {
                  contains: input.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          })
        }

        // Fix verification filter - handle boolean properly
        if (input.isVerifiedByAdmin !== undefined) {
          const verificationValues = parseFilterValue(input.isVerifiedByAdmin)
          if (verificationValues.length > 0) {
            if (verificationValues.length === 1) {
              filters.push({
                isVerifiedByAdmin: verificationValues[0] === "true",
              })
            } else {
              const booleanValues = verificationValues.map(
                (val) => val === "true"
              )
              if (
                booleanValues.includes(true) &&
                booleanValues.includes(false)
              ) {
              } else {
                filters.push({
                  isVerifiedByAdmin: booleanValues[0],
                })
              }
            }
          }
        }

        // Email verification filter
        if (input.emailVerified !== undefined) {
          const emailVerificationValues = parseFilterValue(input.emailVerified)
          if (emailVerificationValues.length > 0) {
            if (emailVerificationValues.length === 1) {
              if (emailVerificationValues[0] === "true") {
                filters.push({
                  emailVerified: { not: null },
                })
              } else {
                filters.push({
                  emailVerified: null,
                })
              }
            } else {
              // Both selected - no filter needed
            }
          }
        }

        // Fix role filter - handle multi-select properly
        if (input.role) {
          const roleValues = parseFilterValue(input.role)
          if (roleValues.length > 0) {
            filters.push({
              userRoles: {
                some: {
                  role: {
                    name: {
                      in: roleValues,
                    },
                  },
                },
              },
            })
          }
        }

        if (input.sellerType) {
          const sellerTypeValues = parseFilterValue(input.sellerType)
          if (sellerTypeValues.length > 0) {
            const validSellerTypes = sellerTypeValues.filter(
              (sellerType): sellerType is SellerType =>
                Object.values(SellerType).includes(sellerType as SellerType)
            )

            if (validSellerTypes.length > 0) {
              filters.push({
                sellerType: {
                  in: validSellerTypes,
                },
              })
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

            if (id === "role") {
              // Special handling for role sorting - sort by the first role name
              orderBy.push({
                userRoles: {
                  _count: desc ? "desc" : "asc",
                },
              })
            } else if (id === "search") {
              // For search column, sort by firstName
              orderBy.push({
                firstName: desc ? "desc" : "asc",
              })
            } else if (id === "sellerType") {
              orderBy.push({
                sellerType: desc ? "desc" : "asc",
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
          db.user.findMany({
            where,
            include: {
              deliveryPersonnel: {
                include: {
                  warehouseAssignments: {
                    include: {
                      warehouse: {
                        select: {
                          id: true,
                          name: true,
                          city: true,
                        },
                      },
                    },
                    orderBy: {
                      warehouseId: "asc",
                    },
                  },
                },
              },
              userRoles: {
                include: {
                  role: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
              // Include team membership info
              teamMembership: {
                include: {
                  seller: {
                    select: {
                      id: true,
                      firstName: true,
                      lastName: true,
                      storeName: true,
                      email: true,
                    },
                  },
                  teamRole: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
            },
            orderBy,
            skip: offset,
            take: input.perPage,
          }),
          db.user.count({ where }),
        ])

        const pageCount = Math.ceil(total / input.perPage)
        return { data, pageCount, totalCount: total }
      } catch (error) {
        console.error("Error fetching users:", error)
        return { data: [], pageCount: 0, totalCount: 0 }
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 1,
      tags: ["users"],
    }
  )()
}

export async function getUserVerificationCounts() {
  await requirePermission("users:view")

  return unstable_cache(
    async () => {
      try {
        const [adminCounts, emailCounts] = await Promise.all([
          db.user.groupBy({
            by: ["isVerifiedByAdmin"],
            _count: {
              isVerifiedByAdmin: true,
            },
          }),
          db.user.groupBy({
            by: ["emailVerified"],
            _count: {
              emailVerified: true,
            },
          }),
        ])

        const adminVerification = adminCounts.reduce(
          (acc, { isVerifiedByAdmin, _count }) => {
            acc[isVerifiedByAdmin ? "verified" : "unverified"] =
              _count.isVerifiedByAdmin
            return acc
          },
          { verified: 0, unverified: 0 }
        )

        const emailVerification = emailCounts.reduce(
          (acc, { emailVerified, _count }) => {
            acc[emailVerified ? "verified" : "unverified"] =
              _count.emailVerified
            return acc
          },
          { verified: 0, unverified: 0 }
        )

        return { ...adminVerification, emailVerified: emailVerification }
      } catch (error) {
        console.error("Error fetching verification counts:", error)
        return {
          verified: 0,
          unverified: 0,
          emailVerified: { verified: 0, unverified: 0 },
        }
      }
    },
    ["user-verification-counts"],
    {
      revalidate: 3600,
    }
  )()
}

export async function getUserRoleCounts() {
  await requirePermission("users:view")

  return unstable_cache(
    async () => {
      try {
        // Get all roles first
        const allRoles = await db.role.findMany({
          select: {
            id: true,
            name: true,
          },
        })

        const result: Record<string, number> = {}

        // Initialize all roles with 0
        allRoles.forEach((role) => {
          result[role.name] = 0
        })

        // Count users for each role
        for (const role of allRoles) {
          const count = await db.userRole.count({
            where: {
              roleId: role.id,
            },
          })
          result[role.name] = count
        }

        return result
      } catch (error) {
        console.error("Error fetching role counts:", error)
        return {}
      }
    },
    ["user-role-counts"],
    {
      revalidate: 60, // Shorter revalidation time
      tags: ["user-role-counts"],
    }
  )()
}
