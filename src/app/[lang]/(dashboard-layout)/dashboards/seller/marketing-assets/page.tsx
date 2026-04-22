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
    <Shell className="h-full gap-6 p-4 lg:p-8">
      <div className="relative overflow-hidden rounded-xl border border-border/40 bg-gradient-to-br from-primary/5 via-background to-primary/10 px-4 py-5 md:px-6 md:py-6">
        <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/5 blur-2xl" />
        <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-primary/5 blur-2xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/20">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-0.5">
              <h1 className="text-xl font-bold tracking-tight md:text-2xl">
                Marketing Assets
              </h1>
              <p className="text-xs text-muted-foreground md:text-sm">
                Discover, save, and download assets to promote your store.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:justify-end">
            <div className="flex items-center gap-1.5 rounded-full bg-background/80 px-2.5 py-1 ring-1 ring-border/50">
              <Image className="h-3.5 w-3.5" />
              <span className="font-medium leading-none">
                {assets.filter((a) => a.type === "IMAGE").length} Images
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-background/80 px-2.5 py-1 ring-1 ring-border/50">
              <svg
                className="h-3.5 w-3.5"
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
              <span className="font-medium leading-none">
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
