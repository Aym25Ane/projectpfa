"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { getSellerTeamMembers } from "@/actions/seller-team/members"
import { getSellerTeamRoles } from "@/actions/seller-team/roles"
import { Clock, Shield, UserMinus, Users } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

interface TeamStatsData {
  totalMembers: number
  activeMembers: number
  pendingInvitations: number
  suspendedMembers: number
  totalRoles: number
  activeRoles: number
}

export function TeamStats() {
  const [stats, setStats] = useState<TeamStatsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      try {
        const [membersResult, rolesResult] = await Promise.all([
          getSellerTeamMembers(),
          getSellerTeamRoles(),
        ])

        if (membersResult.success && rolesResult.success) {
          const members = membersResult.data ?? []
          const roles = rolesResult.data ?? []

          setStats({
            totalMembers: members.length,
            activeMembers: members.filter((m) => m.status === "ACTIVE").length,
            pendingInvitations: members.filter((m) => m.status === "PENDING")
              .length,
            suspendedMembers: members.filter((m) => m.status === "SUSPENDED")
              .length,
            totalRoles: roles.length,
            activeRoles: roles.filter((r) => r.isActive).length,
          })
        }
      } catch (error) {
        console.error("Failed to fetch team stats:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchStats()
  }, [])

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-4" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="mt-1 h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!stats) {
    return null
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Members</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.activeMembers}</div>
          <p className="text-xs text-muted-foreground">
            of {stats.totalMembers} total members
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Pending Invitations
          </CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.pendingInvitations}</div>
          <p className="text-xs text-muted-foreground">awaiting acceptance</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Suspended Members
          </CardTitle>
          <UserMinus className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.suspendedMembers}</div>
          <p className="text-xs text-muted-foreground">access restricted</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Team Roles</CardTitle>
          <Shield className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.activeRoles}</div>
          <p className="text-xs text-muted-foreground">
            of {stats.totalRoles} total roles
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
