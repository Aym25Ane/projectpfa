import { redirect } from "next/navigation"

// Redirect shipped-orders to processing page
// The SHIPPED status has been renamed to PROCESSING
export default function SellerShippedOrdersPage() {
  redirect("/dashboards/seller/orders/processing")
}
