import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { NewPassword } from "@/components/auth/new-passward"

// Define metadata for the page
// More info: https://nextjs.org/docs/app/building-your-application/optimizing/metadata
export const metadata: Metadata = {
  title: "New Password",
}

export default async function NewPasswordPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return <NewPassword dictionary={dictionary} />
}
