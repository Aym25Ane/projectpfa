import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Warehouse Stock Management",
  description: "View and manage stock levels across all warehouses",
}

export default function WarehouseStockLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
