import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Edit Order",
  description: "Edit order details, customer information, and order items",
}

export default function EditOrderLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
