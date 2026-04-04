"use server"

import { unstable_cache } from "next/cache"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"
import {
  buildProductVisibilityWhere,
  loadSellerVisibilityContext,
} from "@/lib/seller-visibility"

export async function getProductDetails(
  productId: number,
  warehouseId?: number
) {
  await requirePermission("inventory:view")
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const sellerContext = await loadSellerVisibilityContext(session.user.id)
  const visibleWarehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      isVisibleToSeller: true,
    },
    select: {
      id: true,
      name: true,
      city: true,
    },
    orderBy: { name: "asc" },
  })

  const visibleWarehouseIds = visibleWarehouses.map((warehouse) => warehouse.id)

  if (visibleWarehouseIds.length === 0) {
    return null
  }

  if (warehouseId !== undefined && !visibleWarehouseIds.includes(warehouseId)) {
    return null
  }

  const selectedWarehouseId =
    warehouseId !== undefined && visibleWarehouseIds.includes(warehouseId)
      ? warehouseId
      : undefined
  const selectedWarehouseName = selectedWarehouseId
    ? (visibleWarehouses.find(
        (warehouse) => warehouse.id === selectedWarehouseId
      )?.name ?? null)
    : null

  return await unstable_cache(
    async () => {
      const product = await db.product.findFirst({
        where: {
          id: productId,
          ...buildProductVisibilityWhere(sellerContext),
        },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          specialSellerPrices: {
            where: {
              sellerId: sellerContext.sellerId,
            },
            select: {
              price: true,
            },
          },
          productVariantAssignments: {
            include: {
              productVariant: {
                include: {
                  color: true,
                  size: true,
                  customType: true,
                },
              },
              warehouseStocks: selectedWarehouseId
                ? {
                    where: {
                      warehouseId: selectedWarehouseId,
                    },
                    include: {
                      warehouse: {
                        select: {
                          id: true,
                          name: true,
                          city: true,
                        },
                      },
                    },
                  }
                : {
                    where: {
                      warehouseId: {
                        in: visibleWarehouseIds,
                      },
                    },
                    include: {
                      warehouse: {
                        select: {
                          id: true,
                          name: true,
                          city: true,
                        },
                      },
                    },
                  },
            },
          },
        },
      })

      if (!product) return null

      // Cast to any to handle complex Prisma includes
      const productWithRelations = product as any
      const baseSellingPrice = productWithRelations.sellingPrice
      const specialSellerPrice =
        productWithRelations.specialSellerPrices?.[0]?.price ?? null
      const effectiveSellerCost = specialSellerPrice ?? baseSellingPrice
      const ratingStars = productWithRelations.ratingStars ?? 0
      const oldPrice = productWithRelations.oldPrice ?? null

      const [likeCount, currentReaction, commentRecords, commentCount] =
        await Promise.all([
          db.productReaction.count({ where: { productId } }),
          db.productReaction.findUnique({
            where: {
              productId_userId: {
                productId,
                userId: session.user.id,
              },
            },
          }),
          db.productComment.findMany({
            where: { productId },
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
            orderBy: { createdAt: "desc" },
            take: 20,
          }),
          db.productComment.count({ where: { productId } }),
        ])

      // Transform to seller-friendly format
      return {
        id: productWithRelations.id,
        name: productWithRelations.name,
        code: productWithRelations.code,
        description: productWithRelations.description,
        images: productWithRelations.images,
        video: productWithRelations.video,
        status: productWithRelations.status,
        variantType: productWithRelations.variantType,
        // Seller sees special price when available, otherwise base selling price
        sellerCost: effectiveSellerCost,
        baseSellingPrice,
        specialSellerPrice,
        oldPrice,
        ratingStars,
        category: productWithRelations.category,
        variants: productWithRelations.productVariantAssignments.map(
          (assignment: any) => ({
            variantAssignmentId: assignment.id,
            variantId: assignment.productVariantId,
            sku: null, // SKU is in barcode relationship, simplify for now
            barcode: null, // Barcode is separate model, simplify for now
            variant: assignment.productVariant,
            // Stock info for the selected warehouse or all warehouses
            stocks: assignment.warehouseStocks.map((stock: any) => ({
              warehouseId: stock.warehouseId,
              quantity: stock.quantity,
              reservedQuantity: stock.reservedQuantity,
              availableQuantity: stock.quantity - stock.reservedQuantity,
              lastMovementAt: stock.updatedAt, // Use updatedAt as proxy for last movement
              warehouse: stock.warehouse,
            })),
          })
        ),
        warehouseScopes: visibleWarehouses,
        selectedWarehouseId,
        selectedWarehouseName,
        // Calculate totals
        totalStock: productWithRelations.productVariantAssignments.reduce(
          (total: number, assignment: any) => {
            return (
              total +
              assignment.warehouseStocks.reduce(
                (stockTotal: number, stock: any) => stockTotal + stock.quantity,
                0
              )
            )
          },
          0
        ),
        availableStock: productWithRelations.productVariantAssignments.reduce(
          (total: number, assignment: any) => {
            return (
              total +
              assignment.warehouseStocks.reduce(
                (stockTotal: number, stock: any) =>
                  stockTotal + (stock.quantity - stock.reservedQuantity),
                0
              )
            )
          },
          0
        ),
        feedback: {
          likeCount,
          commentCount,
          likedByViewer: Boolean(currentReaction),
          comments: commentRecords.map(
            (comment: (typeof commentRecords)[number]) => {
              const fullName = [comment.user?.firstName, comment.user?.lastName]
                .filter(Boolean)
                .join(" ")
                .trim()

              return {
                id: comment.id,
                content: comment.content,
                createdAt: comment.createdAt,
                viewerCanDelete: comment.userId === session.user.id,
                author: {
                  id: comment.userId,
                  name: fullName || comment.user?.id || "",
                  avatar: comment.user?.image ?? null,
                },
              }
            }
          ),
        },
      }
    },
    [
      `product-details-${productId}-${selectedWarehouseId ?? "all"}-${session.user.id}-${sellerContext.sellerType}-${visibleWarehouseIds.join(",")}`,
    ],
    {
      tags: [
        `product-${productId}`,
        `user-${session.user.id}`,
        `seller-${sellerContext.sellerId}`,
        ...visibleWarehouseIds.map(
          (warehouseEntryId) => `warehouse-${warehouseEntryId}`
        ),
      ],
      revalidate: 300, // 5 minutes
    }
  )()
}

