import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Register } from "@/components/auth/register"

// Define metadata for the page
// More info: https://nextjs.org/docs/app/building-your-application/optimizing/metadata
export const metadata: Metadata = {
  title: "Register",
}

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return <Register dictionary={dictionary} />
}
