import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Product Details",
  description: "View detailed information about inventory products including variants and stock levels",
}

export default function ProductDetailLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
