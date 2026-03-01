import { getAllDeliveryCompanies } from "../_lib/queries"
import { DeliveryCompaniesGrid } from "./delivery-companies-grid"

export default async function DeliveryCompaniesContent() {
  // Fetch all companies — grid handles client-side search/filter
  const companies = await getAllDeliveryCompanies()

  return <DeliveryCompaniesGrid initialData={companies} />
}
