import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Seller Inventory",
  description: "Browse available products from warehouses and manage your stock requests",
  keywords: ["inventory", "products", "warehouse", "stock", "seller"],
}

export default function SellerInventoryLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
