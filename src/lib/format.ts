import { DEFAULT_CURRENCY, DEFAULT_CURRENCY_LOCALE } from "@/configs/currency"

export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions = {},
  locale: string = "en-US"
) {
  if (!date) return ""

  try {
    return new Intl.DateTimeFormat(locale, {
      month: opts.month ?? "long",
      day: opts.day ?? "numeric",
      year: opts.year ?? "numeric",
      ...opts,
    }).format(new Date(date))
  } catch (_err) {
    return ""
  }
}

export function formatPrice(
  price: number | undefined,
  currency: string = DEFAULT_CURRENCY,
  locale: string = DEFAULT_CURRENCY_LOCALE
) {
  if (price === undefined || price === null) return ""

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price)
  } catch (_err) {
    return `${currency} ${price.toFixed(2)}`
  }
}

export function formatRelativeTime(
  date: Date | string | number,
  locale: string = "en-US"
) {
  if (!date) return ""

  try {
    const now = new Date()
    const targetDate = new Date(date)
    const diffInSeconds = Math.floor(
      (now.getTime() - targetDate.getTime()) / 1000
    )

    if (diffInSeconds < 60) {
      return "just now"
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60)
      return `${minutes} minute${minutes > 1 ? "s" : ""} ago`
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600)
      return `${hours} hour${hours > 1 ? "s" : ""} ago`
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400)
      return `${days} day${days > 1 ? "s" : ""} ago`
    } else {
      return formatDate(
        targetDate,
        {
          month: "short",
          day: "numeric",
          year: "numeric",
        },
        locale
      )
    }
  } catch (_err) {
    return ""
  }
}
