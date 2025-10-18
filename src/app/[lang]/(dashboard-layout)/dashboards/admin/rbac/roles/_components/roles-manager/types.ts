import type { LucideIcon } from "lucide-react"

export type Permission = {
  id: string
  name: string
  module: string
}

export type Role = {
  id: string
  name: string
  description: string | null
  isSystem: boolean
  users: { userId: string; roleId: string }[]
  permissions: { permission: Permission }[]
}

export type InitialData = {
  roles: Role[]
  permissions: Permission[]
}

export type StepKey = "dashboards" | "permissions"

export type DashboardMeta = {
  permission: Permission
  key: string
  label: string
  description: string
  icon: LucideIcon
}
