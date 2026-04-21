import * as React from "react"
import { notFound } from "next/navigation"

import { CompanyCityMappingsTable } from "./_components/company-city-mappings-table"
import { CompanyHeader } from "./_components/company-header"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { getDeliveryCompanyById } from "../_lib/queries"
import {
  getCompanyCityMappingProviderCounts,
  getCompanyCityMappingStatusCounts,
  getCompanyCityMappings,
} from "./_lib/queries"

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

  // Get city mappings for this company
  const promises = Promise.all([
    getCompanyCityMappings(companyId, searchParams),
    getCompanyCityMappingStatusCounts(companyId),
    getCompanyCityMappingProviderCounts(companyId),
  ])

  return (
    <Shell className="gap-4">
      {/* Company Header with Stats */}
      <CompanyHeader company={company} />

      {/* City Mappings Table */}
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={4}
            cellWidths={[
              "10rem",
              "12rem",
              "16rem",
              "10rem",
              "12rem",
              "8rem",
              "8rem",
            ]}
            shrinkZero
          />
        }
      >
        <CompanyCityMappingsTable promises={promises} companyId={companyId} />
      </React.Suspense>
    </Shell>
  )
}
