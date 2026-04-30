import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { NewPurchasePageContent } from "./_components/new-purchase-page-content"

interface NewPurchasePageProps {
  params: Promise<{ lang: string }>
}

export default async function NewPurchasePage({ params }: NewPurchasePageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return (
    <NewPurchasePageContent
      dictionary={dictionary.adminDashboard.purchases.new}
    />
  )
}
