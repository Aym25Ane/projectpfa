import * as React from "react"

import { AdminWithdrawalReview } from "../_components/admin-withdrawal-review"

interface AdminWithdrawalDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function AdminWithdrawalDetailPage(
  props: AdminWithdrawalDetailPageProps
) {
  const params = await props.params

  return <AdminWithdrawalReview withdrawalId={params.id} />
}
