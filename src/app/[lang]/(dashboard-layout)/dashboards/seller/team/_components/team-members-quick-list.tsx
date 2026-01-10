"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { getSellerTeamMembers } from "@/actions/seller-team/members"
import { CheckCircle, Clock, UserMinus, UserX } from "lucide-react"

import { cn } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"

interface TeamMember {
  id: string
  userId: string
  displayName: string | null
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "REMOVED"
  createdAt: Date
  user: {
    firstName: string
    lastName: string
    email: string
    image: string | null
  }
  teamRole: {
    id: string
    name: string
  }
}

const statusConfig = {
  ACTIVE: {
    label: "Active",
    variant: "default" as const,
    icon: CheckCircle,
    className: "bg-green-500/15 text-green-700 dark:text-green-400",
  },
  PENDING: {
    label: "Pending",
    variant: "secondary" as const,
    icon: Clock,
    className: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  },
  SUSPENDED: {
    label: "Suspended",
    variant: "outline" as const,
    icon: UserMinus,
    className: "bg-red-500/15 text-red-700 dark:text-red-400",
  },
  REMOVED: {
    label: "Removed",
    variant: "outline" as const,
    icon: UserX,
    className: "bg-muted text-muted-foreground",
  },
}

export function TeamMembersQuickList() {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function fetchMembers() {
      try {
        const result = await getSellerTeamMembers()
        if (result.success && result.data) {
          // Show only active and pending, limit to 5
          const filtered = result.data
            .filter((m) => m.status === "ACTIVE" || m.status === "PENDING")
            .slice(0, 5)
          setMembers(filtered as TeamMember[])
        }
      } catch (error) {
        console.error("Failed to fetch team members:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchMembers()
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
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

  if (members.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-center">
        <p className="text-sm text-muted-foreground">No team members yet</p>
        <p className="text-xs text-muted-foreground">
          Invite your first team member to get started
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {members.map((member) => {
        const status = statusConfig[member.status]
        const StatusIcon = status.icon
        const fullName =
          `${member.user.firstName} ${member.user.lastName}`.trim()
        const displayName =
          member.displayName ?? (fullName || member.user.email) ?? "User"
        const initials = displayName
          .split(" ")
          .map((n) => n[0])
          .join("")
          .toUpperCase()
          .slice(0, 2)

        return (
          <div key={member.id} className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              <AvatarImage
                src={member.user.image ?? undefined}
                alt={displayName}
              />
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">
                {member.teamRole.name}
              </p>
            </div>
            <Badge
              variant={status.variant}
              className={cn("gap-1", status.className)}
            >
              <StatusIcon className="h-3 w-3" />
              {status.label}
            </Badge>
          </div>
        )
      })}
    </div>
  )
}
