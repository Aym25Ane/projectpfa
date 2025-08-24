import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Delivery Fee Management",
  description: "Manage delivery fees by city and warehouse",
}

export default function DeliveryFeeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
