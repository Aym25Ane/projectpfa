export type SellerContentItem = {
  id: string
  type: string
  title: string
  summary: string | null
  body: string | null
  videoUrl: string | null
  coverImage: string | null
  backgroundColor: string | null
  isPinned: boolean
  createdAt: Date
  updatedAt: Date
  author: {
    id: string
    firstName: string | null
    lastName: string | null
  }
  isRead: boolean
}

export type SellerContentBanner = {
  id: string
  title: string
  message: string
  imageUrl: string | null
  backgroundColor: string | null
  textColor: string | null
  ctaLabel: string | null
  ctaLink: string | null
  priority: number
  createdAt: Date
}
