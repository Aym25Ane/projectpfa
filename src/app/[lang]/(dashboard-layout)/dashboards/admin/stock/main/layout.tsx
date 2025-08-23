import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Main Stock Overview",
  description: "Manage and monitor main stock inventory levels",
}

export default function MainStockLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
