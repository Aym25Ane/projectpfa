"use client"

import * as React from "react"
import { useCallback, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import {
  reactivateTeamMember,
  removeTeamMember,
  suspendTeamMember,
} from "@/actions/seller-team/members"
import { toast } from "sonner"
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  MoreVertical,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  UserX,
  Users,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { cn } from "@/lib/utils"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PermissionGate } from "@/components/auth/permission-gate"
import { AddMemberDialog } from "./add-member-dialog"
import { MemberDetailsSheet } from "./member-details-sheet"

interface TeamMember {
  id: string
  userId: string
  displayName: string | null
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "REMOVED"
  notes: string | null
  createdAt: Date
  joinedAt: Date
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    image: string | null
    mustChangePassword?: boolean
  }
  teamRole: {
    id: string
    name: string
    permissionIds?: string[]
  }
}

interface TeamRole {
  id: string
  name: string
  description: string | null
  permissionIds: string[]
  isActive: boolean
  _count: {
    members: number
  }
}

interface TeamMembersManagerProps {
  initialMembers: TeamMember[]
  roles: TeamRole[]
  dictionary: DictionaryType
  locale: string
}

const statusConfig = {
  ACTIVE: {
    label: "Active",
    icon: CheckCircle,
    className: "bg-green-500/15 text-green-700 dark:text-green-400",
  },
  PENDING: {
    label: "Pending",
    icon: Clock,
    className: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  },
  SUSPENDED: {
    label: "Suspended",
    icon: UserMinus,
    className: "bg-red-500/15 text-red-700 dark:text-red-400",
  },
  REMOVED: {
    label: "Removed",
    icon: UserX,
    className: "bg-muted text-muted-foreground",
  },
}

