"use server"

import { revalidateTag, unstable_noStore } from "next/cache"

import type { CreateBannerSchema, UpdateBannerSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createBanner(input: CreateBannerSchema) {
  await requirePermission("content:create")

  unstable_noStore()

  try {
    const banner = await db.banner.create({
      data: {
        title: input.title,
        description: input.description ?? "",
        imageUrl: input.imageUrl ?? null,
        backgroundColor: input.backgroundColor ?? null,
        textColor: input.textColor ?? null,
        ctaLabel: input.ctaLabel ?? null,
        ctaLink: input.ctaLink ?? null,
        priority: input.priority,
        isActive: input.isActive,
      },
    })

    revalidateTag("banners")
    revalidateTag("seller-content-banners")

    return { data: banner, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

export async function updateBanner(input: UpdateBannerSchema) {
  await requirePermission("content:update")

  unstable_noStore()

  try {
    const { id, ...data } = input

    const banner = await db.banner.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description ?? "",
        imageUrl: data.imageUrl ?? null,
        backgroundColor: data.backgroundColor ?? null,
        textColor: data.textColor ?? null,
        ctaLabel: data.ctaLabel ?? null,
        ctaLink: data.ctaLink ?? null,
        priority: data.priority,
        isActive: data.isActive,
      },
    })

    revalidateTag("banners")
    revalidateTag(`banner-${id}`)
    revalidateTag("seller-content-banners")

    return { data: banner, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

export async function deleteBanners(input: { ids: string[] }) {
  await requirePermission("content:delete")

  unstable_noStore()

  try {
    await db.banner.deleteMany({
      where: { id: { in: input.ids } },
    })

    revalidateTag("banners")
    revalidateTag("seller-content-banners")

    return { data: null, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}

export async function toggleBannerActive(input: {
  ids: string[]
  isActive: boolean
}) {
  await requirePermission("content:update")

  unstable_noStore()

  try {
    await db.banner.updateMany({
      where: { id: { in: input.ids } },
      data: { isActive: input.isActive },
    })

    revalidateTag("banners")
    revalidateTag("seller-content-banners")

    return { data: null, error: null }
  } catch (err) {
    return { data: null, error: getErrorMessage(err) }
  }
}
