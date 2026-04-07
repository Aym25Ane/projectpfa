import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Create New Order",
  description:
    "Create a new order by selecting warehouse, products, and customer information",
}

export default function CreateOrderLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
