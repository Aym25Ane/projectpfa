import * as React from "react"
import { notFound } from "next/navigation"

import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getDeliveryCompanyById } from "../_lib/queries"
import {
  getDeliveryFeesForCompany,
  getWarehouseCounts,
  getDeliveryTypeCounts,
  getWarehouses,
} from "./_lib/queries"
import { CompanyHeader } from "./_components/company-header"
import { CompanyDeliveryFeesTable } from "./_components/company-delivery-fees-table"

type SearchParams = Record<string, string | string[] | undefined>

interface DeliveryCompanyDetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<SearchParams>
}

export default async function DeliveryCompanyDetailPage(
  props: DeliveryCompanyDetailPageProps
) {
  const params = await props.params
  const searchParams = await props.searchParams
  const companyId = parseInt(params.id)

  if (isNaN(companyId)) {
    notFound()
  }

  // Get company details
  const company = await getDeliveryCompanyById(companyId)

  if (!company) {
    notFound()
  }

  // Get delivery fees for this company
  const promises = Promise.all([
    getDeliveryFeesForCompany(companyId, searchParams),
    getWarehouseCounts(),
    getDeliveryTypeCounts(),
    getWarehouses(),
  ])

  return (
    <Shell className="gap-4">
      {/* Company Header with Stats */}
      <CompanyHeader company={company} />

      {/* Delivery Fees Table */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={2}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "10rem",
              "10rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <CompanyDeliveryFeesTable promises={promises} companyId={companyId} />
      </React.Suspense>
    </Shell>
  )
}
