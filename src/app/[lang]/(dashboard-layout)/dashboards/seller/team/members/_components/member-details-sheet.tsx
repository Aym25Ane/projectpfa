"use client"

import * as React from "react"
import { useCallback, useState, useTransition } from "react"
import Link from "next/link"
import {
  getTeamMemberActivityLogs,
  updateTeamMember,
} from "@/actions/seller-team/members"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import {
  Calendar,
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  UserMinus,
  UserX,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { PermissionGate } from "@/components/auth/permission-gate"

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
  isActive: boolean
}

interface ActivityLog {
  id: string
  action: string
  resourceType: string | null
  resourceId: string | null
  createdAt: Date
}

interface MemberDetailsSheetProps {
  member: TeamMember | null
  roles: TeamRole[]
  onClose: () => void
  onUpdate: (member: TeamMember) => void
  onSuspend: (id: string) => void
  onReactivate: (id: string) => void
  onRemove: (id: string) => void
  isPending: boolean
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

export function MemberDetailsSheet({
  member,
  roles,
  onClose,
  onUpdate,
  onSuspend,
  onReactivate,
  onRemove,
  isPending: externalPending,
}: MemberDetailsSheetProps) {
  const [isPending, startTransition] = useTransition()
  const [displayName, setDisplayName] = useState(member?.displayName ?? "")
  const [selectedRoleId, setSelectedRoleId] = useState(
    member?.teamRole.id ?? ""
  )
  const [notes, setNotes] = useState(member?.notes ?? "")
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)

  // Reset form when member changes
  React.useEffect(() => {
    if (member) {
      setDisplayName(member.displayName ?? "")
      setSelectedRoleId(member.teamRole.id)
      setNotes(member.notes ?? "")
      setActivityLogs([])
    }
  }, [member])

  const loadActivityLogs = useCallback(async () => {
    if (!member) return

    setIsLoadingLogs(true)
    try {
      const result = await getTeamMemberActivityLogs(member.id)
      if (result.success) {
        setActivityLogs(result.data as ActivityLog[])
      }
    } catch (error) {
      console.error("Failed to load activity logs:", error)
    } finally {
      setIsLoadingLogs(false)
    }
  }, [member])

  const handleSave = useCallback(async () => {
    if (!member) return

    startTransition(async () => {
      const result = await updateTeamMember({
        id: member.id,
        displayName: displayName.trim() || undefined,
        teamRoleId:
          selectedRoleId !== member.teamRole.id ? selectedRoleId : undefined,
        notes: notes.trim() || undefined,
      })

      if (result.success && result.data) {
        toast.success("Member updated")
        onUpdate(result.data as TeamMember)
      } else {
        toast.error(result.error ?? "Failed to update member")
      }
    })
  }, [member, displayName, selectedRoleId, notes, onUpdate])

  const hasChanges = React.useMemo(() => {
    if (!member) return false
    return (
      displayName !== (member.displayName ?? "") ||
      selectedRoleId !== member.teamRole.id ||
      notes !== (member.notes ?? "")
    )
  }, [member, displayName, selectedRoleId, notes])

  if (!member) return null

  const status = statusConfig[member.status]
  const StatusIcon = status.icon
  const fullName = `${member.user.firstName} ${member.user.lastName}`.trim()
  const memberDisplayName =
    member.displayName ?? (fullName || member.user.email) ?? "User"
  const initials = memberDisplayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <Sheet open={!!member} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl overflow-hidden flex flex-col">
        <SheetHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle>Team Member Details</SheetTitle>
              <SheetDescription>
                View and manage team member information
              </SheetDescription>
            </div>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </Button>
            </SheetClose>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="mt-6 space-y-6 pb-6">
            {/* Member Info Header */}
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 flex-shrink-0">
                <AvatarImage
                  src={member.user.image ?? undefined}
                  alt={memberDisplayName}
                />
                <AvatarFallback className="text-lg">{initials}</AvatarFallback>
              </Avatar>
              <div className="space-y-1 min-w-0">
                <h3 className="font-semibold text-lg truncate">
                  {memberDisplayName}
                </h3>
                <p className="text-sm text-muted-foreground truncate">
                  {member.user.email}
                </p>
                <Badge className={cn("gap-1", status.className)}>
                  <StatusIcon className="h-3 w-3" />
                  {status.label}
                </Badge>
              </div>
            </div>

