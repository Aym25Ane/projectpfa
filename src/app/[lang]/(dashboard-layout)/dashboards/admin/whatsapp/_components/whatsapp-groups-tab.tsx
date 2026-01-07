"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import {
  MoreVertical,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react"

import type { WhatsAppGroupData } from "../_lib/queries"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  addMembersToGroup,
  createGroupAction,
  deleteGroupAction,
  sendGroupMessageAction,
  syncGroupsFromWhatsApp,
} from "../_lib/actions"

interface WhatsAppGroupsTabProps {
  groups: WhatsAppGroupData[]
  sellers: Array<{
    id: string
    firstName: string
    lastName: string
    phone: string
    roles?: string[]
  }>
}

export function WhatsAppGroupsTab({
  groups: initialGroups,
  sellers,
}: WhatsAppGroupsTabProps) {
  const [groups, setGroups] = useState(initialGroups)
  const [isPending, startTransition] = useTransition()

  // Create group dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState("")
  const [selectedSellers, setSelectedSellers] = useState<string[]>([])

  // Send message dialog
  const [isSendOpen, setIsSendOpen] = useState(false)
  const [sendToGroupId, setSendToGroupId] = useState<string | null>(null)
  const [messageText, setMessageText] = useState("")

  // Add members dialog
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false)
  const [addToGroupId, setAddToGroupId] = useState<string | null>(null)
  const [newMemberPhones, setNewMemberPhones] = useState("")

  // View members dialog
  const [isViewMembersOpen, setIsViewMembersOpen] = useState(false)
  const [viewGroupId, setViewGroupId] = useState<string | null>(null)

  const handleCreateGroup = () => {
    if (!newGroupName.trim()) {
      toast.error("Please enter a group name")
      return
    }

    // WasenderAPI requires at least 1 participant
    if (selectedSellers.length === 0) {
      toast.error("Please select at least one seller to add to the group")
      return
    }

    startTransition(async () => {
      try {
        const phoneNumbers = sellers
          .filter((s) => selectedSellers.includes(s.id))
          .map((s) => s.phone)

        const result = await createGroupAction(newGroupName, phoneNumbers)

        if (result.success) {
          toast.success("Group created successfully")
          setIsCreateOpen(false)
          setNewGroupName("")
          setSelectedSellers([])
          // Refresh groups
          const syncResult = await syncGroupsFromWhatsApp()
          if (syncResult.success && syncResult.groups) {
            setGroups(syncResult.groups)
          }
        } else {
          toast.error(result.error || "Failed to create group")
        }
      } catch (error) {
        toast.error("An error occurred while creating the group")
        console.error(error)
      }
    })
  }

  const handleSyncGroups = () => {
    startTransition(async () => {
      try {
        const result = await syncGroupsFromWhatsApp()
        if (result.success && result.groups) {
          setGroups(result.groups)
          toast.success(`Synced ${result.groups.length} groups from WhatsApp`)
        } else {
          toast.error(result.error || "Failed to sync groups")
        }
      } catch (error) {
        toast.error("An error occurred while syncing groups")
        console.error(error)
      }
    })
  }

  const handleSendMessage = () => {
    if (!sendToGroupId || !messageText.trim()) {
      toast.error("Please enter a message")
      return
    }

    startTransition(async () => {
      try {
        const result = await sendGroupMessageAction(sendToGroupId, messageText)
        if (result.success) {
          toast.success("Message sent to group")
          setIsSendOpen(false)
          setMessageText("")
          setSendToGroupId(null)
        } else {
          toast.error(result.error || "Failed to send message")
        }
      } catch (error) {
        toast.error("An error occurred while sending the message")
        console.error(error)
      }
    })
  }

  const handleAddMembers = () => {
    if (!addToGroupId || !newMemberPhones.trim()) {
      toast.error("Please enter phone numbers")
      return
    }

    startTransition(async () => {
      try {
        const phones = newMemberPhones
          .split(/[,\n]/)
          .map((p) => p.trim())
          .filter(Boolean)

        const result = await addMembersToGroup(addToGroupId, phones)
        if (result.success) {
          toast.success(`Added ${result.addedCount || 0} members to group`)
          setIsAddMembersOpen(false)
          setNewMemberPhones("")
          setAddToGroupId(null)
          // Refresh groups
          const syncResult = await syncGroupsFromWhatsApp()
          if (syncResult.success && syncResult.groups) {
            setGroups(syncResult.groups)
          }
        } else {
          toast.error(result.error || "Failed to add members")
        }
      } catch (error) {
        toast.error("An error occurred while adding members")
        console.error(error)
      }
    })
  }

  const handleDeleteGroup = (groupId: string, groupName: string) => {
    if (
      !confirm(
        `Are you sure you want to delete group "${groupName}"? This will only remove it from tracking, not from WhatsApp.`
      )
    ) {
      return
    }

    startTransition(async () => {
      try {
        const result = await deleteGroupAction(groupId)
        if (result.success) {
          toast.success("Group deleted from tracking")
          setGroups(groups.filter((g) => g.id !== groupId))
        } else {
          toast.error(result.error || "Failed to delete group")
        }
      } catch (error) {
        toast.error("An error occurred while deleting the group")
        console.error(error)
      }
    })
  }

  const currentGroup = viewGroupId
    ? groups.find((g) => g.id === viewGroupId)
    : null

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Group
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create WhatsApp Group</DialogTitle>
              <DialogDescription>
                Create a new WhatsApp group. You must select at least one
                member.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="groupName">Group Name</Label>
                <Input
                  id="groupName"
                  placeholder="e.g., Casablanca Sellers"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>
                  Select Members <span className="text-destructive">*</span>
                </Label>
                <div className="max-h-48 overflow-y-auto border rounded-md p-2 space-y-2">
                  {sellers.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      No users with phone numbers found. Add phone numbers to
                      users first.
                    </p>
                  ) : (
                    sellers.map((seller) => (
                      <label
                        key={seller.id}
                        className="flex items-center gap-2 p-2 rounded hover:bg-muted cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedSellers.includes(seller.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedSellers([
                                ...selectedSellers,
                                seller.id,
                              ])
                            } else {
                              setSelectedSellers(
                                selectedSellers.filter((id) => id !== seller.id)
                              )
                            }
                          }}
                          className="h-4 w-4"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm">
                            {seller.firstName} {seller.lastName}
                          </span>
                          {seller.roles && seller.roles.length > 0 && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              ({seller.roles.join(", ")})
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {seller.phone}
                        </span>
                      </label>
                    ))
                  )}
                </div>
                {selectedSellers.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {selectedSellers.length} member(s) selected
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateGroup}
                disabled={
                  isPending ||
                  !newGroupName.trim() ||
                  selectedSellers.length === 0
                }
              >
                {isPending ? "Creating..." : "Create Group"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button
          variant="outline"
          onClick={handleSyncGroups}
          disabled={isPending}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${isPending ? "animate-spin" : ""}`}
          />
          Sync from WhatsApp
        </Button>
      </div>

      {/* Groups List */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">No Groups Yet</p>
            <p className="text-sm text-muted-foreground mb-4">
              Create a group or sync existing groups from WhatsApp
            </p>
            <div className="flex gap-2">
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Group
              </Button>
              <Button variant="outline" onClick={handleSyncGroups}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Sync Groups
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              WhatsApp Groups
            </CardTitle>
            <CardDescription>
              Manage your WhatsApp groups and send messages to sellers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Group Name</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => (
                  <TableRow key={group.id}>
                    <TableCell className="font-medium">{group.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {group.participantCount} members
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={group.isActive ? "default" : "secondary"}>
                        {group.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(group.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              setViewGroupId(group.id)
                              setIsViewMembersOpen(true)
                            }}
                          >
                            <Users className="mr-2 h-4 w-4" />
                            View Members
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setSendToGroupId(group.id)
                              setIsSendOpen(true)
                            }}
                          >
                            <Send className="mr-2 h-4 w-4" />
                            Send Message
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setAddToGroupId(group.id)
                              setIsAddMembersOpen(true)
                            }}
                          >
                            <UserPlus className="mr-2 h-4 w-4" />
                            Add Members
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() =>
                              handleDeleteGroup(group.id, group.name)
                            }
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Send Message Dialog */}
      <Dialog open={isSendOpen} onOpenChange={setIsSendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Group Message</DialogTitle>
            <DialogDescription>
              Send a message to all members of this group
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="message">Message</Label>
              <Textarea
                id="message"
                placeholder="Type your message here..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSendOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendMessage} disabled={isPending}>
              {isPending ? "Sending..." : "Send Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Members Dialog */}
      <Dialog open={isAddMembersOpen} onOpenChange={setIsAddMembersOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Members to Group</DialogTitle>
            <DialogDescription>
              Enter phone numbers to add to the group (one per line or
              comma-separated)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phones">Phone Numbers</Label>
              <Textarea
                id="phones"
                placeholder="212612345678&#10;212698765432"
                value={newMemberPhones}
                onChange={(e) => setNewMemberPhones(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsAddMembersOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleAddMembers} disabled={isPending}>
              {isPending ? "Adding..." : "Add Members"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Members Dialog */}
      <Dialog open={isViewMembersOpen} onOpenChange={setIsViewMembersOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Group Members</DialogTitle>
            <DialogDescription>
              {currentGroup?.name} - {currentGroup?.participantCount} members
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-64 overflow-y-auto">
            {currentGroup?.members && currentGroup.members.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Phone</TableHead>
                    <TableHead>Seller</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentGroup.members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-mono text-sm">
                        {member.phoneNumber}
                      </TableCell>
                      <TableCell>
                        {member.seller
                          ? `${member.seller.firstName} ${member.seller.lastName}`
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {member.isAdmin ? (
                          <Badge variant="default">Admin</Badge>
                        ) : (
                          <Badge variant="secondary">Member</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No member data available. Try syncing from WhatsApp.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsViewMembersOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
