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

import type { LocaleType } from "@/types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { ProcessingOrdersTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerProcessingOrdersPageProps {
  params: Promise<{ lang: LocaleType }>
  searchParams: Promise<SearchParams>
}

export default async function SellerProcessingOrdersPage(
  props: SellerProcessingOrdersPageProps
) {
  const [searchParams, { lang }] = await Promise.all([
    props.searchParams,
    props.params,
  ])
  const search = getOrdersSchema.parse(searchParams)

  const dictionary = await getDictionary(lang)
  const listDict = dictionary.sellerDashboard.orders?.list

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Check if user has seller dashboard access or is a team member
  const [hasSellerAccess, userInfo] = await Promise.all([
    hasPermission(session.user.id, "dashboard:seller:access"),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { isTeamMemberAccount: true },
    }),
  ])
  const isTeamMember = userInfo?.isTeamMemberAccount === true

  // Allow access if user is a seller OR a team member
  if (!hasSellerAccess && !isTeamMember) {
    redirect("/dashboards/seller/no-access")
  }

  // Get processing orders for the effective seller
  const promises = Promise.all([
    getOrders(search, undefined, effectiveSellerId, {
      statusFilter: "PROCESSING",
    }),
    getOrderStatusCounts(undefined, effectiveSellerId),
    getOrderPaymentStatusCounts(undefined, effectiveSellerId),
    getWarehousesForFilter({ sellerVisibleOnly: true }),
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {listDict?.processing?.title ?? "Processing Orders"}
          </h1>
          <p className="text-muted-foreground">
            {listDict?.processing?.description ??
              "Your orders currently being processed (view only)"}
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
              "12rem",
              "10rem",
              "8rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <ProcessingOrdersTable
          promises={promises}
          isSellerContext
          dictionary={listDict}
        />
      </React.Suspense>
    </Shell>
  )
}
