import type { SellerContentHubDictionary, SellerContentItem } from "./types"

export function toDate(value: Date | string | number): Date {
  if (value instanceof Date) {
    return value
  }

  return new Date(value)
}

export function formatRelativeDate(
  date: Date | string | number,
  options: Pick<SellerContentHubDictionary, "locale" | "labels">,
  now: Date = new Date()
): string {
  const resolvedDate = toDate(date)
  const diffMs = now.getTime() - resolvedDate.getTime()
  const day = 24 * 60 * 60 * 1000
  const days = Math.floor(diffMs / day)

  if (days <= 0) return options.labels.today
  if (days === 1) return options.labels.yesterday
  if (days < 7) return options.labels.daysAgo.replace("{count}", String(days))
  if (days < 30) {
    return options.labels.weeksAgo.replace(
      "{count}",
      String(Math.floor(days / 7))
    )
  }

  return resolvedDate.toLocaleDateString(options.locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function formatLongDate(
  date: Date | string | number,
  locale: SellerContentHubDictionary["locale"]
) {
  return toDate(date).toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export function authorName(
  author: SellerContentItem["author"],
  unknownAuthor: string
) {
  return (
    [author.firstName, author.lastName].filter(Boolean).join(" ") ||
    unknownAuthor
  )
}

export function getTypeMeta(dictionary: SellerContentHubDictionary["labels"]) {
  return {
    ANNOUNCEMENT: {
      label: dictionary.announcement,
      short: dictionary.announcement,
      tone: "announcement",
    },
    EDUCATIONAL_POST: {
      label: dictionary.educational,
      short: dictionary.educational,
      tone: "educational",
    },
    VIDEO_TUTORIAL: {
      label: dictionary.video,
      short: dictionary.video,
      tone: "video",
    },
  } as const
}
