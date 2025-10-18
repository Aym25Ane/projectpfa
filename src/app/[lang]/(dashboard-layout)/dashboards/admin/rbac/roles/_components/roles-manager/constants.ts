import {
  LayoutDashboard,
  ShieldCheck,
  Store,
  Users2,
  Warehouse,
} from "lucide-react"

import type { DashboardMeta, Permission, StepKey } from "./types"

export const STEP_ORDER: StepKey[] = ["dashboards", "permissions"]

const DASHBOARD_DESCRIPTIONS: Record<string, string> = {
  admin: "Full control of the admin workspace",
  seller: "Seller tools for managing products & orders",
  warehouse: "Warehouse inventory and fulfillment tools",
  provider: "Provider view for coordinating stock",
}

const DASHBOARD_ICONS = {
  admin: ShieldCheck,
  seller: Store,
  warehouse: Warehouse,
  provider: Users2,
} as const

function toTitle(value: string) {
  return value
    .split(/[-_:]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}

export function getDashboardMeta(permissions: Permission[]): DashboardMeta[] {
  return permissions
    .filter((perm) => perm.module === "dashboard")
    .map((permission) => {
      const [, dashboardKey = permission.name] = permission.name.split(":")
      const normalized = dashboardKey.replace(/:access$/, "")
      const key = normalized.replace(/[^a-z]/gi, "").toLowerCase()
      const icon =
        DASHBOARD_ICONS[key as keyof typeof DASHBOARD_ICONS] ?? LayoutDashboard
      const description =
        DASHBOARD_DESCRIPTIONS[key as keyof typeof DASHBOARD_DESCRIPTIONS] ??
        "Grant access to this dashboard"

      return {
        permission,
        key,
        label: `${toTitle(key)} Dashboard`,
        description,
        icon,
      }
    })
}
