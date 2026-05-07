"use server"

import { revalidateTag, unstable_noStore } from "next/cache"
import {
  createUser as createUserAction,
  updateUserRoles as updateUserRolesAction,
  updateUsers as updateUsersAction,
} from "@/actions/user/user"
import { auth } from "@/auth"

import type { CreateUserSchema, UpdateUserSchema } from "@/schemas/user-schema"
import type { VehicleType } from "@prisma/client"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

type UserDeletionDependencies = {
  userRoles: number
  soldOrders: number
  teamRolesOwned: number
  teamMembersOwned: number
  teamMembership: number
  deliveryPersonnel: number
  sellerWithdrawals: number
  orderBenefits: number
  riskAssessments: number
  liabilityCharges: number
  supportTickets: number
  assignedTickets: number
  ticketMessages: number
  stockMovements: number
  purchaseBatches: number
  returnBatches: number
  affiliateSellers: number
}

type UserDeletionImpact = {
  id: string
  name: string
  email: string
  isTeamMemberAccount: boolean
  isVerifiedByAdmin: boolean
  dependencies: UserDeletionDependencies
  blockingReasons: string[]
  canHardDelete: boolean
}

const EMPTY_USER_DEPS: UserDeletionDependencies = {
  userRoles: 0,
  soldOrders: 0,
  teamRolesOwned: 0,
  teamMembersOwned: 0,
  teamMembership: 0,
  deliveryPersonnel: 0,
  sellerWithdrawals: 0,
  orderBenefits: 0,
  riskAssessments: 0,
  liabilityCharges: 0,
  supportTickets: 0,
  assignedTickets: 0,
  ticketMessages: 0,
  stockMovements: 0,
  purchaseBatches: 0,
  returnBatches: 0,
  affiliateSellers: 0,
}

function sanitizeUserIds(ids: string[]) {
  return Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => id.length > 0))
  )
}

function applyUserCount(
  map: Map<string, UserDeletionImpact>,
  userId: string | null,
  key: keyof UserDeletionDependencies,
  count: number
) {
  if (!userId || count <= 0) {
    return
  }
  const entry = map.get(userId)
  if (!entry) {
    return
  }
  entry.dependencies[key] += count
}

function buildUserBlockingReasons(entry: UserDeletionImpact) {
  const reasons: string[] = []

  const dependencyLabels: Array<[keyof UserDeletionDependencies, string]> = [
    ["userRoles", "role assignment(s)"],
    ["soldOrders", "seller order(s)"],
    ["teamRolesOwned", "seller team role(s)"],
    ["teamMembersOwned", "seller team member(s)"],
    ["teamMembership", "team membership record(s)"],
    ["deliveryPersonnel", "delivery personnel record(s)"],
    ["sellerWithdrawals", "seller withdrawal record(s)"],
    ["orderBenefits", "order benefit record(s)"],
    ["riskAssessments", "risk assessment record(s)"],
    ["liabilityCharges", "liability charge record(s)"],
    ["supportTickets", "support ticket(s)"],
    ["assignedTickets", "assigned support ticket(s)"],
    ["ticketMessages", "ticket message(s)"],
    ["stockMovements", "stock movement(s)"],
    ["purchaseBatches", "purchase batch(es)"],
    ["returnBatches", "return batch(es)"],
    ["affiliateSellers", "affiliate-linked seller(s)"],
  ]

  for (const [key, label] of dependencyLabels) {
    const value = entry.dependencies[key]
    if (value > 0) {
      reasons.push(`${value} ${label}`)
    }
  }

  return reasons
}

