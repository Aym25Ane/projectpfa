import type { Metadata } from "next"

import "@/app/globals.css"

export const metadata: Metadata = {
  title: "Offline - Maroc Affiliate",
  description: "You are currently offline",
}

export default function OfflineLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
      </body>
    </html>
  )
}
