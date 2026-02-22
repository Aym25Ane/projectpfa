"use server"

import { notFound } from "next/navigation"

import type { PurchaseBatchDetailWithRelations } from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import { unstable_cache } from "@/lib/unstable-cache"

export async function getPurchaseBatchById(id: number) {
  await requirePermission("purchases:view")

  return await unstable_cache(
    async () => {
      try {
        const batch = await db.purchaseBatch.findUnique({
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
            purchases: {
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
              orderBy: {
                createdAt: "asc",
              },
            },
          },
        })

        if (!batch) {
          notFound()
        }

        return batch as PurchaseBatchDetailWithRelations
      } catch (error) {
        console.error("Error fetching purchase batch:", error)
        notFound()
      }
    },
    [`purchase-batch-${id}`],
    {
      revalidate: 30,
      tags: [`purchase-batch-${id}`, "purchase-batches"],
    }
  )()
}
