import * as React from "react"
import { redirect } from "next/navigation"
import { Shell } from "@/components/shell"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { auth } from "@/auth"
import { db } from "@/lib/prisma"

import { getOrdersSchema } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations"
import { getOrderPaymentStatusCounts, getOrders, getOrderStatusCounts, getWarehousesForFilter } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { OrdersTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerOrdersPageProps {
  searchParams: Promise<SearchParams>
}

export default async function SellerOrdersPage(props: SellerOrdersPageProps) {
  const searchParams = await props.searchParams
  const search = getOrdersSchema.parse(searchParams)

  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Check if user has seller role
  const userWithRoles = await db.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      userRoles: {
        select: {
          role: {
            select: {
              name: true,
            }
          }
        }
      }
    },
  })

  const hasSellerRole = userWithRoles?.userRoles.some(ur => ur.role.name === 'seller')
  
  if (!hasSellerRole) {
    redirect("/dashboards/seller/no-access")
  }

  // Get orders for this specific seller
  const promises = Promise.all([
    getOrders(search, undefined, session.user.id), // Pass seller ID as third parameter
    getOrderStatusCounts(undefined, session.user.id), // Filter status counts by seller
    getOrderPaymentStatusCounts(undefined, session.user.id), // Filter payment status counts by seller
    getWarehousesForFilter(), // For consistency with admin interface
  ])

  return (
    <Shell className="gap-2">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Orders</h1>
          <p className="text-muted-foreground">
            Manage your orders and track their status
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
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <OrdersTable promises={promises} isSellerContext={true} />
      </React.Suspense>
    </Shell>
  )
}
