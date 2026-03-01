"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowUpRight,
  Edit,
  ExternalLink,
  Globe,
  MapPin,
  MoreVertical,
  Settings2,
  Trash2,
  Truck,
  Warehouse,
  Webhook,
} from "lucide-react"

import type { DeliveryCompanyWithStats } from "../types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PermissionGate } from "@/components/auth/permission-gate"

interface DeliveryCompanyCardProps {
  company: DeliveryCompanyWithStats
  onEdit: (company: DeliveryCompanyWithStats) => void
  onDelete: (company: DeliveryCompanyWithStats) => void
}

export function DeliveryCompanyCard({
  company,
  onEdit,
  onDelete,
}: DeliveryCompanyCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const isInternal = company.isInternal
  const initials = company.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()

  const detailHref = `/dashboards/admin/delivery-companies/${company.id}`

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg bg-card",
        "border transition-all duration-300",
        "hover:shadow-md hover:border-primary/20",
        isInternal
          ? "border-emerald-200 dark:border-emerald-900/40"
          : "border-blue-200 dark:border-blue-900/40"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-border/50 px-5 py-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Avatar / Logo */}
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-md font-semibold text-sm text-white overflow-hidden",
              !company.logo &&
                (isInternal
                  ? "bg-gradient-to-br from-emerald-500 to-emerald-600"
                  : "bg-gradient-to-br from-blue-500 to-blue-600")
            )}
          >
            {company.logo ? (
              <Image
                src={company.logo}
                alt={company.name}
                width={40}
                height={40}
                className="h-full w-full object-contain"
              />
            ) : (
              initials
            )}
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <Link
              href={detailHref}
              className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
            >
              {company.name}
            </Link>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-xs bg-muted/50 px-2 py-0.5 rounded font-mono text-muted-foreground">
                {company.code}
              </code>
              <span
                className={cn(
                  "text-xs font-medium px-2 py-0.5 rounded",
                  isInternal
                    ? "bg-emerald-100/70 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                    : "bg-blue-100/70 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400"
                )}
              >
                {isInternal ? "Internal" : "External"}
              </span>
              <div
                className={cn(
                  "h-2 w-2 rounded-full",
                  company.isActive ? "bg-emerald-500" : "bg-muted-foreground"
                )}
                title={company.isActive ? "Active" : "Inactive"}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <PermissionGate permission="delivery-companies:manage">
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">Options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem asChild>
                <Link href={detailHref}>
                  <ArrowUpRight className="mr-2 h-4 w-4" />
                  View Details
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setMenuOpen(false)
                  setTimeout(() => onEdit(company), 0)
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              {!isInternal && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={`${detailHref}/statuses`}>
                      <Truck className="mr-2 h-4 w-4" />
                      Statuses
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`${detailHref}/status-mapping`}>
                      <Settings2 className="mr-2 h-4 w-4" />
                      Status Mapping
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`${detailHref}/webhook-logs`}>
                      <Webhook className="mr-2 h-4 w-4" />
                      Webhooks
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setMenuOpen(false)
                  setTimeout(() => onDelete(company), 0)
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </PermissionGate>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-3 px-5 py-4 flex-1">
        {/* Description */}
        {company.description && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {company.description}
          </p>
        )}

        {/* Stats */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold text-foreground">
              {company._count.deliveryFees}
            </span>
            <span>cities</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Warehouse className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold text-foreground">
              {company._count.warehouses}
            </span>
            <span>warehouse{company._count.warehouses !== 1 ? "s" : ""}</span>
          </span>
        </div>

        {/* Website */}
        {!isInternal && company.website && (
          <a
            href={company.website}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors w-fit"
          >
            <Globe className="h-3 w-3" />
            <span className="truncate">
              {new URL(company.website).hostname}
            </span>
            <ExternalLink className="h-3 w-3 opacity-60 shrink-0" />
          </a>
        )}
      </div>

      {/* Footer tabs (external only) */}
      {!isInternal && (
        <nav className="flex border-t border-border/50 text-xs font-medium bg-muted/30">
          {[
            { label: "Statuses", href: `${detailHref}/statuses` },
            { label: "Mapping", href: `${detailHref}/status-mapping` },
            { label: "Webhooks", href: `${detailHref}/webhook-logs` },
          ].map((item, i, arr) => (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex-1 py-3 text-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                i !== arr.length - 1 && "border-r border-border/50"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </article>
  )
}