            <Separator />

            <Tabs defaultValue="details" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="activity" onClick={loadActivityLogs}>
                  Activity
                </TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="space-y-4 mt-4">
                {/* Status Info */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">
                      <Calendar className="inline mr-1 h-3 w-3" />
                      Added
                    </Label>
                    <p className="text-sm">
                      {formatDistanceToNow(new Date(member.createdAt), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  {member.joinedAt && (
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        <CheckCircle className="inline mr-1 h-3 w-3" />
                        First Login
                      </Label>
                      <p className="text-sm">
                        {formatDistanceToNow(new Date(member.joinedAt), {
                          addSuffix: true,
                        })}
                      </p>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Editable Fields */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="displayName">Display Name</Label>
                    <Input
                      id="displayName"
                      placeholder="Custom display name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      disabled={isPending || member.status === "REMOVED"}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select
                      value={selectedRoleId}
                      onValueChange={setSelectedRoleId}
                      disabled={isPending || member.status === "REMOVED"}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map((role) => (
                          <SelectItem key={role.id} value={role.id}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Internal Notes</Label>
                    <Textarea
                      id="notes"
                      placeholder="Notes about this team member..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      disabled={isPending || member.status === "REMOVED"}
                      rows={3}
                    />
                  </div>

                  {hasChanges && member.status !== "REMOVED" && (
                    <PermissionGate permission="team:manage">
                      <Button
                        onClick={handleSave}
                        disabled={isPending}
                        className="w-full"
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Save Changes
                          </>
                        )}
                      </Button>
                    </PermissionGate>
                  )}
                </div>

                <Separator />

                {/* Actions */}
                {member.status !== "REMOVED" && (
                  <PermissionGate permission="team:manage">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">
                        Actions
                      </Label>
                      <div className="flex gap-2">
                        {member.status === "ACTIVE" && (
                          <Button
                            variant="outline"
                            onClick={() => onSuspend(member.id)}
                            disabled={externalPending}
                            className="flex-1"
                          >
                            <UserMinus className="mr-2 h-4 w-4" />
                            Suspend
                          </Button>
                        )}
                        {member.status === "SUSPENDED" && (
                          <Button
                            variant="outline"
                            onClick={() => onReactivate(member.id)}
                            disabled={externalPending}
                            className="flex-1"
                          >
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Reactivate
                          </Button>
                        )}
                        <Button
                          variant="destructive"
                          onClick={() => onRemove(member.id)}
                          disabled={externalPending}
                          className="flex-1"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </PermissionGate>
                )}
              </TabsContent>

              <TabsContent value="activity" className="mt-4">
                {isLoadingLogs ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : activityLogs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Clock className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No activity recorded yet
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activityLogs.map((log) => {
                      const isOrderActivity =
                        log.resourceType === "order" && log.resourceId

                      return (
                        <div
                          key={log.id}
                          className="flex items-start gap-3 rounded-lg border p-3"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted flex-shrink-0">
                            <Shield className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 space-y-1 min-w-0">
                            <p className="text-sm font-medium">{log.action}</p>
                            {log.resourceType && (
                              <div className="text-xs text-muted-foreground">
                                {isOrderActivity ? (
                                  <Link
                                    href={`/en/dashboards/seller/orders/${log.resourceId}`}
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                    onClick={onClose}
                                  >
                                    View Order
                                    <ExternalLink className="h-3 w-3" />
                                  </Link>
                                ) : (
                                  <span className="truncate">
                                    {log.resourceType}
                                    {log.resourceId && `: ${log.resourceId}`}
                                  </span>
                                )}
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(log.createdAt), {
                                addSuffix: true,
                              })}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
