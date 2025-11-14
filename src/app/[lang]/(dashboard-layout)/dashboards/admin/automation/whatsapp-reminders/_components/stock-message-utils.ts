import type { VariantInventorySnapshot } from "../types"

const SIZE_LABEL_ORDER = [
  "2XS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "XXL",
  "3XL",
  "XXXL",
  "4XL",
  "5XL",
  "T1",
  "T2",
  "T3",
  "T4",
]

interface InventoryMessageSegments {
  matrixLines: string[] | null
  simpleLines: string[]
}

export function buildInventoryMessageSegments(
  variants: VariantInventorySnapshot[]
): InventoryMessageSegments {
  if (variants.length === 0) {
    return {
      matrixLines: null,
      simpleLines: [],
    }
  }

  const rows = new Map<string, Map<string, number>>()
  const fallbackLines: string[] = []

  variants.forEach((variant) => {
    const parsed = parseVariantLabel(variant.variantName)

    if (!parsed) {
      fallbackLines.push(
        `- ${variant.variantName}: ${variant.availableQuantity}`
      )
      return
    }

    const existingRow = rows.get(parsed.row) ?? new Map<string, number>()
    const currentQuantity = existingRow.get(parsed.column) ?? 0
    existingRow.set(parsed.column, currentQuantity + variant.availableQuantity)
    rows.set(parsed.row, existingRow)
  })

  if (rows.size === 0) {
    return {
      matrixLines: null,
      simpleLines: fallbackLines,
    }
  }

  const columnSet = new Set<string>()

  for (const columnMap of rows.values()) {
    for (const column of columnMap.keys()) {
      columnSet.add(column)
    }
  }

  const columns = sortMatrixColumns(Array.from(columnSet))
  const rowWidth = Math.max(
    "Variant".length,
    ...Array.from(rows.keys()).map((row) => row.length)
  )

  const columnWidths = columns.map((column) => {
    let width = column.length

    for (const columnMap of rows.values()) {
      const quantity = columnMap.get(column) ?? 0
      width = Math.max(width, quantity.toString().length)
    }

    return width
  })

  const matrixLines: string[] = []
  const header = [
    padCell("Variant", rowWidth),
    ...columns.map((column, index) => padCell(column, columnWidths[index])),
  ].join(" | ")

  const separator = [
    "-".repeat(rowWidth),
    ...columnWidths.map((width) => "-".repeat(width)),
  ].join("-+-")

  matrixLines.push(header)
  matrixLines.push(separator)

  for (const [rowName, columnMap] of rows.entries()) {
    const cells = columns.map((column, index) =>
      padCell((columnMap.get(column) ?? 0).toString(), columnWidths[index])
    )

    matrixLines.push([padCell(rowName, rowWidth), ...cells].join(" | "))
  }

  return {
    matrixLines,
    simpleLines: fallbackLines,
  }
}

export function normaliseMessageSpacing(lines: string[]) {
  const joined = lines.join("\n")
  const collapsed = joined.replace(/\n{3,}/g, "\n\n")

  return collapsed.replace(/\s+$/u, "")
}

function parseVariantLabel(label: string) {
  const cleaned = label.replace(/\s+/g, " ").trim()

  if (!cleaned) {
    return null
  }

  const parts = cleaned
    .split(" - ")
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length < 2) {
    return null
  }

  const column = parts.pop()
  const row = parts.join(" - ")

  if (!column || !row) {
    return null
  }

  return {
    row,
    column,
  }
}

function sortMatrixColumns(columns: string[]) {
  return [...columns].sort((a, b) => {
    const priorityA = getColumnPriority(a)
    const priorityB = getColumnPriority(b)

    if (priorityA !== priorityB) {
      return priorityA - priorityB
    }

    return a.localeCompare(b, undefined, { sensitivity: "base" })
  })
}

function getColumnPriority(label: string) {
  const normalized = label.toUpperCase()
  const predefinedIndex = SIZE_LABEL_ORDER.indexOf(normalized)

  if (predefinedIndex !== -1) {
    return predefinedIndex
  }

  const numericMatch = normalized.match(/^\d+(?:\.\d+)?$/)

  if (numericMatch) {
    return 100 + Number(numericMatch[0])
  }

  return 200 + normalized.charCodeAt(0)
}

function padCell(value: string, width: number) {
  return value.length >= width ? value : value.padEnd(width, " ")
}
