"use server"

import { revalidateTag, unstable_noStore } from "next/cache"
import { auth } from "@/auth"

import type {
  CreateMarketingAssetSchema,
  UpdateMarketingAssetSchema,
} from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

import { normalizeMarketingVideoData } from "./validations"

function buildAssetPayload(
  input: CreateMarketingAssetSchema | UpdateMarketingAssetSchema
) {
  if (input.type === "IMAGE") {
    return {
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      isActive: input.isActive,
      url: input.url,
      thumbnailUrl: input.thumbnailUrl ?? input.url,
    }
  }

  const normalizedVideo = normalizeMarketingVideoData(input.url)

  return {
    title: input.title,
    description: input.description ?? null,
    type: input.type,
    isActive: input.isActive,
    url: input.url,
    thumbnailUrl: normalizedVideo?.videoThumbnail ?? null,
  }
}

export async function createMarketingAsset(input: CreateMarketingAssetSchema) {
  await requirePermission("marketing-assets:manage")

  unstable_noStore()

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Not authenticated" }
    }

    // Handle tag creation/connection
    // The client might send existing tag IDs or new tag names
    const resolvedTagIds = await resolveTags(input.tagIds)

    const created = await db.marketingAsset.create({
      data: {
        ...buildAssetPayload(input),
        createdById: session.user.id,
        tags: {
          create: resolvedTagIds.map((tagId) => ({ tagId })),
        },
      },
    })

    revalidateTag("marketing-assets")
    revalidateTag("marketing-asset-tags")

    return { data: created, error: null }
  } catch (error) {
    return { data: null, error: getErrorMessage(error) }
  }
}

export async function updateMarketingAsset(input: UpdateMarketingAssetSchema) {
  await requirePermission("marketing-assets:manage")

  unstable_noStore()

  try {
    const { id, tagIds } = input

    const resolvedTagIds = await resolveTags(tagIds)

    const updated = await db.marketingAsset.update({
      where: { id },
      data: {
        ...buildAssetPayload(input),
        tags: {
          deleteMany: {},
          create: resolvedTagIds.map((tagId) => ({ tagId })),
        },
      },
    })

    revalidateTag("marketing-assets")
    revalidateTag(`marketing-asset-${id}`)

    return { data: updated, error: null }
  } catch (error) {
    return { data: null, error: getErrorMessage(error) }
  }
}

async function resolveTags(clientTags: string[]): Promise<string[]> {
  if (!clientTags || clientTags.length === 0) return []

  const resolvedIds: string[] = []

  for (const tagString of clientTags) {
    // Check if it's an existing ID first
    const existingById = await db.marketingAssetTag.findUnique({
      where: { id: tagString },
    })

    if (existingById) {
      resolvedIds.push(existingById.id)
      continue
    }

    // It's not an existing ID, so it might be a name (either existing name or totally new)
    // Check if a tag with this name already exists
    const existingByName = await db.marketingAssetTag.findUnique({
      where: { name: tagString },
    })

    if (existingByName) {
      resolvedIds.push(existingByName.id)
      continue
    }

    // Doesn't exist by ID or Name, so create it
    const newTag = await db.marketingAssetTag.create({
      data: { name: tagString },
    })
    resolvedIds.push(newTag.id)
  }

  return resolvedIds
}

export async function deleteMarketingAssets(input: { ids: string[] }) {
  await requirePermission("marketing-assets:manage")

  unstable_noStore()

  try {
    await db.marketingAsset.deleteMany({
      where: { id: { in: input.ids } },
    })

    revalidateTag("marketing-assets")

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: getErrorMessage(error) }
  }
}

export async function setMarketingAssetStatus(input: {
  ids: string[]
  isActive: boolean
}) {
  await requirePermission("marketing-assets:manage")

  unstable_noStore()

  try {
    await db.marketingAsset.updateMany({
      where: { id: { in: input.ids } },
      data: { isActive: input.isActive },
    })

    revalidateTag("marketing-assets")

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: getErrorMessage(error) }
  }
}
