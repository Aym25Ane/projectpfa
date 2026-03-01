import { AutomatedReminderType } from "@prisma/client"

import type {
  ProductInventorySnapshot,
  SellerRecipient,
  WhatsappReminderPageData,
} from "../types"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export const WHATSAPP_REMINDER_TYPE = AutomatedReminderType.WHATSAPP_STOCK

export async function getWhatsappReminderPageData(): Promise<WhatsappReminderPageData> {
  await requirePermission("automation:manage")

  const reminder = await db.automatedReminder.findFirst({
    where: { type: WHATSAPP_REMINDER_TYPE },
    include: {
      products: {
        orderBy: { priority: "asc" },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  })

  const productIds =
    reminder?.products.map((product) => product.productId) ?? []

  const [productOptions, selectedInventory, runs, sellerRecipients] =
    await Promise.all([
      db.product.findMany({
        select: { id: true, name: true, code: true, images: true },
        orderBy: { name: "asc" },
      }),
      getProductInventorySnapshots(productIds),
      reminder
        ? db.automatedReminderRun.findMany({
            where: { reminderId: reminder.id },
            orderBy: { scheduledFor: "desc" },
            take: 20,
          })
        : Promise.resolve([]),
      getSellerRecipients(),
    ])

  return {
    reminder: reminder
      ? {
          id: reminder.id,
          isEnabled: reminder.isEnabled,
          provider: reminder.provider,
          senderPhoneNumberId: reminder.whatsAppGroupId,
          sendTimeUtc: reminder.sendTimeUtc,
          timezone: reminder.timezone,
          skipWeekends: reminder.skipWeekends,
          introText: reminder.introText,
          lastRunAt: reminder.lastRunAt,
          nextRunAt: reminder.nextRunAt,
          products: reminder.products.map((product) => ({
            productId: product.productId,
            priority: product.priority,
            customNote: product.customNote,
          })),
        }
      : null,
    productOptions: productOptions.map((product) => ({
      id: product.id,
      name: product.name,
      code: product.code,
      images: product.images ?? [],
    })),
    selectedInventory,
    runs: runs.map((run) => ({
      id: run.id,
      scheduledFor: run.scheduledFor,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      status: run.status,
      productCount: run.productCount,
      errorMessage: run.errorMessage,
    })),
    sellerRecipients,
  }
}

export async function getProductInventorySnapshots(
  productIds: number[]
): Promise<ProductInventorySnapshot[]> {
  await requirePermission("automation:manage")

  if (productIds.length === 0) {
    return []
  }

  const orderMap = new Map<number, number>(
    productIds.map((productId, index) => [productId, index])
  )

  const products = await db.product.findMany({
    where: {
      id: {
        in: productIds,
      },
    },
    include: {
      productVariantAssignments: {
        include: {
          productVariant: {
            include: {
              color: true,
              size: true,
              customType: true,
            },
          },
          mainStock: true,
          warehouseStocks: true,
        },
      },
    },
  })

  const snapshots: ProductInventorySnapshot[] = products.map((product) => {
    const variants = product.productVariantAssignments.map((assignment) => {
      const variant = assignment.productVariant

      const mainQuantity = assignment.mainStock?.quantity ?? 0
      const mainReserved = assignment.mainStock?.reservedQuantity ?? 0
      const warehouseQuantity = assignment.warehouseStocks.reduce(
        (total, stock) => total + stock.quantity,
        0
      )
      const warehouseReserved = assignment.warehouseStocks.reduce(
        (total, stock) => total + (stock.reservedQuantity ?? 0),
        0
      )
      const available = Math.max(
        0,
        mainQuantity + warehouseQuantity - (mainReserved + warehouseReserved)
      )

      return {
        variantAssignmentId: assignment.id,
        variantName: resolveVariantName(variant.name, {
          color: variant.color?.name,
          size: variant.size?.name,
          customType: variant.customType?.name,
          customValue: variant.customValue ?? undefined,
        }),
        availableQuantity: available,
      }
    })

    const totalAvailable = variants.reduce(
      (total, current) => total + current.availableQuantity,
      0
    )

    return {
      productId: product.id,
      name: product.name,
      code: product.code,
      variants: variants.sort(
        (a, b) => b.availableQuantity - a.availableQuantity
      ),
      totalAvailable,
      primaryImageUrl: product.images?.[0] ?? null,
    }
  })

  snapshots.sort(
    (a, b) =>
      (orderMap.get(a.productId) ?? 0) - (orderMap.get(b.productId) ?? 0)
  )

  return snapshots
}

export async function getSellerRecipients(): Promise<SellerRecipient[]> {
  await requirePermission("automation:manage")

  const sellers = await db.user.findMany({
    where: {
      userRoles: {
        some: {
          role: {
            permissions: {
              some: {
                permission: {
                  name: "dashboard:seller:access",
                },
              },
            },
          },
        },
      },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      secondaryPhone: true,
      whatsappNumber: true,
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  })

  return sellers.map((seller) => ({
    id: seller.id,
    fullName: `${seller.firstName} ${seller.lastName}`.trim(),
    phone: seller.phone || null,
    secondaryPhone: seller.secondaryPhone || null,
    whatsappNumber: seller.whatsappNumber || null,
  }))
}

function resolveVariantName(
  fallbackName: string,
  options: {
    color?: string
    size?: string
    customType?: string
    customValue?: string
  }
) {
  if (options.color && options.size) {
    return `${options.color} - ${options.size}`
  }

  if (options.customType && options.customValue) {
    return `${options.customType}: ${options.customValue}`
  }

  return fallbackName
}
