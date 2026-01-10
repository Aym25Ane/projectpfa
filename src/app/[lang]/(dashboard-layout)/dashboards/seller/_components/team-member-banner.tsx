"use client"

import { Store, Users } from "lucide-react"

import { useSellerContextSafe } from "@/contexts/seller-context"
import { Badge } from "@/components/ui/badge"

/**
 * Banner that shows when logged in as a team member
 * Displays the store name and role
 */
export function TeamMemberBanner() {
  const sellerContext = useSellerContextSafe()

  // Not in seller context or not a team member - render nothing
  if (!sellerContext || !sellerContext.isTeamMember) {
    return null
  }

  const { parentSellerInfo, teamMemberInfo } = sellerContext
  const storeName =
    parentSellerInfo?.storeName ||
    `${parentSellerInfo?.firstName} ${parentSellerInfo?.lastName}`.trim() ||
    "Store"
  const roleName = teamMemberInfo?.teamRoleName || "Team Member"

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
          <Users className="h-5 w-5 text-primary" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-medium text-foreground">
            Working on behalf of{" "}
            <span className="font-semibold text-primary">{storeName}</span>
          </span>
          <span className="text-xs text-muted-foreground">
            You&apos;re logged in as a team member with{" "}
            <strong>{roleName}</strong> role
          </span>
        </div>
      </div>
      <Badge variant="secondary" className="shrink-0 gap-1.5">
        <Store className="h-3.5 w-3.5" />
        Team Member
      </Badge>
    </div>
  )
}
