import type { Metadata } from "next"
import * as React from "react"

import { enforcePagePermission } from "@/lib/enforce-page-permission"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { CustomersPageClient } from "./_components/customers-page-client"
import {
  getSellerCustomerDetail,
  getSellerCustomerMetrics,
  getSellerCustomers,
} from "./_lib/queries"
import { sellerCustomersSearchParamsSchema } from "./_lib/validations"
import { Shell } from "@/components/shell"

type SearchParams = Record<string, string | string[] | undefined>

interface SellerCustomersPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<SearchParams>
}

export const metadata: Metadata = {
  title: "Seller Customers",
  description: "Seller-scoped customer directory and relationship insights",
}

export default async function SellerCustomersPage({
  params,
  searchParams,
}: SellerCustomersPageProps) {
  const [{ lang }, rawSearchParams] = await Promise.all([params, searchParams])
  const locale = resolveLocaleParam(lang)
  await enforcePagePermission(locale, "seller:customers:view")
  const filters = sellerCustomersSearchParamsSchema.parse(rawSearchParams)

  const [dictionary, customersResult, metrics, selectedCustomer] =
    await Promise.all([
      getDictionary(locale),
      getSellerCustomers(filters),
      getSellerCustomerMetrics(),
      filters.customerId
        ? getSellerCustomerDetail(filters.customerId)
        : Promise.resolve(null),
    ])

  return (
    <Shell className="gap-3 p-2 sm:gap-4 sm:p-3">
      <CustomersPageClient
        dictionary={dictionary.sellerDashboard.customers}
        locale={locale}
        customers={customersResult.data}
        metrics={metrics}
        filters={filters}
        totalCount={customersResult.totalCount}
        pageCount={customersResult.pageCount}
        selectedCustomer={selectedCustomer}
      />
    </Shell>
  )
}
