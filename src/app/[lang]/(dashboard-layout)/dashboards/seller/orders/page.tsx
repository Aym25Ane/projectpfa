import { redirect } from "next/navigation"

// Redirect to pending orders page as the default seller orders page
export default function SellerOrdersPage() {
  redirect("/dashboards/seller/orders/pending")
}
