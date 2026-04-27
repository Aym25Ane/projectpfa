import { redirect } from "next/navigation"

interface SellerDashboardRedirectPageProps {
  params: Promise<{ lang: string }>
}

export default async function SellerDashboardRedirectPage({
  params,
}: SellerDashboardRedirectPageProps) {
  const { lang } = await params

  redirect(`/${lang}/dashboards/seller/content`)
}
