"use client"

import * as React from "react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

type DashboardDeliveryDictionary = NonNullable<DictionaryType["delivery"]>

interface DashboardDeliveryI18nValue {
  locale: LocaleType
  dictionary: DashboardDeliveryDictionary
}

const DashboardDeliveryI18nContext =
  React.createContext<DashboardDeliveryI18nValue | null>(null)

export function DashboardDeliveryI18nProvider({
  locale,
  dictionary,
  children,
}: {
  locale: LocaleType
  dictionary: DashboardDeliveryDictionary
  children: React.ReactNode
}) {
  return (
    <DashboardDeliveryI18nContext.Provider value={{ locale, dictionary }}>
      {children}
    </DashboardDeliveryI18nContext.Provider>
  )
}

export function useDashboardDeliveryI18n() {
  const value = React.useContext(DashboardDeliveryI18nContext)

  if (!value) {
    throw new Error(
      "useDashboardDeliveryI18n must be used within DashboardDeliveryI18nProvider"
    )
  }

  return value
}
