import type { POSSalesSummary } from "../_lib/types"

import { POSSalesBreakdownCards } from "./pos-sales-breakdown-cards"
import { POSSalesSummaryGrid } from "./pos-sales-summary-grid"

interface POSSalesInsightsProps {
  summaryPromise: Promise<POSSalesSummary>
  statusCountsPromise: Promise<Record<string, number>>
  paymentMethodCountsPromise: Promise<Record<string, number>>
}

export async function POSSalesInsights({
  summaryPromise,
  statusCountsPromise,
  paymentMethodCountsPromise,
}: POSSalesInsightsProps) {
  const [summary, statusCounts, paymentMethodCounts] = await Promise.all([
    summaryPromise,
    statusCountsPromise,
    paymentMethodCountsPromise,
  ])

  return (
    <section className="space-y-4">
      <POSSalesSummaryGrid summary={summary} />
      <POSSalesBreakdownCards
        statusCounts={statusCounts}
        paymentMethodCounts={paymentMethodCounts}
      />
    </section>
  )
}
