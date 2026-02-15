import { promises as fs } from "node:fs"
import path from "node:path"

import { i18n } from "@/configs/i18n"
import { db } from "@/lib/prisma"
import { buildAbsoluteUrl, buildLocalizedPath } from "@/lib/seo"

import type { MetadataRoute } from "next"

async function getBlogSlugs(): Promise<string[]> {
  const candidates = [
    path.join(process.cwd(), "src", "content", "blog"),
    path.join(process.cwd(), "content", "blog"),
  ]

  for (const directory of candidates) {
    try {
      const files = await fs.readdir(directory)
      return files
        .filter((file) => file.endsWith(".md") || file.endsWith(".mdx"))
        .map((file) => file.replace(/\.mdx?$/, ""))
    } catch {
      // Ignore missing content directory.
    }
  }

  return []
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const staticLocalizedPaths = ["/", "/offers", "/blog"]

  const staticEntries: MetadataRoute.Sitemap = i18n.locales.flatMap((locale) =>
    staticLocalizedPaths.map((route) => ({
      url: buildAbsoluteUrl(buildLocalizedPath(route, locale)),
      lastModified: now,
      changeFrequency: route === "/" ? "daily" : "weekly",
      priority: route === "/" ? 1 : 0.8,
    }))
  )

  const offers = await db.product.findMany({
    where: {
      isPublic: true,
      status: "AVAILABLE",
    },
    select: {
      id: true,
      updatedAt: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 5000,
  })

  const offerEntries: MetadataRoute.Sitemap = i18n.locales.flatMap((locale) =>
    offers.map((offer) => ({
      url: buildAbsoluteUrl(buildLocalizedPath(`/offers/${offer.id}`, locale)),
      lastModified: offer.updatedAt,
      changeFrequency: "daily",
      priority: 0.9,
    }))
  )

  const blogSlugs = await getBlogSlugs()

  const blogEntries: MetadataRoute.Sitemap = i18n.locales.flatMap((locale) =>
    blogSlugs.map((slug) => ({
      url: buildAbsoluteUrl(buildLocalizedPath(`/blog/${slug}`, locale)),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    }))
  )

  return [...staticEntries, ...offerEntries, ...blogEntries]
}
