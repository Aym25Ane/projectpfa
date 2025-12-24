import { redirect } from "next/navigation"

// Redirect shipped-orders to processing page
// The SHIPPED status has been renamed to PROCESSING
export default function WarehouseShippedOrdersPage() {
  redirect("/dashboards/warehouse/orders/processing")
}
