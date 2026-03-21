import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export async function getForceConfirmPolicies() {
  await requirePermission("orders:force-confirm:manage")

  return db.forceConfirmPolicy.findMany({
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
      createdBy: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      rules: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  })
}

export async function getSellersForPolicyScope() {
  await requirePermission("orders:force-confirm:manage")

  return db.user.findMany({
    where: {
      isTeamMemberAccount: false,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      storeName: true,
      email: true,
    },
    orderBy: [{ storeName: "asc" }, { firstName: "asc" }, { lastName: "asc" }],
    take: 200,
  })
}
