"use client"

import * as React from "react"

const DataTableLabelsContext = React.createContext<
  Record<string, any> | undefined
>(undefined)

export const DataTableLabelsProvider = DataTableLabelsContext.Provider

export function useDataTableLabels() {
  return React.useContext(DataTableLabelsContext)
}
