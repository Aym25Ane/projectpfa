"use client"

import React, { useMemo, useState } from "react"
import { Search } from "lucide-react"

import type {
  MarketingAsset,
  MarketingAssetTag,
  SellerAssetInteraction,
} from "@prisma/client"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import AssetCard from "./AssetCard"
import AssetDetailModal from "./AssetDetailModal"
import MasonryGrid from "./MasonryGrid"

type AssetWithRelations = MarketingAsset & {
  tags: { tag: MarketingAssetTag }[]
  interactions: SellerAssetInteraction[]
}

export default function MarketingAssetsView({
  assets,
  tags,
}: {
  assets: AssetWithRelations[]
  tags: MarketingAssetTag[]
}) {
  const [activeTab, setActiveTab] = useState("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [selectedAsset, setSelectedAsset] = useState<AssetWithRelations | null>(
    null
  )

  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      // Filter by Search
      const matchesSearch =
        asset.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.description?.toLowerCase().includes(searchQuery.toLowerCase())
      if (searchQuery && !matchesSearch) return false

      // Filter by Tag
      if (selectedTag && !asset.tags.some((t) => t.tag.id === selectedTag))
        return false

      // Filter by Tab (Type/Saved)
      if (activeTab === "IMAGE" && asset.type !== "IMAGE") return false
      if (activeTab === "VIDEO" && asset.type !== "VIDEO") return false
      if (activeTab === "SAVED") {
        const hasSaved = asset.interactions.some((i) => i.status === "SAVED")
        if (!hasSaved) return false
      }

      return true
    })
  }, [assets, activeTab, searchQuery, selectedTag])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full sm:w-auto"
        >
          <TabsList className="bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <TabsTrigger value="ALL">All ({assets.length})</TabsTrigger>
            <TabsTrigger value="IMAGE">
              Images ({assets.filter((a) => a.type === "IMAGE").length})
            </TabsTrigger>
            <TabsTrigger value="VIDEO">
              Videos ({assets.filter((a) => a.type === "VIDEO").length})
            </TabsTrigger>
            <TabsTrigger value="SAVED">
              Saved (
              {
                assets.filter((a) =>
                  a.interactions.some((i) => i.status === "SAVED")
                ).length
              }
              )
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search assets..."
            className="pl-8 bg-background/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Badge
            variant={selectedTag === null ? "default" : "outline"}
            className="cursor-pointer transition-all hover:scale-105"
            onClick={() => setSelectedTag(null)}
          >
            All Tags
          </Badge>
          {tags.map((tag) => (
            <Badge
              key={tag.id}
              variant={selectedTag === tag.id ? "default" : "outline"}
              className="cursor-pointer transition-all hover:scale-105"
              onClick={() => setSelectedTag(tag.id)}
            >
              {tag.name}
            </Badge>
          ))}
        </div>
      )}

      {filteredAssets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="rounded-full bg-muted p-6 mb-4">
            <Search className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold">No assets found</h3>
          <p className="text-muted-foreground mt-2 max-w-sm text-center">
            Try adjusting your search or filters to find what you&apos;re
            looking for.
          </p>
        </div>
      ) : (
        <MasonryGrid>
          {filteredAssets.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              onClick={() => setSelectedAsset(asset)}
            />
          ))}
        </MasonryGrid>
      )}

      <AssetDetailModal
        asset={selectedAsset}
        onClose={() => setSelectedAsset(null)}
      />
    </div>
  )
}
