"use client"

import Link from "next/link"
import { GitBranch } from "lucide-react"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface SplitGroupBadgeProps {
  splitGroupId: string | null
  splitGroupTotal: number
  basePath: string
  locale?: string
  className?: string
  tooltipText?: string
}

export function SplitGroupBadge({
  splitGroupId,
  splitGroupTotal,
  basePath,
  locale,
  className,
  tooltipText,
}: SplitGroupBadgeProps) {
  if (!splitGroupId || splitGroupTotal <= 1) return null

  const href = locale
    ? ensureLocalizedPathname(`${basePath}?splitGroup=${splitGroupId}`, locale)
    : `${basePath}?splitGroup=${splitGroupId}`

  const defaultTooltip = `Part of a split order group (${splitGroupTotal} orders). Click to filter by this group.`

  const tooltip = tooltipText
    ? tooltipText.replace("{count}", String(splitGroupTotal))
    : defaultTooltip

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            href={href}
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900",
              className
            )}
          >
            <GitBranch className="h-3 w-3" />
            {splitGroupTotal}
          </Link>
        </TooltipTrigger>
        <TooltipContent>
          <p>{tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
