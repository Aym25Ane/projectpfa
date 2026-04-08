import { auth } from "@/auth"
import { Image, Sparkles } from "lucide-react"

import type { Metadata } from "next"

import { requirePermission } from "@/lib/authorize"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"
import { getMarketingVideoMetadata } from "@/lib/youtube"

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

  const filteredAssets = assets.filter((asset) => {
    if (asset.type === "IMAGE") {
      return true
    }

    return Boolean(getMarketingVideoMetadata(asset.url))
  })

  return (
    <Shell className="gap-6 h-full p-4 lg:p-8">
      <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-primary/5 via-background to-primary/10 px-6 py-8 md:px-8 md:py-10">
        <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
              <Sparkles className="h-7 w-7 text-primary" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                Marketing Assets
              </h1>
              <p className="text-sm text-muted-foreground md:text-base">
                Discover, save, and download assets to promote your store.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5 rounded-full bg-background/80 px-3 py-1.5 ring-1 ring-border/50">
              <Image className="h-4 w-4" />
              <span className="font-medium">
                {assets.filter((a) => a.type === "IMAGE").length} Images
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-background/80 px-3 py-1.5 ring-1 ring-border/50">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                role="img"
                aria-label="Video"
              >
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span className="font-medium">
                {assets.filter((a) => a.type === "VIDEO").length} Videos
              </span>
            </div>
          </div>
        </div>
      </div>
      <MarketingAssetsView assets={filteredAssets} tags={tags} />
    </Shell>
  )
}
