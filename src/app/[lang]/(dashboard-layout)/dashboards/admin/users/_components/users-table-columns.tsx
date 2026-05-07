"use client"

import * as React from "react"
import Link from "next/link"
import { SellerType } from "@prisma/client"
import { toast } from "sonner"
import {
  CalendarIcon,
  Ellipsis,
  ExternalLink,
  Mail,
  MailCheck,
  MailX,
  Shield,
  Store,
  User,
  UserCheck,
  UserIcon,
  Users,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  DeliveryPersonnel,
  DeliveryPersonnelWarehouse,
  User as PrismaUser,
  TeamMemberStatus,
  UserRole,
  Warehouse,
} from "@prisma/client"
import type { ColumnDef } from "@tanstack/react-table"

import { formatDate } from "@/lib/format"
import { getErrorMessage } from "@/lib/handle-error"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { updateUser } from "../_lib/actions"
import { updateEmailVerification } from "../_lib/actions"
import { SELLER_TYPE_LABELS, SELLER_TYPE_OPTIONS } from "../_lib/constants"

export type UserWithRoles = PrismaUser & {
  deliveryPersonnel?:
    | (DeliveryPersonnel & {
        warehouseAssignments: Array<
          DeliveryPersonnelWarehouse & {
            warehouse: Pick<Warehouse, "id" | "name" | "city">
          }
        >
      })
    | null
  userRoles: (UserRole & {
    role: {
      id: string
      name: string
    }
  })[]
  teamMembership?: {
    id: string
    status: TeamMemberStatus
    seller: {
      id: string
      firstName: string
      lastName: string
      storeName: string | null
      email: string
    }
    teamRole: {
      id: string
      name: string
    }
  } | null
}

export type UserRow = UserWithRoles

interface GetUsersTableColumnsProps {
  verificationCounts: {
    verified: number
    unverified: number
    emailVerified: { verified: number; unverified: number }
  }
  roleCounts: Record<string, number>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<UserWithRoles> | null>
  >
}

