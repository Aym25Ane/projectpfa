import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Point of Sale | Warehouse Dashboard",
  description: "In-store order management system for retail operations",
}

export default function POSLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