export function TeamMembersManager({
  initialMembers,
  roles,
  dictionary: _dictionary,
  locale,
}: TeamMembersManagerProps) {
  const router = useRouter()
  const params = useParams()
  const lang = params.lang ?? locale

  const [isPending, startTransition] = useTransition()
  const [members, setMembers] = useState<TeamMember[]>(initialMembers)
  const [filter, setFilter] = useState("")
  const [showInviteDialog, setShowInviteDialog] = useState(false)
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null)
  const [showRemoveDialog, setShowRemoveDialog] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null)

  // Filter members
  const filteredMembers = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return members

    return members.filter((member) => {
      const fullName = `${member.user.firstName} ${member.user.lastName}`.trim()
      return [
        member.displayName,
        fullName,
        member.user.email,
        member.teamRole.name,
      ].some((field) => field?.toLowerCase().includes(query))
    })
  }, [filter, members])

  // Group by status
  const activeMembers = useMemo(
    () => filteredMembers.filter((m) => m.status === "ACTIVE"),
    [filteredMembers]
  )
  const suspendedMembers = useMemo(
    () => filteredMembers.filter((m) => m.status === "SUSPENDED"),
    [filteredMembers]
  )

  const activeRoles = useMemo(() => roles.filter((r) => r.isActive), [roles])

  const handleSuspend = useCallback(
    async (memberId: string) => {
      startTransition(async () => {
        const result = await suspendTeamMember(memberId)
        if (result.success) {
          toast.success("Member suspended")
          setMembers((prev) =>
            prev.map((m) =>
              m.id === memberId ? { ...m, status: "SUSPENDED" as const } : m
            )
          )
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to suspend member")
        }
      })
    },
    [router]
  )

  const handleReactivate = useCallback(
    async (memberId: string) => {
      startTransition(async () => {
        const result = await reactivateTeamMember(memberId)
        if (result.success) {
          toast.success("Member reactivated")
          setMembers((prev) =>
            prev.map((m) =>
              m.id === memberId ? { ...m, status: "ACTIVE" as const } : m
            )
          )
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to reactivate member")
        }
      })
    },
    [router]
  )

  const handleRemove = useCallback(
    async (memberId: string) => {
      startTransition(async () => {
        const result = await removeTeamMember(memberId)
        if (result.success) {
          toast.success("Member removed")
          setMembers((prev) =>
            prev.map((m) =>
              m.id === memberId ? { ...m, status: "REMOVED" as const } : m
            )
          )
          setShowRemoveDialog(false)
          setMemberToRemove(null)
          router.refresh()
        } else {
          toast.error(result.error ?? "Failed to remove member")
        }
      })
    },
    [router]
  )

  const handleMemberCreated = useCallback(
    (newMember: TeamMember) => {
      setMembers((prev) => [...prev, newMember])
      setShowInviteDialog(false)
      router.refresh()
    },
    [router]
  )

  const handleMemberUpdated = useCallback(
    (updatedMember: TeamMember) => {
      setMembers((prev) =>
        prev.map((m) => (m.id === updatedMember.id ? updatedMember : m))
      )
      setSelectedMember(updatedMember)
      router.refresh()
    },
    [router]
  )

  const renderMemberCard = (member: TeamMember) => {
    const status = statusConfig[member.status]
    const StatusIcon = status.icon
    const fullName = `${member.user.firstName} ${member.user.lastName}`.trim()
    const displayName =
      member.displayName ?? (fullName || member.user.email) ?? "User"
    const initials = displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)

    return (
      <Card
        key={member.id}
        className={cn(
          "cursor-pointer transition-colors hover:bg-muted/50",
          selectedMember?.id === member.id && "border-primary"
        )}
        onClick={() => setSelectedMember(member)}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage
                  src={member.user.image ?? undefined}
                  alt={displayName}
                />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium truncate">{displayName}</h4>
                  <Badge className={cn("shrink-0 gap-1", status.className)}>
                    <StatusIcon className="h-3 w-3" />
                    {status.label}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {member.user.email}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Shield className="h-3 w-3" />
                  {member.teamRole.name}
                </div>
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {member.status === "ACTIVE" && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSuspend(member.id)
                    }}
                    disabled={isPending}
                  >
                    <UserMinus className="mr-2 h-4 w-4" />
                    Suspend
                  </DropdownMenuItem>
                )}
                {member.status === "SUSPENDED" && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation()
                      handleReactivate(member.id)
                    }}
                    disabled={isPending}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Reactivate
                  </DropdownMenuItem>
                )}
                {member.status !== "REMOVED" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation()
                        setMemberToRemove(member)
                        setShowRemoveDialog(true)
                      }}
                      disabled={isPending}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Remove
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/${lang}/dashboards/seller/team`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Team Members</h1>
            <p className="text-muted-foreground">
              Add and manage your team members
            </p>
          </div>
        </div>
        <PermissionGate permission="team:manage">
          <Button
            onClick={() => setShowInviteDialog(true)}
            disabled={activeRoles.length === 0}
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Add Member
          </Button>
        </PermissionGate>
      </div>

      {/* Warning if no active roles */}
      {activeRoles.length === 0 && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="flex items-center gap-4 py-4">
            <Shield className="h-8 w-8 text-yellow-600" />
            <div className="flex-1">
              <h4 className="font-medium text-yellow-700 dark:text-yellow-400">
                No Active Roles
              </h4>
              <p className="text-sm text-yellow-600 dark:text-yellow-500">
                You need to create at least one active role before you can add
                team members.
              </p>
            </div>
            <PermissionGate permission="team:manage">
              <Button variant="outline" asChild>
                <Link href={`/${lang}/dashboards/seller/team/roles`}>
                  Create Role
                </Link>
              </Button>
            </PermissionGate>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search members..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Members Tabs */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList>
          <TabsTrigger value="active" className="gap-2">
            <CheckCircle className="h-4 w-4" />
            Active ({activeMembers.length})
          </TabsTrigger>
          <TabsTrigger value="suspended" className="gap-2">
            <UserMinus className="h-4 w-4" />
            Suspended ({suspendedMembers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6">
          {activeMembers.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No Active Members</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-2">
                  You don&apos;t have any active team members yet. Add someone
                  to get started.
                </p>
                {activeRoles.length > 0 && (
                  <PermissionGate permission="team:manage">
                    <Button
                      className="mt-4"
                      onClick={() => setShowInviteDialog(true)}
                    >
                      <UserPlus className="mr-2 h-4 w-4" />
                      Add Member
                    </Button>
                  </PermissionGate>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {activeMembers.map(renderMemberCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="suspended" className="mt-6">
          {suspendedMembers.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <UserMinus className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No Suspended Members</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-2">
                  You don&apos;t have any suspended team members.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {suspendedMembers.map(renderMemberCard)}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add Member Dialog */}
      <PermissionGate permission="team:manage">
        <AddMemberDialog
          open={showInviteDialog}
          onOpenChange={setShowInviteDialog}
          roles={activeRoles}
          onSuccess={handleMemberCreated}
        />
      </PermissionGate>

      {/* Member Details Sheet */}
      <MemberDetailsSheet
        member={selectedMember}
        roles={activeRoles}
        onClose={() => setSelectedMember(null)}
        onUpdate={handleMemberUpdated}
        onSuspend={handleSuspend}
        onReactivate={handleReactivate}
        onRemove={(id) => {
          const member = members.find((m) => m.id === id)
          if (member) {
            setMemberToRemove(member)
            setShowRemoveDialog(true)
          }
        }}
        isPending={isPending}
      />

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove{" "}
              <strong>
                {memberToRemove?.displayName ??
                  (`${memberToRemove?.user.firstName ?? ""} ${memberToRemove?.user.lastName ?? ""}`.trim() ||
                    memberToRemove?.user.email)}
              </strong>{" "}
              from your team? They will lose access immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => memberToRemove && handleRemove(memberToRemove.id)}
              disabled={isPending}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
