"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { getSellerTeamRoles } from "@/actions/seller-team/roles"
import { CheckCircle, Shield, XCircle } from "lucide-react"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

interface TeamRole {
  id: string
  name: string
  description: string | null
  permissionIds: string[]
  isActive: boolean
  createdAt: Date
  _count: {
    members: number
  }
}

export function TeamRolesQuickList() {
  const [roles, setRoles] = useState<TeamRole[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchRoles() {
      try {
        const result = await getSellerTeamRoles()
        if (result.success) {
          // Limit to 5 roles
          setRoles(result.data.slice(0, 5) as TeamRole[])
        }
      } catch (error) {
        console.error("Failed to fetch team roles:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchRoles()
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded" />
            <div className="flex-1 space-y-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    )
  }

  if (roles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-center">
        <p className="text-sm text-muted-foreground">No roles created yet</p>
        <p className="text-xs text-muted-foreground">
          Create your first role to start inviting team members
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {roles.map((role) => {
        return (
          <div key={role.id} className="flex items-center gap-3">
            <div
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded",
                role.isActive
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <Shield className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium">{role.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {role.permissionIds.length} permissions • {role._count.members}{" "}
                member{role._count.members !== 1 ? "s" : ""}
              </p>
            </div>
            <Badge
              variant={role.isActive ? "default" : "secondary"}
              className={cn(
                "gap-1",
                role.isActive
                  ? "bg-green-500/15 text-green-700 dark:text-green-400"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {role.isActive ? (
                <>
                  <CheckCircle className="h-3 w-3" />
                  Active
                </>
              ) : (
                <>
                  <XCircle className="h-3 w-3" />
                  Inactive
                </>
              )}
            </Badge>
          </div>
        )
      })}
    </div>
  )
}
