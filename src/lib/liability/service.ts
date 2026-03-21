import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"

type PrismaLike = Prisma.TransactionClient | typeof db

export async function getSellerPendingLiabilitySummary(
  sellerId: string,
  tx?: Prisma.TransactionClient
) {
  const prisma = tx ?? db

  const pending = await prisma.sellerLiabilityCharge.aggregate({
    where: {
      sellerId,
      status: "PENDING",
      withdrawalId: null,
    },
    _sum: { amount: true },
    _count: true,
  })

  return {
    amount: pending._sum.amount ?? 0,
    count: pending._count,
  }
}

export async function attachPendingLiabilitiesToWithdrawal(
  sellerId: string,
  withdrawalId: string,
  tx: Prisma.TransactionClient
) {
  await tx.sellerLiabilityCharge.updateMany({
    where: {
      sellerId,
      status: "PENDING",
      withdrawalId: null,
    },
    data: {
      withdrawalId,
    },
  })
}

export async function detachLiabilitiesFromWithdrawal(
  withdrawalId: string,
  tx: PrismaLike
) {
  await tx.sellerLiabilityCharge.updateMany({
    where: {
      withdrawalId,
      status: "PENDING",
    },
    data: {
      withdrawalId: null,
    },
  })
}

export async function markWithdrawalLiabilitiesApplied(
  withdrawalId: string,
  tx: Prisma.TransactionClient
) {
  await tx.sellerLiabilityCharge.updateMany({
    where: {
      withdrawalId,
      status: "PENDING",
    },
    data: {
      status: "APPLIED",
      appliedAt: new Date(),
    },
  })
}
