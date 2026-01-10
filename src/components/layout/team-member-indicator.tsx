"use client"

import { Store, Users } from "lucide-react"

import { cn } from "@/lib/utils"

import { useSellerContextSafe } from "@/contexts/seller-context"
import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface TeamMemberIndicatorProps {
  className?: string
  /** Show as compact badge or full banner */
  variant?: "badge" | "banner"
}

/**
 * Shows an indicator when the current user is a team member
 * Displays the store name they're working on behalf of
 */
export function TeamMemberIndicator({
  className,
  variant = "badge",
}: TeamMemberIndicatorProps) {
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

  if (variant === "banner") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2",
          className
        )}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium text-foreground">
              Working on behalf of{" "}
              <span className="text-primary">{storeName}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              Role: {roleName}
            </span>
          </div>
        </div>
        <Badge variant="secondary" className="shrink-0">
          <Store className="mr-1 h-3 w-3" />
          Team Member
        </Badge>
      </div>
    )
  }

  // Badge variant (compact)
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              "gap-1.5 border-primary/30 bg-primary/5 text-primary hover:bg-primary/10",
              className
            )}
          >
            <Store className="h-3 w-3" />
            {storeName}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="space-y-1">
            <p className="font-medium">Team Member Access</p>
            <p className="text-xs text-muted-foreground">
              You&apos;re working on behalf of this store as a{" "}
              <span className="font-medium">{roleName}</span>
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
