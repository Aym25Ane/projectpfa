"use server"

import { revalidateTag, unstable_noStore } from "next/cache"
import { auth } from "@/auth"

import type { CreateContentSchema, UpdateContentSchema } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function createContent(input: CreateContentSchema) {
  await requirePermission("content:create")

  unstable_noStore()

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { data: null, error: "Not authenticated" }
    }

    const content = await db.content.create({
      data: {
        type: input.type,
        title: input.title,
        summary: input.summary ?? null,
        body: input.body ?? null,
        videoUrl: input.videoUrl ?? null,
        coverImage: input.coverImage ?? null,
        backgroundColor: input.backgroundColor ?? null,
        isPinned: input.isPinned,
        status: input.status,
        authorId: session.user.id,
      },
    })

    revalidateTag("content")
    revalidateTag("seller-content-banners")

    return {
      data: content,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateContent(input: UpdateContentSchema) {
  await requirePermission("content:update")

  unstable_noStore()

  try {
    const { id, ...updateData } = input

    const content = await db.content.update({
      where: { id },
      data: {
        type: updateData.type,
        title: updateData.title,
        summary: updateData.summary ?? null,
        body: updateData.body ?? null,
        videoUrl: updateData.videoUrl ?? null,
        coverImage: updateData.coverImage ?? null,
        backgroundColor: updateData.backgroundColor ?? null,
        isPinned: updateData.isPinned,
        status: updateData.status,
      },
    })

    revalidateTag("content")
    revalidateTag(`content-${id}`)
    revalidateTag("seller-content-banners")

    return {
      data: content,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function deleteContent(input: { ids: string[] }) {
  await requirePermission("content:delete")

  unstable_noStore()

  try {
    await db.content.deleteMany({
      where: { id: { in: input.ids } },
    })

    revalidateTag("content")
    revalidateTag("seller-content-banners")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function toggleContentPin(input: {
  ids: string[]
  isPinned: boolean
}) {
  await requirePermission("content:update")

  unstable_noStore()

  try {
    await db.content.updateMany({
      where: { id: { in: input.ids } },
      data: { isPinned: input.isPinned },
    })

    revalidateTag("content")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}

export async function updateContentStatus(input: {
  ids: string[]
  status: "DRAFT" | "PUBLISHED"
}) {
  await requirePermission("content:update")

  unstable_noStore()

  try {
    await db.content.updateMany({
      where: { id: { in: input.ids } },
      data: { status: input.status },
    })

    revalidateTag("content")
    revalidateTag("seller-content-banners")

    return {
      data: null,
      error: null,
    }
  } catch (err) {
    return {
      data: null,
      error: getErrorMessage(err),
    }
  }
}
