import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Create Stock Request",
  description: "Create a new stock request from main stock or other warehouses",
}

export default function CreateStockRequestLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
