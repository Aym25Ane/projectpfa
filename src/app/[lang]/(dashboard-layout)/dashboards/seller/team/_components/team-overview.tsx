"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Settings, ShieldCheck, Users } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { TeamMembersQuickList } from "./team-members-quick-list"
import { TeamRolesQuickList } from "./team-roles-quick-list"
import { TeamStats } from "./team-stats"

interface TeamOverviewProps {
  dictionary: DictionaryType
  locale: string
}

export function TeamOverview({
  dictionary: _dictionary,
  locale,
}: TeamOverviewProps) {
  const params = useParams()
  const lang = params.lang ?? locale

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team Management</h1>
          <p className="text-muted-foreground">
            Manage your team members, roles, and permissions
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={`/${lang}/dashboards/seller/team/roles`}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              Manage Roles
            </Link>
          </Button>
          <Button asChild>
            <Link href={`/${lang}/dashboards/seller/team/members`}>
              <Users className="mr-2 h-4 w-4" />
              View Members
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <TeamStats />

      {/* Quick Access Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Team Members */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Team Members</CardTitle>
              <CardDescription>
                Your team members and their status
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/${lang}/dashboards/seller/team/members`}>
                View All
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <TeamMembersQuickList />
          </CardContent>
        </Card>

        {/* Team Roles */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Team Roles</CardTitle>
              <CardDescription>
                Roles you have created for your team
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/${lang}/dashboards/seller/team/roles`}>
                View All
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <TeamRolesQuickList />
          </CardContent>
        </Card>
      </div>

      {/* Help Card */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-4 w-4" />
            How Team Management Works
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">1. Create Roles</h4>
              <p>
                Create custom roles with specific permissions. You can only
                delegate permissions that you have.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">
                2. Invite Team Members
              </h4>
              <p>
                Invite users to join your team and assign them a role. They will
                receive an email invitation.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium text-foreground">3. Manage Access</h4>
              <p>
                Monitor activity, suspend or remove team members at any time.
                Changes take effect immediately.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
