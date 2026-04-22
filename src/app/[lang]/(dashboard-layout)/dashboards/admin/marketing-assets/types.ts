export type MarketingAssetTag = {
  id: string
  name: string
  color: string | null
}

export type MarketingAssetRow = {
  id: string
  title: string | null
  description: string | null
  type: "IMAGE" | "VIDEO"
  isActive: boolean
  url: string
  thumbnailUrl: string | null
  createdAt: Date
  updatedAt: Date
  createdBy: {
    id: string
    firstName: string | null
    lastName: string | null
  }
  tags: MarketingAssetTag[]
  interactionsCount: number
}
