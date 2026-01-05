import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Delivery Companies",
  description: "Manage delivery companies and their city coverage",
}

export default function DeliveryCompaniesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