export async function getProductVariantStock(
  variantAssignmentId: number,
  warehouseId?: number
) {
  await requirePermission("inventory:view")
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const sellerContext = await loadSellerVisibilityContext(session.user.id)
  const visibleWarehouses = await db.warehouse.findMany({
    where: {
      isActive: true,
      isVisibleToSeller: true,
    },
    select: { id: true },
  })
  const visibleWarehouseIds = visibleWarehouses.map((warehouse) => warehouse.id)

  if (visibleWarehouseIds.length === 0) {
    return []
  }

  if (warehouseId !== undefined && !visibleWarehouseIds.includes(warehouseId)) {
    return []
  }

  return await unstable_cache(
    async () => {
      const productAssignment = await db.productVariantAssignment.findFirst({
        where: {
          id: variantAssignmentId,
          product: buildProductVisibilityWhere(sellerContext),
        },
        select: { id: true },
      })

      if (!productAssignment) {
        return []
      }

      const stocks = await db.warehouseStock.findMany({
        where: {
          productVariantAssignmentId: variantAssignmentId,
          warehouseId:
            warehouseId !== undefined
              ? warehouseId
              : {
                  in: visibleWarehouseIds,
                },
        },
        include: {
          warehouse: {
            select: {
              id: true,
              name: true,
              city: true,
            },
          },
        },
      })

      return stocks.map((stock: any) => ({
        warehouseId: stock.warehouseId,
        warehouse: stock.warehouse,
        quantity: stock.quantity,
        reservedQuantity: stock.reservedQuantity,
        availableQuantity: stock.quantity - stock.reservedQuantity,
        lastMovementAt: stock.updatedAt, // Use updatedAt as proxy for last movement
      }))
    },
    [
      `variant-stock-${variantAssignmentId}-${warehouseId}-${sellerContext.sellerType}-${sellerContext.sellerId}`,
    ],
    {
      tags: [
        `variant-${variantAssignmentId}`,
        `seller-${sellerContext.sellerId}`,
      ],
      revalidate: 300,
    }
  )()
}
