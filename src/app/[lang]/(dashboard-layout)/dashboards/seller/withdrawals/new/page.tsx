import { redirect } from "next/navigation"

/**
 * The /new page is deprecated - we now use a dialog on the main withdrawals page
 * Redirect to the main withdrawals page
 */
export default function NewWithdrawalPage() {
  redirect("/dashboards/seller/withdrawals")
}
