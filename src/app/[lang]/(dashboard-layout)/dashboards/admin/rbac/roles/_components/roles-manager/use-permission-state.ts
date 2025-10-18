import { useCallback, useEffect, useMemo, useState } from "react"

import type { Role, StepKey } from "./types"

export function usePermissionState(
  selectedRole: Role | null,
  dashboardPermissionIds: Set<string>
) {
  const [permissionSelection, setPermissionSelection] = useState<Set<string>>(
    new Set()
  )
  const [initialSelection, setInitialSelection] = useState<string[]>([])
  const [activeStep, setActiveStep] = useState<StepKey>("dashboards")

  useEffect(() => {
    if (!selectedRole) {
      setPermissionSelection(new Set())
      setInitialSelection([])
      setActiveStep("dashboards")
      return
    }

    const currentIds = selectedRole.permissions.map((rp) => rp.permission.id)
    setPermissionSelection(new Set(currentIds))
    setInitialSelection(currentIds)

    const hasDashboardAccess = currentIds.some((id) =>
      dashboardPermissionIds.has(id)
    )
    setActiveStep(hasDashboardAccess ? "permissions" : "dashboards")
  }, [dashboardPermissionIds, selectedRole])

  const togglePermission = useCallback(
    (permissionId: string, enabled: boolean) => {
      setPermissionSelection((prev) => {
        const next = new Set(prev)
        if (enabled) next.add(permissionId)
        else next.delete(permissionId)
        return next
      })
    },
    []
  )

  const resetPermissionSelection = useCallback(() => {
    setPermissionSelection(new Set(initialSelection))
  }, [initialSelection])

  const selectedDashboardCount = useMemo(() => {
    let count = 0
    for (const id of permissionSelection) {
      if (dashboardPermissionIds.has(id)) count += 1
    }
    return count
  }, [dashboardPermissionIds, permissionSelection])

  const hasPermissionChanges = useMemo(() => {
    if (!selectedRole) return false
    if (permissionSelection.size !== initialSelection.length) return true
    return initialSelection.some((id) => !permissionSelection.has(id))
      ? true
      : Array.from(permissionSelection).some(
          (id) => !initialSelection.includes(id)
        )
  }, [initialSelection, permissionSelection, selectedRole])

  return {
    activeStep,
    setActiveStep,
    permissionSelection,
    selectedDashboardCount,
    togglePermission,
    resetPermissionSelection,
    hasPermissionChanges,
  }
}
