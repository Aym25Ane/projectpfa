import { Cairo, Lato } from "next/font/google"
import { auth } from "@/auth"

import { i18n } from "@/configs/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { cn } from "@/lib/utils"

import "../globals.css"

import { SpeedInsights } from "@vercel/speed-insights/next"
import { Providers } from "@/providers"

import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"

import { Toaster as Sonner } from "@/components/ui/sonner"
import { Toaster } from "@/components/ui/toaster"
import InstallPWA from "@/components/install-pwa"

// UploadThing v7 SSR optimization
import { NextSSRPlugin } from "@uploadthing/react/next-ssr-plugin"
import { extractRouterConfig } from "uploadthing/server"
import { ourFileRouter } from "@/app/api/uploadthing/core"

// Define metadata for the application
// More info: https://nextjs.org/docs/app/building-your-application/optimizing/metadata
export const metadata: Metadata = {
  title: {
    template: "%s | Nourehijab",
    default: "Nourehijab",
  },
  description: "Professional affiliate and inventory management platform",
  metadataBase: new URL(process.env.BASE_URL as string),
  applicationName: "Nourehijab",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Nourehijab",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    siteName: "Nourehijab",
    title: {
      default: "Nourehijab",
      template: "%s | Nourehijab",
    },
    description: "Professional affiliate and inventory management platform",
  },
  twitter: {
    card: "summary",
    title: {
      default: "Nourehijab", 
      template: "%s | Nourehijab",
    },
    description: "Professional affiliate and inventory management platform",
  },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
}

// Define viewport for the application (separate from metadata in Next.js 15+)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
}

// Define fonts for the application
// More info: https://nextjs.org/docs/app/building-your-application/optimizing/fonts
const latoFont = Lato({
  subsets: ["latin"],
  weight: ["100", "300", "400", "700", "900"],
  style: ["normal", "italic"],
  variable: "--font-lato",
})
const cairoFont = Cairo({
  subsets: ["arabic"],
  weight: ["400", "700"],
  style: ["normal"],
  variable: "--font-cairo",
})

export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const session = await auth()
  const direction = i18n.localeDirection[locale]

  return (
    <html lang={locale} dir={direction} suppressHydrationWarning>
      <body
        className={cn(
          "[&:lang(en)]:font-lato [&:lang(ar)]:font-cairo", // Set font styles based on the language
          "bg-background text-foreground antialiased overscroll-none", // Set background, text, , anti-aliasing styles, and overscroll behavior
          latoFont.variable, // Include Lato font variable
          cairoFont.variable // Include Cairo font variable
        )}
      >
      <NextSSRPlugin
          /**
           * The `extractRouterConfig` will extract **only** the route configs
           * from the router to prevent additional information from being
           * leaked to the client. The data passed to the client is the same
           * as if you were to fetch `/api/uploadthing` directly.
           */
          routerConfig={extractRouterConfig(ourFileRouter)}
      />
      <Providers locale={locale} direction={direction} session={session}>
          {children}
          <SpeedInsights />
          <InstallPWA />
          <Toaster />
          <Sonner />
        </Providers>
      </body>
    </html>
  )
}
