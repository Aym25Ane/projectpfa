import { i18n } from "@/configs/i18n"

import type { Metadata } from "next"

const DEFAULT_SITE_URL = "https://marocaffiliate.com"

export function getSiteUrl(): URL {
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.BASE_URL ?? DEFAULT_SITE_URL

  try {
    return new URL(configuredUrl)
  } catch {
    return new URL(DEFAULT_SITE_URL)
  }
}

export function buildLocalizedPath(pathname: string, locale: string): string {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`
  return `/${locale}${normalized === "/" ? "" : normalized}`
}

export function buildAbsoluteUrl(pathname: string): string {
  return new URL(pathname, getSiteUrl()).toString()
}

export function getLocaleAlternates(pathname: string): Record<string, string> {
  return Object.fromEntries(
    i18n.locales.map((locale) => [
      locale,
      buildAbsoluteUrl(buildLocalizedPath(pathname, locale)),
    ])
  )
}

export function createCanonicalMetadata({
  locale,
  pathname,
  title,
  description,
  noIndex = false,
}: {
  locale: string
  pathname: string
  title: string
  description: string
  noIndex?: boolean
}): Metadata {
  const canonicalPath = buildLocalizedPath(pathname, locale)

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: getLocaleAlternates(pathname),
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        }
      : {
          index: true,
          follow: true,
        },
  }
}
