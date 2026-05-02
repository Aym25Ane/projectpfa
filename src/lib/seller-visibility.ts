import { SellerType } from "@prisma/client"

import type { Prisma } from "@prisma/client"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

const SELLER_TYPE_ORDER: SellerType[] = [
  SellerType.NORMAL,
  SellerType.PRO,
  SellerType.VIP,
]

export type SellerVisibilityContext = {
  sellerId: string
  sellerType: SellerType
}

type SellerTierSource = {
  explicitTier?: string | null
  status?: string | null
  roleNames?: string[]
}

function normalizeRawTier(raw?: string | null): SellerType | null {
  if (!raw) return null
  const candidate = raw.trim().toUpperCase()
  if (!candidate) return null
  if (candidate === SellerType.VIP) return SellerType.VIP
  if (candidate === SellerType.PRO) return SellerType.PRO
  if (candidate === SellerType.NORMAL) return SellerType.NORMAL
  return null
}

export function resolveSellerTypeFromSources({
  explicitTier,
  status,
  roleNames = [],
}: SellerTierSource): SellerType {
  const fromExplicit = normalizeRawTier(explicitTier)
  if (fromExplicit) return fromExplicit

  const fromStatus = normalizeRawTier(status)
  if (fromStatus) return fromStatus

  const normalizedRoles = roleNames.map((role) => role.trim().toUpperCase())

  if (normalizedRoles.some((role) => role.includes("VIP"))) {
    return SellerType.VIP
  }

  if (normalizedRoles.some((role) => role.includes("PRO"))) {
    return SellerType.PRO
  }

  return SellerType.NORMAL
}

type VisibilityProduct = {
  isPublic: boolean
  minimumSellerType: SellerType
  allowedSellerIds: string[]
}

export function canSellerViewProduct(
  product: VisibilityProduct,
  context: SellerVisibilityContext
): boolean {
  if (product.isPublic) {
    return isSellerTierEligible(context.sellerType, product.minimumSellerType)
  }

  return product.allowedSellerIds.includes(context.sellerId)
}

export function buildProductVisibilityWhere({
  sellerId,
  sellerType,
}: SellerVisibilityContext): Prisma.ProductWhereInput {
  const eligibleTiers = SELLER_TYPE_ORDER.filter((type) =>
    isSellerTierEligible(sellerType, type)
  )

  return {
    OR: [
      {
        isPublic: true,
        minimumSellerType: { in: eligibleTiers },
      },
      {
        isPublic: false,
        allowedSellerIds: { has: sellerId },
      },
    ],
  }
}

export function isSellerTierEligible(
  sellerTier: SellerType,
  requiredTier: SellerType
): boolean {
  const sellerRank = SELLER_TYPE_ORDER.indexOf(sellerTier)
  const requiredRank = SELLER_TYPE_ORDER.indexOf(requiredTier)
  if (sellerRank === -1 || requiredRank === -1) return false
  return sellerRank >= requiredRank
}

export async function loadSellerVisibilityContext(
  userId: string
): Promise<SellerVisibilityContext> {
  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(userId)

  return loadSellerVisibilityContextBySellerId(effectiveSellerId)
}

export async function loadSellerVisibilityContextBySellerId(
  sellerId: string
): Promise<SellerVisibilityContext> {
  const effectiveSellerId = sellerId

  const user = await db.user.findUnique({
    where: { id: effectiveSellerId },
    select: {
      sellerType: true,
      notifications: true,
      userRoles: {
        select: {
          role: {
            select: { name: true },
          },
        },
      },
    },
  })

  if (!user) {
    throw new Error("Seller not found")
  }

  if (user.sellerType) {
    return { sellerId: effectiveSellerId, sellerType: user.sellerType }
  }

  let explicitTier: string | undefined
  const notifications = user.notifications as unknown
  if (
    notifications &&
    typeof notifications === "object" &&
    !Array.isArray(notifications)
  ) {
    const maybeTier = (notifications as Record<string, unknown>).sellerTier
    if (typeof maybeTier === "string") {
      explicitTier = maybeTier
    }
  }

  const roleNames = user.userRoles
    .map((userRole) => userRole.role?.name ?? "")
    .filter(Boolean)

  const sellerType = resolveSellerTypeFromSources({
    explicitTier,
    roleNames,
  })

  return { sellerId: effectiveSellerId, sellerType }
}
