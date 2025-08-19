import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Return Management",
  description: "Manage product returns and refunds",
}

export default function ReturnsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
