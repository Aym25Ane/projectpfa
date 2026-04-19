import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Stock Transfer",
  description: "Transfer products between main warehouse and warehouses",
}

export default function TransferLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
