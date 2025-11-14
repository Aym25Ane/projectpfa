import type { Table } from "@tanstack/react-table"

export function exportTableToCSV<TData>(
  table: Table<TData>,
  opts: {
    filename?: string
    excludeColumns?: (keyof TData | "select" | "actions")[]
    onlySelected?: boolean
    formatters?: Partial<Record<string, (value: any) => string | number>>
  } = {}
): void {
  const {
    filename = "table",
    excludeColumns = [],
    onlySelected = false,
    formatters = {},
  } = opts

  const headers = table
    .getAllLeafColumns()
    .map((column) => column.id)
    .filter((id) => !excludeColumns.includes(id as any))

  const csvContent = [
    headers.join(","),
    ...(onlySelected
      ? table.getFilteredSelectedRowModel().rows
      : table.getRowModel().rows
    ).map((row) =>
      headers
        .map((header) => {
          const cellValue = row.getValue(header)
          const formatter = formatters[header]
          const formattedValue = formatter ? formatter(cellValue) : cellValue

          if (formattedValue == null) {
            return ""
          }

          const valueAsString = String(formattedValue)
          return `"${valueAsString.replace(/"/g, '""')}"`
        })
        .join(",")
    ),
  ].join("\n")

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.csv`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
