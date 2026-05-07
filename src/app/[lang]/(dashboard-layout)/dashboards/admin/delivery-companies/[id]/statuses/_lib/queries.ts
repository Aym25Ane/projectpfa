import "server-only"

import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export async function getDeliveryCompanyWithStatuses(companyId: number) {
  await requirePermission("delivery-companies:view")

  const company = await db.deliveryCompany.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      name: true,
      code: true,
      isActive: true,
      statuses: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          statusMapping: {
            select: {
              id: true,
              internalStatus: true,
            },
          },
          _count: {
            select: {
              deliveryOrdersWithStatus: true,
              statusHistoryEntries: true,
            },
          },
        },
      },
      _count: {
        select: {
          statuses: { where: { isActive: true } },
          deliveryOrders: true,
        },
      },
    },
  })

  if (!company) {
    notFound()
  }

  return company
}

export type DeliveryCompanyWithStatuses = Awaited<
  ReturnType<typeof getDeliveryCompanyWithStatuses>
>

export type DeliveryCompanyStatusWithRelations =
  DeliveryCompanyWithStatuses["statuses"][number]
