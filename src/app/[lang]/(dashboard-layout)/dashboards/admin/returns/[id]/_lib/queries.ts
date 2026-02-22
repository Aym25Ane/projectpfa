"use server"

import { notFound } from "next/navigation"

import type { ReturnBatchDetailWithRelations } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getReturnBatchById(id: number) {
  await requirePermission("returns:view")

  return await unstable_cache(
    async () => {
      try {
        const batch = await db.returnBatch.findUnique({
          where: { id },
          include: {
            admin: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            returns: {
              include: {
                purchase: {
                  include: {
                    product: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                        description: true,
                      },
                    },
                    productVariantAssignment: {
                      include: {
                        productVariant: {
                          include: {
                            color: true,
                            size: true,
                            customType: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        })

        if (!batch) {
          notFound()
        }

        return batch as ReturnBatchDetailWithRelations
      } catch (error) {
        console.error("Error fetching return batch:", error)
        notFound()
      }
    },
    [`return-batch-${id}`],
    {
      revalidate: 30,
      tags: [`return-batch-${id}`, "return-batches"],
    }
  )()
}
