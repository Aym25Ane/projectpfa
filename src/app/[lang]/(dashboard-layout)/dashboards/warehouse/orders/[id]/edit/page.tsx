import * as React from "react"
import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"
import { db } from "@/lib/prisma"

import { Skeleton } from "@/components/ui/skeleton"
import { SellerOrderCreation } from "@/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation"
import {
  ensureSingleOrderSplitGroup,
  getOrderForEdit,
  getSplitOrderGroupForEdit,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries"

interface EditOrderPageProps {
  params: Promise<{
    id: string
    lang: LocaleType
  }>
}

export default async function WarehouseEditOrderPage(props: EditOrderPageProps) {
  const params = await props.params
  const orderId = parseInt(params.id)
  const locale = params.lang

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  const order = await getOrderForEdit(orderId)

  if (!order) {
    notFound()
  }

  if (order.fulfillmentWarehouseId !== warehouse.id) {
    notFound()
  }

  if (
    order.status === "IN_DELIVERY" ||
    order.status === "COMPLETED" ||
    order.status === "RETURNED" ||
    order.status === "CANCELLED"
  ) {
    redirect(`/dashboards/warehouse/orders/${orderId}`)
  }

  const splitGroupId = await ensureSingleOrderSplitGroup(orderId)
  if (!splitGroupId) {
    redirect(`/dashboards/warehouse/orders/${orderId}`)
  }

  const splitGroupData = await getSplitOrderGroupForEdit(orderId)
  if (!splitGroupData) {
    notFound()
  }

  const fullDictionary = await getDictionary(locale)
  const editDictionary = fullDictionary.adminDashboard.orders?.edit
  const createDictionary = fullDictionary.adminDashboard.orders?.create

  return (
    <div className="p-2 sm:p-4">
      <Suspense fallback={<EditOrderPageSkeleton />}>
        <SellerOrderCreation
          context="admin"
          locale={locale}
          dictionary={createDictionary}
          editDictionary={editDictionary}
          splitOrderEdit={{
            splitGroupId: splitGroupData.splitGroupId,
            sellerId: splitGroupData.sellerId,
            sourceOrderId: splitGroupData.sourceOrderId,
            sourceOrderNumber: splitGroupData.sourceOrderNumber,
            orderCount: splitGroupData.orderCount,
            originalWarehouseIds: splitGroupData.originalWarehouseIds,
            stockCredits: splitGroupData.stockCredits,
            paymentMethod: splitGroupData.paymentMethod,
            paymentStatus: splitGroupData.paymentStatus,
            initialStatus: splitGroupData.initialStatus,
            initialCustomerInfo: {
              id: splitGroupData.customer.id,
              name: splitGroupData.customer.name || "",
              phone: splitGroupData.customer.phone,
              address: splitGroupData.address,
              city: splitGroupData.destinationCityName || "",
              cityId: splitGroupData.destinationCityId ?? undefined,
            },
            initialRouteContext: splitGroupData.destinationCityId
              ? {
                  city: splitGroupData.destinationCityName || "",
                  cityId: splitGroupData.destinationCityId,
                }
              : null,
            initialCartItems: splitGroupData.combinedItems.map((item) => ({
              id: `${item.variantAssignmentId}-${splitGroupData.splitGroupId}`,
              productId: item.productId,
              variantAssignmentId: item.variantAssignmentId,
              warehouseStockId: 0,
              productName: item.productName,
              variantDetails: item.variantDetails,
              productCode: item.productCode,
              buyPrice: item.sellingPrice,
              sellingPrice: item.sellingPrice,
              customPrice: item.customPrice,
              quantity: item.quantity,
              availableStock: item.availableStock,
              imageUrl: item.imageUrl,
              addedAt: new Date(),
              addMethod: "MANUAL" as const,
            })),
            initialNotes: splitGroupData.notes || "",
            warnings: splitGroupData.warnings,
            siblingOrders: splitGroupData.orders.map((order) => ({
              id: order.id,
              orderNumber: order.orderNumber,
              warehouseName: order.fulfillmentWarehouse.name,
            })),
          }}
          redirectUrl="/dashboards/warehouse/orders/new-orders"
        />
      </Suspense>
    </div>
  )
}

function EditOrderPageSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <div className="flex-1 space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-5 w-12" />
      </div>

      <div className="rounded-xl border p-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>

      <div className="rounded-xl border">
        <div className="p-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="border-t p-4">
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl border">
        <div className="p-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="border-t p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  )
}
