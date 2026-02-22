"use server"

import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import { ensureSellerProductAccess } from "./access"

const PAGE_SIZE = 30

function buildFullName(
  firstName?: string | null,
  lastName?: string | null,
  fallbackId?: string | null
) {
  const parts = [firstName, lastName].filter(Boolean) as string[]
  if (parts.length > 0) {
    return parts.join(" ")
  }

  return fallbackId ?? ""
}

export async function fetchProductLikes(params: {
  productId: number
  cursor?: number
}) {
  await requirePermission("inventory:view")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const productId = Number(params.productId)
  if (!Number.isInteger(productId) || productId <= 0) {
    return { success: false, error: "invalid_product" } as const
  }

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  const reactions = await db.productReaction.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          image: true,
        },
      },
    },
    take: PAGE_SIZE + 1,
    ...(params.cursor
      ? {
          cursor: { id: params.cursor },
          skip: 1,
        }
      : {}),
  })

  const hasMore = reactions.length > PAGE_SIZE
  const items = hasMore ? reactions.slice(0, PAGE_SIZE) : reactions

  const users = items.map((reaction) => {
    const name = buildFullName(
      reaction.user?.firstName,
      reaction.user?.lastName,
      reaction.user?.id
    )

    return {
      id: reaction.userId,
      name,
      avatar: reaction.user?.image ?? null,
      createdAt: reaction.createdAt,
      isViewer: reaction.userId === session.user.id,
    }
  })

  const nextCursor = hasMore ? (reactions[PAGE_SIZE]?.id ?? null) : null

  return {
    success: true,
    users,
    nextCursor,
  } as const
}

export async function fetchProductComments(params: {
  productId: number
  cursor?: number
}) {
  await requirePermission("inventory:view")

  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const productId = Number(params.productId)
  if (!Number.isInteger(productId) || productId <= 0) {
    return { success: false, error: "invalid_product" } as const
  }

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  const comments = await db.productComment.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          image: true,
        },
      },
    },
    take: PAGE_SIZE + 1,
    ...(params.cursor
      ? {
          cursor: { id: params.cursor },
          skip: 1,
        }
      : {}),
  })

  const hasMore = comments.length > PAGE_SIZE
  const items = hasMore ? comments.slice(0, PAGE_SIZE) : comments

  const enriched = items.map((comment) => {
    const name = buildFullName(
      comment.user?.firstName,
      comment.user?.lastName,
      comment.user?.id
    )

    return {
      id: comment.id,
      content: comment.content,
      createdAt: comment.createdAt,
      author: {
        id: comment.userId,
        name,
        avatar: comment.user?.image ?? null,
      },
      viewerCanDelete: comment.userId === session.user.id,
    }
  })

  const nextCursor = hasMore ? (comments[PAGE_SIZE]?.id ?? null) : null

  return {
    success: true,
    comments: enriched,
    nextCursor,
  } as const
}
