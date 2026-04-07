"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import type { SellerAssetStatus } from "@prisma/client"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

export async function toggleSaveMarketingAsset(assetId: string) {
  const session = await auth()
  const user = session?.user
  if (!user) throw new Error("Unauthorized")
  await requirePermission("products:view")
  const sellerId = await getEffectiveSellerId(user.id)
  if (!sellerId) throw new Error("No seller profile found")

  const existing = await db.sellerAssetInteraction.findUnique({
    where: { assetId_sellerId: { assetId, sellerId } },
  })

  if (existing) {
    await db.sellerAssetInteraction.delete({
      where: { id: existing.id },
    })
  } else {
    await db.sellerAssetInteraction.create({
      data: { assetId, sellerId, status: "SAVED" },
    })
  }

  revalidatePath(
    "/[lang]/(dashboard-layout)/dashboards/seller/marketing-assets",
    "page"
  )
  return { success: true }
}

export async function markAssetDownloaded(assetId: string) {
  const session = await auth()
  const user = session?.user
  if (!user) throw new Error("Unauthorized")
  await requirePermission("products:view")
  const sellerId = await getEffectiveSellerId(user.id)
  if (!sellerId) throw new Error("No seller profile found")

  const existing = await db.sellerAssetInteraction.findUnique({
    where: { assetId_sellerId: { assetId, sellerId } },
  })

  if (!existing) {
    await db.sellerAssetInteraction.create({
      data: { assetId, sellerId, status: "SAVED" },
    })
  }

  return { success: true }
}

export async function saveSellerAssetNotes(assetId: string, notes: string) {
  const session = await auth()
  const user = session?.user
  if (!user) throw new Error("Unauthorized")
  await requirePermission("products:view")
  const sellerId = await getEffectiveSellerId(user.id)
  if (!sellerId) throw new Error("No seller profile found")

  await db.sellerAssetInteraction.upsert({
    where: { assetId_sellerId: { assetId, sellerId } },
    update: { notes },
    create: { assetId, sellerId, notes, status: "SAVED" },
  })

  revalidatePath(
    "/[lang]/(dashboard-layout)/dashboards/seller/marketing-assets",
    "page"
  )
  return { success: true }
}

export async function updateSellerAssetStatus(
  assetId: string,
  status: SellerAssetStatus
) {
  const session = await auth()
  const user = session?.user
  if (!user) throw new Error("Unauthorized")
  await requirePermission("products:view")
  const sellerId = await getEffectiveSellerId(user.id)
  if (!sellerId) throw new Error("No seller profile found")

  await db.sellerAssetInteraction.upsert({
    where: { assetId_sellerId: { assetId, sellerId } },
    update: { status },
    create: { assetId, sellerId, status },
  })

  revalidatePath(
    "/[lang]/(dashboard-layout)/dashboards/seller/marketing-assets",
    "page"
  )
  return { success: true }
}
