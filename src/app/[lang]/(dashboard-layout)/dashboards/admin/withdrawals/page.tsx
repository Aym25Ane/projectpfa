import * as React from "react"

import { Shell } from "@/components/shell"

import { AdminWithdrawalStats } from "./_components/admin-withdrawal-stats"
import { AdminWithdrawalsTable } from "./_components/admin-withdrawals-table"

export default async function AdminWithdrawalsPage() {
  return (
    <Shell className="gap-6">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Seller Withdrawals
          </h1>
          <p className="text-muted-foreground">
            Review and process seller withdrawal requests
          </p>
        </div>
      </div>

      <AdminWithdrawalStats />

      <React.Suspense fallback={<div>Loading...</div>}>
        <AdminWithdrawalsTable />
      </React.Suspense>
    </Shell>
  )
}
