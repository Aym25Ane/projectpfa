"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"
import { z } from "zod"

import { db } from "@/lib/prisma"

import { ensureSellerProductAccess } from "../../_lib/access"

const commentSchema = z.object({
  productId: z.number().int().positive(),
  content: z
    .string()
    .trim()
    .min(1, "Comment is required")
    .max(500, "Comment is too long"),
})

const deleteSchema = z.object({
  productId: z.number().int().positive(),
  commentId: z.number().int().positive(),
})

export async function toggleProductLike(productIdInput: number) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const productId = Number(productIdInput)
  if (!Number.isInteger(productId) || productId <= 0) {
    return { success: false, error: "invalid_product" } as const
  }

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  const existingReaction = await db.productReaction.findUnique({
    where: {
      productId_userId: {
        productId,
        userId: session.user.id,
      },
    },
  })

  try {
    if (existingReaction) {
      await db.productReaction.delete({
        where: {
          productId_userId: {
            productId,
            userId: session.user.id,
          },
        },
      })
    } else {
      await db.productReaction.create({
        data: {
          productId,
          userId: session.user.id,
        },
      })
    }

    const likeCount = await db.productReaction.count({
      where: { productId },
    })

    revalidateTag(`product-${productId}`)
    revalidateTag(`user-${session.user.id}`)

    return {
      success: true,
      liked: !existingReaction,
      likeCount,
    } as const
  } catch (error) {
    console.error("toggleProductLike error", error)
    return { success: false, error: "unknown" } as const
  }
}

export async function addProductComment(input: {
  productId: number
  content: string
}) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const parsed = commentSchema.safeParse({
    productId: input.productId,
    content: input.content,
  })

  if (!parsed.success) {
    return { success: false, error: "validation" } as const
  }

  const { productId, content } = parsed.data

  const hasAccess = await ensureSellerProductAccess(productId, session.user.id)
  if (!hasAccess) {
    return { success: false, error: "not_found" } as const
  }

  try {
    const created = await db.productComment.create({
      data: {
        productId,
        userId: session.user.id,
        content,
      },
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
    })

    const fullName = [created.user?.firstName, created.user?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim()

    const commentCount = await db.productComment.count({
      where: { productId },
    })

    revalidateTag(`product-${productId}`)
    revalidateTag(`user-${session.user.id}`)

    return {
      success: true,
      comment: {
        id: created.id,
        content: created.content,
        createdAt: created.createdAt,
        viewerCanDelete: true,
        author: {
          id: created.userId,
          name: fullName || created.user?.id || "",
          avatar: created.user?.image ?? null,
        },
      },
      commentCount,
    } as const
  } catch (error) {
    console.error("addProductComment error", error)
    return { success: false, error: "unknown" } as const
  }
}

export async function deleteProductComment(input: {
  productId: number
  commentId: number
}) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: "unauthenticated" } as const
  }

  const parsed = deleteSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: "validation" } as const
  }

  const { productId, commentId } = parsed.data

  const existing = await db.productComment.findUnique({
    where: { id: commentId },
    select: { id: true, userId: true, productId: true },
  })

  if (!existing || existing.productId !== productId) {
    return { success: false, error: "not_found" } as const
  }

  if (existing.userId !== session.user.id) {
    return { success: false, error: "forbidden" } as const
  }

  try {
    await db.productComment.delete({ where: { id: commentId } })

    const commentCount = await db.productComment.count({
      where: { productId },
    })

    revalidateTag(`product-${productId}`)
    revalidateTag(`user-${session.user.id}`)

    return { success: true, commentCount } as const
  } catch (error) {
    console.error("deleteProductComment error", error)
    return { success: false, error: "unknown" } as const
  }
}
