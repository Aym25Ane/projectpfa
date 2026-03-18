import * as React from "react"

import { AdminWithdrawalStats } from "./_components/admin-withdrawal-stats"
import { AdminWithdrawalsTable } from "./_components/admin-withdrawals-table"
import { DeliveryFeeMismatchesPanel } from "./_components/delivery-fee-mismatches-panel"
import { Shell } from "@/components/shell"

export default async function AdminWithdrawalsPage() {
  return (
    <Shell className="w-full min-w-0 gap-3 overflow-x-hidden !items-stretch sm:gap-6">
      <div className="flex w-full flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
            Seller Withdrawals
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Review and process seller withdrawal requests
          </p>
        </div>
      </div>

      <div className="w-full min-w-0">
        <AdminWithdrawalStats />
      </div>

      <div className="w-full min-w-0">
        <DeliveryFeeMismatchesPanel />
      </div>

      <div className="w-full min-w-0">
        <React.Suspense fallback={<div>Loading...</div>}>
          <AdminWithdrawalsTable />
        </React.Suspense>
      </div>
    </Shell>
  )
}
