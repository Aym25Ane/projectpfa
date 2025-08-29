import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Stock Alerts",
  description: "Monitor low stock and out-of-stock items for your warehouse",
}

export default function AlertsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
