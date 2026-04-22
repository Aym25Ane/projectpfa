const TRUE_VALUES = new Set(["1", "true", "yes", "on"])

export function parseFeatureFlag(value: string | null | undefined): boolean {
  if (!value) {
    return false
  }

  return TRUE_VALUES.has(value.trim().toLowerCase())
}

export function isSplitOrderSuggestionEnabled(): boolean {
  return parseFeatureFlag(process.env.NEXT_PUBLIC_ENABLE_SPLIT_ORDER_SUGGESTION)
}
