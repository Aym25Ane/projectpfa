#!/usr/bin/env tsx

import "dotenv/config"

import { execSync } from "node:child_process"

const command =
  "rg \"db\\.mainStock|\\.mainStock\\b\" src --glob '*.{ts,tsx}' --line-number"

const ALLOWED_PATHS = new Set([
  "src/lib/products/stock-summary.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/actions.ts",
  "src/components/dashboards/stock-requests/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_components/product-variants-table.tsx",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_components/variant-management-section.tsx",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_components/product-stock-dialog.tsx",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-queries.ts",
  "src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-actions.ts",
])

function main() {
  let output = ""
  try {
    output = execSync(command, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (error: any) {
    if (error?.status === 1) {
      console.log("[check-main-stock-usage] No mainStock usage found.")
      return
    }

    if (typeof error?.stdout === "string") {
      output = error.stdout
    } else {
      throw error
    }
  }

  const lines = output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

  const disallowed = lines.filter((line) => {
    const path = line.split(":", 2)[0]
    return path && !ALLOWED_PATHS.has(path)
  })

  if (disallowed.length > 0) {
    console.error(
      `[check-main-stock-usage] Found disallowed mainStock references (${disallowed.length}):`
    )
    for (const line of disallowed) {
      console.error(`  ${line}`)
    }
    process.exit(1)
  }

  console.log(
    `[check-main-stock-usage] mainStock usage restricted to approved paths (${lines.length} matches).`
  )
}

main()
