import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Purchase Management",
  description: "Manage product purchases and inventory",
}

export default function PurchasesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