async function getUserDeletionImpactInternal(ids: string[]) {
  const users = await db.user.findMany({
    where: {
      id: {
        in: ids,
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      isTeamMemberAccount: true,
      isVerifiedByAdmin: true,
    },
  })

  if (users.length === 0) {
    return []
  }

  const userIds = users.map((user) => user.id)
  const byUserId = new Map<string, UserDeletionImpact>(
    users.map((user) => [
      user.id,
      {
        id: user.id,
        name:
          `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email,
        email: user.email,
        isTeamMemberAccount: user.isTeamMemberAccount,
        isVerifiedByAdmin: user.isVerifiedByAdmin,
        dependencies: { ...EMPTY_USER_DEPS },
        blockingReasons: [],
        canHardDelete: false,
      },
    ])
  )

  const [
    userRoles,
    soldOrders,
    teamRolesOwned,
    teamMembersOwned,
    teamMembership,
    deliveryPersonnel,
    sellerWithdrawals,
    orderBenefits,
    riskAssessments,
    liabilityCharges,
    supportTickets,
    assignedTickets,
    ticketMessages,
    stockMovements,
    purchaseBatches,
    returnBatches,
    affiliateSellers,
  ] = await Promise.all([
    db.userRole.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    db.order.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.sellerTeamRole.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.sellerTeamMember.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.sellerTeamMember.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    db.deliveryPersonnel.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    db.sellerWithdrawal.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.orderBenefit.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.orderRiskAssessment.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.sellerLiabilityCharge.groupBy({
      by: ["sellerId"],
      where: { sellerId: { in: userIds } },
      _count: { _all: true },
    }),
    db.supportTicket.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    db.supportTicket.groupBy({
      by: ["assignedToId"],
      where: { assignedToId: { in: userIds } },
      _count: { _all: true },
    }),
    db.ticketMessage.groupBy({
      by: ["authorId"],
      where: { authorId: { in: userIds } },
      _count: { _all: true },
    }),
    db.stockMovement.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds } },
      _count: { _all: true },
    }),
    db.purchaseBatch.groupBy({
      by: ["adminId"],
      where: { adminId: { in: userIds } },
      _count: { _all: true },
    }),
    db.returnBatch.groupBy({
      by: ["adminId"],
      where: { adminId: { in: userIds } },
      _count: { _all: true },
    }),
    db.user.groupBy({
      by: ["affiliateId"],
      where: { affiliateId: { in: userIds } },
      _count: { _all: true },
    }),
  ])

  for (const row of userRoles) {
    applyUserCount(byUserId, row.userId, "userRoles", row._count._all)
  }
  for (const row of soldOrders) {
    applyUserCount(byUserId, row.sellerId, "soldOrders", row._count._all)
  }
  for (const row of teamRolesOwned) {
    applyUserCount(byUserId, row.sellerId, "teamRolesOwned", row._count._all)
  }
  for (const row of teamMembersOwned) {
    applyUserCount(byUserId, row.sellerId, "teamMembersOwned", row._count._all)
  }
  for (const row of teamMembership) {
    applyUserCount(byUserId, row.userId, "teamMembership", row._count._all)
  }
  for (const row of deliveryPersonnel) {
    applyUserCount(byUserId, row.userId, "deliveryPersonnel", row._count._all)
  }
  for (const row of sellerWithdrawals) {
    applyUserCount(byUserId, row.sellerId, "sellerWithdrawals", row._count._all)
  }
  for (const row of orderBenefits) {
    applyUserCount(byUserId, row.sellerId, "orderBenefits", row._count._all)
  }
  for (const row of riskAssessments) {
    applyUserCount(byUserId, row.sellerId, "riskAssessments", row._count._all)
  }
  for (const row of liabilityCharges) {
    applyUserCount(byUserId, row.sellerId, "liabilityCharges", row._count._all)
  }
  for (const row of supportTickets) {
    applyUserCount(byUserId, row.userId, "supportTickets", row._count._all)
  }
  for (const row of assignedTickets) {
    applyUserCount(
      byUserId,
      row.assignedToId,
      "assignedTickets",
      row._count._all
    )
  }
  for (const row of ticketMessages) {
    applyUserCount(byUserId, row.authorId, "ticketMessages", row._count._all)
  }
  for (const row of stockMovements) {
    applyUserCount(byUserId, row.userId, "stockMovements", row._count._all)
  }
  for (const row of purchaseBatches) {
    applyUserCount(byUserId, row.adminId, "purchaseBatches", row._count._all)
  }
  for (const row of returnBatches) {
    applyUserCount(byUserId, row.adminId, "returnBatches", row._count._all)
  }
  for (const row of affiliateSellers) {
    applyUserCount(
      byUserId,
      row.affiliateId,
      "affiliateSellers",
      row._count._all
    )
  }

  return Array.from(byUserId.values()).map((entry) => {
    const blockingReasons = buildUserBlockingReasons(entry)
    return {
      ...entry,
      blockingReasons,
      canHardDelete: blockingReasons.length === 0,
    }
  })
}

export async function getUserDeletionImpact(input: { ids: string[] }) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const ids = sanitizeUserIds(input.ids)
    if (ids.length === 0) {
      return {
        data: [],
        error: null,
      }
    }

    const data = await getUserDeletionImpactInternal(ids)

    return {
      data,
      error: null,
    }
  } catch (err) {
    return {
      data: [],
      error: getErrorMessage(err),
    }
  }
}

export async function archiveUsers(input: { ids: string[] }) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const ids = sanitizeUserIds(input.ids)
    if (ids.length === 0) {
      return {
        data: { archivedCount: 0 },
        error: "No users selected for archive.",
      }
    }

    const session = await auth()
    if (session?.user?.id && ids.includes(session.user.id)) {
      return {
        data: { archivedCount: 0 },
        error: "You cannot archive your own account.",
      }
    }

    const now = new Date()

    const updatedUsers = await db.user.updateMany({
      where: {
        id: {
          in: ids,
        },
      },
      data: {
        isVerifiedByAdmin: false,
        emailVerified: null,
        mustChangePassword: true,
        sessionVersion: {
          increment: 1,
        },
      },
    })

    await db.sellerTeamMember.updateMany({
      where: {
        userId: {
          in: ids,
        },
        status: {
          in: ["ACTIVE", "PENDING"],
        },
      },
      data: {
        status: "SUSPENDED",
        suspendedAt: now,
      },
    })

    await db.deliveryPersonnel.updateMany({
      where: {
        userId: {
          in: ids,
        },
      },
      data: {
        isActive: false,
        isOnDuty: false,
        isAvailable: false,
      },
    })

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return {
      data: { archivedCount: updatedUsers.count },
      error: null,
    }
  } catch (err) {
    return {
      data: { archivedCount: 0 },
      error: getErrorMessage(err),
    }
  }
}

export async function createUser(input: CreateUserSchema) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const result = await createUserAction(input)

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateEmailVerification(input: {
  userId: string
  emailVerified: boolean
}) {
  await requirePermission("users:manage")

  unstable_noStore()
  try {
    const { userId, emailVerified } = input

    const existingUser = await db.user.findUnique({
      where: { id: userId },
    })

    if (!existingUser) {
      return {
        data: null,
        error: "User not found",
      }
    }

    await db.user.update({
      where: { id: userId },
      data: {
        emailVerified: emailVerified ? new Date() : null,
        sessionVersion: { increment: 1 },
      },
    })

    revalidateTag("users")
    revalidateTag("user-verification-counts")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUser(input: UpdateUserSchema & { id: string }) {
  await requirePermission("users:manage")

  unstable_noStore()
  try {
    const {
      id,
      firstName,
      lastName,
      email,
      phone,
      isVerifiedByAdmin,
      emailVerified,
      roleId,
      sellerType,
      storeName,
      warehouseId,
      warehouseIds,
      vehicleType,
      vehiclePlate,
    } = input

    // Get existing user to check current state
    const existingUser = await db.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
        deliveryPersonnel: {
          include: {
            warehouseAssignments: true,
          },
        },
      },
    })

    if (!existingUser) {
      return {
        data: null,
        error: "User not found",
      }
    }

    // Check if store name is being changed and if it's already taken
    if (storeName && storeName !== existingUser.storeName) {
      const existingStoreName = await db.user.findFirst({
        where: {
          storeName,
          id: { not: id },
        },
      })

      if (existingStoreName) {
        return {
          data: null,
          error: "This store name is already taken by another user.",
        }
      }
    }

    // Check if phone number is being changed and if it's already taken
    if (phone && phone !== existingUser.phone) {
      const existingPhoneUser = await db.user.findFirst({
        where: {
          phone,
          id: { not: id },
        },
      })

      if (existingPhoneUser) {
        return {
          data: null,
          error: "This phone number is already taken by another user.",
        }
      }
    }

    let nextRole:
      | (typeof existingUser.userRoles)[number]["role"]
      | null =
      existingUser.userRoles[0]?.role ?? null

    // If roleId is provided, update the user's role
    if (roleId) {
      nextRole = await db.role.findUnique({
        where: { id: roleId },
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      })

      if (!nextRole) {
        return {
          data: null,
          error: "Invalid role specified.",
        }
      }
    }

    const hasDeliveryAccess =
      nextRole?.permissions.some(
        (rp) => rp.permission.name === "dashboard:delivery:access"
      ) ?? false
    const selectedWarehouseIds = Array.from(
      new Set(
        (warehouseIds && warehouseIds.length > 0
          ? warehouseIds
          : warehouseId
            ? [warehouseId]
            : []
        ).filter((value): value is number => typeof value === "number")
      )
    )
    let deliveryPersonnelData:
      | {
          warehouseId: number
          vehicleType: VehicleType
          vehiclePlate: string | null
          phoneNumber: string
          isActive: boolean
        }
      | null = null

    if (hasDeliveryAccess) {
      if (selectedWarehouseIds.length === 0) {
        return {
          data: null,
          error: "At least one warehouse is required for delivery personnel.",
        }
      }

      if (!vehicleType) {
        return {
          data: null,
          error: "Vehicle type is required for delivery personnel.",
        }
      }

      const warehouses = await db.warehouse.findMany({
        where: {
          id: { in: selectedWarehouseIds },
          isActive: true,
        },
        select: {
          id: true,
        },
      })

      if (warehouses.length !== selectedWarehouseIds.length) {
        return {
          data: null,
          error: "One or more warehouses are invalid.",
        }
      }

      deliveryPersonnelData = {
        warehouseId: selectedWarehouseIds[0],
        vehicleType: vehicleType as VehicleType,
        vehiclePlate: vehiclePlate?.trim() || null,
        phoneNumber: phone,
        isActive: true,
      }
    }

    await db.user.update({
      where: { id },
      data: {
        firstName,
        lastName,
        email,
        phone,
        isVerifiedByAdmin,
        emailVerified: emailVerified ? new Date() : null,
        ...(sellerType ? { sellerType } : {}),
        ...(storeName !== undefined ? { storeName: storeName || null } : {}),
      },
    })

    if (roleId) {
      await db.userRole.deleteMany({
        where: { userId: id },
      })

      await db.userRole.create({
        data: {
          userId: id,
          roleId,
        },
      })

      await db.user.update({
        where: { id },
        data: {
          sessionVersion: {
            increment: 1,
          },
        },
      })
    }

    if (deliveryPersonnelData) {
      if (existingUser.deliveryPersonnel) {
        await db.deliveryPersonnel.update({
          where: { userId: id },
          data: deliveryPersonnelData,
        })

        await db.deliveryPersonnelWarehouse.deleteMany({
          where: {
            deliveryPersonnelId: existingUser.deliveryPersonnel.id,
          },
        })

        await db.deliveryPersonnelWarehouse.createMany({
          data: selectedWarehouseIds.map((selectedWarehouseId) => ({
            deliveryPersonnelId: existingUser.deliveryPersonnel!.id,
            warehouseId: selectedWarehouseId,
          })),
          skipDuplicates: true,
        })
      } else {
        const personnel = await db.deliveryPersonnel.create({
          data: {
            userId: id,
            ...deliveryPersonnelData,
            isOnDuty: false,
            isAvailable: true,
          },
        })

        await db.deliveryPersonnelWarehouse.createMany({
          data: selectedWarehouseIds.map((selectedWarehouseId) => ({
            deliveryPersonnelId: personnel.id,
            warehouseId: selectedWarehouseId,
          })),
          skipDuplicates: true,
        })
      }
    } else if (existingUser.deliveryPersonnel) {
      await db.deliveryPersonnel.update({
        where: { userId: id },
        data: {
          isActive: false,
          isOnDuty: false,
          isAvailable: false,
          phoneNumber: phone,
        },
      })

      await db.deliveryPersonnelWarehouse.deleteMany({
        where: {
          deliveryPersonnelId: existingUser.deliveryPersonnel.id,
        },
      })
    }

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUsers(input: {
  ids: string[]
  isVerifiedByAdmin?: boolean
}) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const result = await updateUsersAction(input)

    revalidateTag("users")
    revalidateTag("user-verification-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteUsers(input: { ids: string[] }) {
  await requirePermission("users:manage")

  unstable_noStore()

  try {
    const ids = sanitizeUserIds(input.ids)
    if (ids.length === 0) {
      return {
        data: null,
        error: "No users selected for deletion.",
      }
    }

    const session = await auth()
    if (session?.user?.id && ids.includes(session.user.id)) {
      return {
        data: null,
        error: "You cannot delete your own account.",
      }
    }

    const impact = await getUserDeletionImpactInternal(ids)
    const blocked = impact.filter((entry) => !entry.canHardDelete)

    if (blocked.length > 0) {
      const preview = blocked
        .slice(0, 3)
        .map(
          (entry) =>
            `${entry.name} <${entry.email}>: ${entry.blockingReasons.join(", ")}`
        )
        .join(" | ")
      const suffix =
        blocked.length > 3 ? ` (+${blocked.length - 3} more user(s))` : ""

      return {
        data: null,
        error: `Hard delete is blocked for users with history/relations. Archive instead. ${preview}${suffix}`,
      }
    }

    const result = await db.user.deleteMany({
      where: {
        id: {
          in: ids,
        },
      },
    })

    revalidateTag("users")
    revalidateTag("user-verification-counts")
    revalidateTag("user-role-counts")

    return {
      data: { deletedCount: result.count },
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateUserRoles(input: {
  userId: string
  roleIds: string[]
}) {
  await requirePermission("users:assign-role")

  unstable_noStore()

  try {
    const result = await updateUserRolesAction(input)

    revalidateTag("users")
    revalidateTag("user-role-counts")

    return result
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}