export function getUsersTableColumns({
  verificationCounts,
  roleCounts,
  setRowAction,
}: GetUsersTableColumnsProps): ColumnDef<UserWithRoles>[] {
  return [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    {
      id: "search",
      accessorFn: (row) => `${row.firstName} ${row.lastName} ${row.phone}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name / Phone" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {row.original.firstName} {row.original.lastName}
            </span>
            <span className="text-sm text-muted-foreground">
              {row.original.phone}
            </span>
          </div>
        )
      },
      meta: {
        label: "Name or Phone",
        placeholder: "Search names or phone...",
        variant: "text",
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "email",
      accessorKey: "email",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Email" />
      ),
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <span className="max-w-48 truncate">{row.getValue("email")}</span>
          </div>
        )
      },
      meta: {
        label: "Email",
        placeholder: "Search emails...",
        variant: "text",
        icon: Mail,
      },
      enableColumnFilter: true,
    },
    {
      id: "storeName",
      accessorKey: "storeName",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Store Name" />
      ),
      cell: ({ row }) => {
        const isSeller = row.original.userRoles.some(
          (userRole) => userRole.role?.name?.toLowerCase() === "seller"
        )

        if (!isSeller) {
          return <span className="text-muted-foreground">—</span>
        }

        const storeName = (row.original as any).storeName as string | null
        return storeName ? (
          <span className="font-medium">{storeName}</span>
        ) : (
          <span className="text-muted-foreground italic">Not set</span>
        )
      },
      enableColumnFilter: false,
      enableSorting: true,
    },
    {
      id: "role",
      accessorFn: (row) =>
        row.userRoles.map((ur: any) => ur.role.name).join(", "),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Role" />
      ),
      cell: ({ row }) => {
        const roles = row.original.userRoles.map((ur: any) => ur.role.name)

        if (roles.length === 0) {
          return <Badge variant="outline">No Role</Badge>
        }

        if (roles.length === 1) {
          return <Badge variant="outline">{roles[0]}</Badge>
        }

        return (
          <div className="flex flex-wrap gap-1">
            <Badge variant="outline">{roles[0]}</Badge>
            {roles.length > 1 && (
              <Badge variant="secondary">+{roles.length - 1}</Badge>
            )}
          </div>
        )
      },
      meta: {
        label: "Role",
        variant: "multiSelect",
        options: Object.entries(roleCounts).map(([role, count]) => ({
          label: role,
          value: role,
          count,
          icon: Shield,
        })),
        icon: Shield,
      },
      enableColumnFilter: true,
    },
    {
      id: "teamMembership",
      accessorFn: (row) => row.teamMembership?.seller?.storeName ?? "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Team Member Of" />
      ),
      cell: ({ row }) => {
        const membership = row.original.teamMembership

        if (!membership) {
          return <span className="text-muted-foreground">—</span>
        }

        const sellerName =
          membership.seller.storeName ||
          `${membership.seller.firstName} ${membership.seller.lastName}`.trim()

        const statusColors = {
          ACTIVE: "bg-green-500/15 text-green-700 dark:text-green-400",
          PENDING: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
          SUSPENDED: "bg-red-500/15 text-red-700 dark:text-red-400",
          REMOVED: "bg-muted text-muted-foreground",
        }

        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5">
                    <Store className="h-3.5 w-3.5 text-muted-foreground" />
                    <Link
                      href={`/en/dashboards/admin/users?email=${encodeURIComponent(membership.seller.email)}`}
                      className="text-sm font-medium hover:underline"
                    >
                      {sellerName}
                    </Link>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-xs px-1.5 py-0">
                      {membership.teamRole.name}
                    </Badge>
                    <Badge
                      className={`text-xs px-1.5 py-0 ${statusColors[membership.status]}`}
                    >
                      {membership.status.toLowerCase()}
                    </Badge>
                  </div>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Team member of <strong>{sellerName}</strong>
                </p>
                <p className="text-xs text-muted-foreground">
                  Role: {membership.teamRole.name}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )
      },
      meta: {
        label: "Team Membership",
        icon: Users,
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "sellerType",
      accessorKey: "sellerType",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Seller Type" />
      ),
      cell: ({ row }) => {
        const isSeller = row.original.userRoles.some(
          (userRole) => userRole.role?.name?.toLowerCase() === "seller"
        )

        if (!isSeller) {
          return <span className="text-muted-foreground">—</span>
        }

        const sellerType = row.original.sellerType
        const label = sellerType
          ? (SELLER_TYPE_LABELS[sellerType] ?? sellerType)
          : "—"
        const variant =
          sellerType === SellerType.VIP
            ? "default"
            : sellerType === SellerType.PRO
              ? "secondary"
              : "outline"

        return <Badge variant={variant}>{label}</Badge>
      },
      meta: {
        label: "Seller Type",
        variant: "select",
        options: SELLER_TYPE_OPTIONS.map((option) => ({
          ...option,
          icon: User,
        })),
        icon: User,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "isVerifiedByAdmin",
      accessorKey: "isVerifiedByAdmin",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Verified" />
      ),
      cell: ({ row }) => {
        const isVerified = row.getValue<boolean>("isVerifiedByAdmin")

        return (
          <Badge variant={isVerified ? "default" : "secondary"}>
            {isVerified ? "Verified" : "Unverified"}
          </Badge>
        )
      },
      meta: {
        label: "Verification Status",
        variant: "select",
        options: [
          {
            label: "Verified",
            value: "true",
            count: verificationCounts.verified || 0,
            icon: UserCheck,
          },
          {
            label: "Unverified",
            value: "false",
            count: verificationCounts.unverified || 0,
            icon: UserIcon,
          },
        ],
        icon: UserCheck,
      },
      enableColumnFilter: true,
    },
    {
      id: "emailVerified",
      accessorFn: (row) => (row.emailVerified ? "true" : "false"),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Email Verified" />
      ),
      cell: ({ row }) => {
        const isVerified = !!row.original.emailVerified

        return (
          <Badge variant={isVerified ? "default" : "secondary"}>
            {isVerified ? "Verified" : "Unverified"}
          </Badge>
        )
      },
      meta: {
        label: "Email Verification",
        variant: "select",
        options: [
          {
            label: "Verified",
            value: "true",
            count: verificationCounts.emailVerified?.verified || 0,
            icon: MailCheck,
          },
          {
            label: "Unverified",
            value: "false",
            count: verificationCounts.emailVerified?.unverified || 0,
            icon: MailX,
          },
        ],
        icon: MailCheck,
      },
      enableColumnFilter: true,
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created At" />
      ),
      cell: ({ cell }) => formatDate(cell.getValue<Date>()),
      meta: {
        label: "Created At",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        const [isUpdatePending, startUpdateTransition] = React.useTransition()
        const [isImpersonating, setIsImpersonating] = React.useState(false)

        const handleLoginAs = async () => {
          setIsImpersonating(true)
          try {
            // Get current locale from URL path
            const currentLocale = window.location.pathname.split("/")[1] || "en"

            const response = await fetch("/api/admin/impersonate", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                userId: row.original.id,
                locale: currentLocale,
              }),
            })

            if (!response.ok) {
              const data = await response.json()
              throw new Error(
                data.error || "Failed to generate impersonation token"
              )
            }

            const data = await response.json()

            // Navigate to impersonation page (same window - replaces current session)
            const impersonateUrl = `/${currentLocale}/impersonate?token=${encodeURIComponent(data.token)}`
            toast.success(`Logging in as ${data.targetUser.name}...`)

            // Use window.location to navigate (this will replace the admin session)
            window.location.href = impersonateUrl
          } catch (error) {
            toast.error(getErrorMessage(error))
            setIsImpersonating(false)
          }
        }

        return (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Open menu"
                variant="ghost"
                className="flex size-8 p-0 data-[state=open]:bg-muted"
              >
                <Ellipsis className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onSelect={() => setRowAction({ row, variant: "update" })}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={handleLoginAs}
                disabled={isImpersonating}
              >
                <ExternalLink className="mr-2 size-4" />
                Login As
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Verification</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={
                      row.original.isVerifiedByAdmin ? "verified" : "unverified"
                    }
                    onValueChange={(value) => {
                      startUpdateTransition(() => {
                        toast.promise(
                          updateUser({
                            id: row.original.id,
                            firstName: row.original.firstName,
                            lastName: row.original.lastName,
                            email: row.original.email,
                            phone: row.original.phone,
                            isVerifiedByAdmin: value === "verified",
                          }),
                          {
                            loading: "Updating...",
                            success: "User verification updated",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                  >
                    <DropdownMenuRadioItem
                      value="verified"
                      disabled={isUpdatePending}
                    >
                      Verified
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="unverified"
                      disabled={isUpdatePending}
                    >
                      Unverified
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Email Verification</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={row.original.emailVerified ? "verified" : "unverified"}
                    onValueChange={(value) => {
                      startUpdateTransition(() => {
                        toast.promise(
                          updateEmailVerification({
                            userId: row.original.id,
                            emailVerified: value === "verified",
                          }),
                          {
                            loading: "Updating...",
                            success: "Email verification updated",
                            error: (err) => getErrorMessage(err),
                          }
                        )
                      })
                    }}
                  >
                    <DropdownMenuRadioItem
                      value="verified"
                      disabled={isUpdatePending}
                    >
                      Verified
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem
                      value="unverified"
                      disabled={isUpdatePending}
                    >
                      Unverified
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setRowAction({ row, variant: "delete" })}
              >
                Archive
                <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 30,
    },
  ]
}
