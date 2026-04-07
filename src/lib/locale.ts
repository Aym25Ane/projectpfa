import { notFound } from "next/navigation"

import type { LocaleType } from "@/types"

import { i18n } from "@/configs/i18n"

export function resolveLocaleParam(lang: string | undefined): LocaleType {
  if (!lang) {
    notFound()
  }

  const normalized = lang.toLowerCase()

  if (i18n.locales.includes(normalized as LocaleType)) {
    return normalized as LocaleType
  }

  notFound()
}
