import * as React from "react"
import { redirect } from "next/navigation"
import {
  getOrderPaymentStatusCounts,
  getOrderStatusCounts,
  getOrders,
  getWarehousesForFilter,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { getOrdersSchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations"
import { auth } from "@/auth"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"

import { NewOrdersTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new-orders/_components/new-orders-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerNewOrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function SellerNewOrdersPage(
  props: SellerNewOrdersPageProps
) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Check if user has seller role or is team member
  const userWithRoles = await db.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      isTeamMemberAccount: true,
      userRoles: {
        select: {
          role: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  })

  const hasSellerRole = userWithRoles?.userRoles.some(
    (ur) => ur.role.name === "seller"
  )
  const isTeamMember = userWithRoles?.isTeamMemberAccount === true

  if (!hasSellerRole && !isTeamMember) {
    redirect("/dashboards/seller/no-access")
  }

  // Get new orders (pending + confirmed) for effective seller
  const promises = Promise.all([
    getOrders(search, undefined, effectiveSellerId, {
      statusFilter: ["NOT_CONFIRMED", "CONFIRMED"],
    }),
    getOrderStatusCounts(undefined, effectiveSellerId),
    getOrderPaymentStatusCounts(undefined, effectiveSellerId),
    getWarehousesForFilter({ sellerVisibleOnly: true }),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">New Orders</h1>
          <p className="text-muted-foreground">
            Your orders awaiting confirmation and processing
          </p>
        </div>
      </div>

      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={11}
            filterCount={3}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "12rem",
              "10rem",
              "10rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <NewOrdersTable promises={promises} isSellerContext />
      </React.Suspense>
    </Shell>
  )
}
