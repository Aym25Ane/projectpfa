import { resolveLocaleParam } from "@/lib/locale"

import { BarcodeScannerClient } from "./_components/barcode-scanner-client"

export default async function ScanPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <BarcodeScannerClient locale={locale} />
}
