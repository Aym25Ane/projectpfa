"use client"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ReactNode } from "react"

import { PermissionProvider } from "@/contexts/permission-context"
import { Layout } from "@/components/layout"

interface DashboardLayoutWrapperProps {
  children: ReactNode
  dictionary: DictionaryType
  permissions: string[]
}

/**
 * Wrapper component that provides permissions context to the dashboard layout.
 * This allows child components (like sidebar navigation) to filter items
 * based on user permissions without hitting the database.
 */
export function DashboardLayoutWrapper({
  children,
  dictionary,
  permissions,
}: DashboardLayoutWrapperProps) {
  return (
    <PermissionProvider permissions={permissions}>
      <Layout dictionary={dictionary}>{children}</Layout>
    </PermissionProvider>
  )
}
