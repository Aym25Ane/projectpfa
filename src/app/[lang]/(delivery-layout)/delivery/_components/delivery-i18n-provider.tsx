"use client"

import * as React from "react"

import type { DictionaryType } from "@/lib/get-dictionary"

export type DeliveryDictionary = NonNullable<DictionaryType["delivery"]>

const DeliveryI18nContext = React.createContext<DeliveryDictionary | null>(null)

export function DeliveryI18nProvider({
  dictionary,
  children,
}: {
  dictionary: DeliveryDictionary
  children: React.ReactNode
}) {
  return (
    <DeliveryI18nContext.Provider value={dictionary}>
      {children}
    </DeliveryI18nContext.Provider>
  )
}

export function useDeliveryDictionary() {
  const dictionary = React.useContext(DeliveryI18nContext)

  if (!dictionary) {
    throw new Error("useDeliveryDictionary must be used within DeliveryI18nProvider")
  }

  return dictionary
}
