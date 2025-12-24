import { redirect } from "next/navigation"

// Redirect shipped-orders to processing page
// The SHIPPED status has been renamed to PROCESSING
export default function ShippedOrdersPage() {
  redirect("/dashboards/admin/orders/processing")
}
