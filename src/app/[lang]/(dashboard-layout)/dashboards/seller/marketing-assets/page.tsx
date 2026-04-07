import { auth } from "@/auth"

import type { Metadata } from "next"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

import MarketingAssetsView from "./_components/MarketingAssetsView"
import { Shell } from "@/components/shell"

export const metadata: Metadata = {
  title: "Marketing Assets",
}

export default async function SellerMarketingAssetsPage() {
  const session = await auth()
  if (!session?.user) return null

  await requirePermission("products:view")
  const sellerId = await getEffectiveSellerId(session.user.id)
  if (!sellerId) return null

  const tags = await db.marketingAssetTag.findMany({
    orderBy: { name: "asc" },
  })

  const assets = await db.marketingAsset.findMany({
    where: { isActive: true },
    include: {
      tags: { include: { tag: true } },
      interactions: {
        where: { sellerId },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return (
    <Shell className="gap-6 h-full p-4 lg:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Marketing Assets</h1>
        <p className="text-muted-foreground mt-2">
          Discover, save, and download assets to promote your store.
        </p>
      </div>
      <MarketingAssetsView assets={assets} tags={tags} />
    </Shell>
  )
}
