export type SellerMarketingTag = {
  id: string
  name: string
  slug: string
}

export type SellerMarketingAssetCard = {
  id: string
  type: "IMAGE" | "VIDEO"
  imageUrl: string | null
  videoThumbnail: string | null
  videoEmbedUrl: string | null
  title: string
  description: string | null
  videoUrl: string | null
  tags: SellerMarketingTag[]
  interaction: {
    status: "NONE" | "SAVED" | "IN_PROGRESS" | "COMPLETED"
    notes: string | null
    savedAt: Date | null
    downloadedAt: Date | null
  }
  createdAt: Date
}
