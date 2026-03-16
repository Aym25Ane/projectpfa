"use server"

import { revalidateTag, unstable_noStore } from "next/cache"
import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { getErrorMessage } from "@/lib/handle-error"
import { db } from "@/lib/prisma"

export async function markContentAsRead(contentId: string) {
  await requirePermission("content:view")

  unstable_noStore()

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { error: "Not authenticated" }
    }

    const userId = session.user.id

    // Upsert to avoid duplicates
    await db.contentReadReceipt.upsert({
      where: {
        contentId_userId: {
          contentId,
          userId,
        },
      },
      create: {
        contentId,
        userId,
      },
      update: {},
    })

    revalidateTag(`seller-content-${userId}`)
    revalidateTag(`content-${contentId}`)

    return { error: null }
  } catch (err) {
    return { error: getErrorMessage(err) }
  }
}
