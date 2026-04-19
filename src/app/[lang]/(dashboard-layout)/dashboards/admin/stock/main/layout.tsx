import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Main Warehouse Overview",
  description: "Manage and monitor main warehouse inventory levels",
}

export default function MainStockLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
