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

export type SellerContentHubDictionary = {
  locale: string
  pageTitle: string
  pageDescription: string
  banner: {
    featured: string
    regionLabel: string
    goToBanner: string
    previous: string
    next: string
  }
  filters: {
    searchPlaceholder: string
    unreadOnly: string
    all: string
    announcements: string
    educational: string
    videos: string
  }
  feed: {
    pinned: string
    latest: string
    emptyTitle: string
    emptyDescription: string
  }
  detail: {
    title: string
    back: string
    close: string
    noBody: string
  }
  labels: {
    announcement: string
    educational: string
    video: string
    content: string
    pinned: string
    unread: string
    today: string
    yesterday: string
    daysAgo: string
    weeksAgo: string
    unknownAuthor: string
  }
}
