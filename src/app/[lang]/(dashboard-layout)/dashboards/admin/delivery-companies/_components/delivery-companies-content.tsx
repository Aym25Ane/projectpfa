import { getDeliveryCompanies } from "../_lib/queries"
import { DeliveryCompaniesTable } from "./delivery-companies-table"

interface DeliveryCompaniesContentProps {
  searchParams: Record<string, string | string[] | undefined>
}

export default async function DeliveryCompaniesContent({
  searchParams,
}: DeliveryCompaniesContentProps) {
  const companiesData = await getDeliveryCompanies(searchParams)

  return (
    <DeliveryCompaniesTable
      data={companiesData.data}
      totalCount={companiesData.totalCount}
      pageCount={companiesData.pageCount}
      searchParams={searchParams}
    />
  )
}
