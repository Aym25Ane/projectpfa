"use client"

import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { Edit, Plus, Save, Trash2 } from "lucide-react"

import { saveInboundAccessControl } from "../_lib/actions"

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
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type AccessRule = {
  inboundKey: string
  sellerIds: string[]
}

interface WhatsAppNumberAccessTabProps {
  inboundAllowedSellers: Record<string, string[]> | null | undefined
  sellers: Array<{
    id: string
    firstName: string
    lastName: string
    phone: string
  }>
}

function toRules(map: Record<string, string[]> | null | undefined): AccessRule[] {
  if (!map) return []

  return Object.entries(map)
    .filter(([key, value]) => key.trim() && Array.isArray(value))
    .map(([inboundKey, sellerIds]) => ({
      inboundKey,
      sellerIds: sellerIds.filter(Boolean),
    }))
}

export function WhatsAppNumberAccessTab({
  inboundAllowedSellers,
  sellers,
}: WhatsAppNumberAccessTabProps) {
  const [isPending, startTransition] = useTransition()
  const [rules, setRules] = useState<AccessRule[]>(toRules(inboundAllowedSellers))

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [draftKey, setDraftKey] = useState("")
  const [draftSellerIds, setDraftSellerIds] = useState<string[]>([])

  const sellerMap = useMemo(
    () => new Map(sellers.map((seller) => [seller.id, seller])),
    [sellers]
  )

  function openCreateDialog() {
    setEditingIndex(null)
    setDraftKey("")
    setDraftSellerIds([])
    setIsDialogOpen(true)
  }

  function openEditDialog(index: number) {
    const rule = rules[index]
    if (!rule) return

    setEditingIndex(index)
    setDraftKey(rule.inboundKey)
    setDraftSellerIds(rule.sellerIds)
    setIsDialogOpen(true)
  }

  function saveDraftRule() {
    const key = draftKey.trim()

    if (!key) {
      toast.error("Please enter the inbound number/session key")
      return
    }

    if (draftSellerIds.length === 0) {
      toast.error("Please select at least one seller")
      return
    }

    const normalizedSellerIds = Array.from(new Set(draftSellerIds))
    const nextRule: AccessRule = {
      inboundKey: key,
      sellerIds: normalizedSellerIds,
    }

    setRules((prev) => {
      if (editingIndex === null) {
        const alreadyExists = prev.some(
          (rule) => rule.inboundKey.trim().toLowerCase() === key.toLowerCase()
        )

        if (alreadyExists) {
          toast.error("This inbound key already exists. Use Edit instead.")
          return prev
        }

        return [...prev, nextRule]
      }

      const next = [...prev]
      next[editingIndex] = nextRule
      return next
    })

    setIsDialogOpen(false)
  }

  function removeRule(index: number) {
    setRules((prev) => prev.filter((_, i) => i !== index))
  }

  function saveAllChanges() {
    const mapping = rules.reduce(
      (acc, rule) => {
        const key = rule.inboundKey.trim()
        const sellerIds = Array.from(new Set(rule.sellerIds.filter(Boolean)))

        if (key && sellerIds.length > 0) {
          acc[key] = sellerIds
        }

        return acc
      },
      {} as Record<string, string[]>
    )

    startTransition(async () => {
      const result = await saveInboundAccessControl(mapping)

      if (result.success) {
        toast.success("Inbound access mapping saved")
      } else {
        toast.error(result.error || "Failed to save mapping")
      }
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Number Access Management</CardTitle>
          <CardDescription>
            Add inbound number/session keys and assign allowed sellers.
            <br />
            Key examples: <strong>2126XXXXXXXX</strong> or <strong>session:main-device</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={openCreateDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Add Number/Session
            </Button>

            <Button
              type="button"
              variant="default"
              onClick={saveAllChanges}
              disabled={isPending}
            >
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </Button>
          </div>

          {rules.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No rules yet. Add a number/session and assign sellers.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Inbound Key</TableHead>
                  <TableHead>Assigned Sellers</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule, index) => (
                  <TableRow key={`${rule.inboundKey}-${index}`}>
                    <TableCell className="font-mono text-xs sm:text-sm">
                      {rule.inboundKey}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {rule.sellerIds.map((sellerId) => {
                          const seller = sellerMap.get(sellerId)
                          const label = seller
                            ? `${seller.firstName} ${seller.lastName}`
                            : sellerId

                          return (
                            <Badge key={`${rule.inboundKey}-${sellerId}`} variant="secondary">
                              {label}
                            </Badge>
                          )
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(index)}
                        >
                          <Edit className="mr-2 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeRule(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingIndex === null ? "Add Inbound Rule" : "Edit Inbound Rule"}</DialogTitle>
            <DialogDescription>
              Choose inbound key and the sellers allowed to send commands to it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Inbound Number/Session</label>
              <Input
                placeholder="2126XXXXXXXX or session:main-device"
                value={draftKey}
                onChange={(event) => setDraftKey(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Allowed Sellers</label>
              <div className="max-h-72 overflow-y-auto rounded border p-2">
                {sellers.map((seller) => {
                  const checked = draftSellerIds.includes(seller.id)

                  return (
                    <label
                      key={`draft-${seller.id}`}
                      className="flex cursor-pointer items-center gap-2 rounded p-1.5 hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          const next = new Set(draftSellerIds)

                          if (event.target.checked) {
                            next.add(seller.id)
                          } else {
                            next.delete(seller.id)
                          }

                          setDraftSellerIds(Array.from(next))
                        }}
                      />
                      <span className="text-sm">
                        {seller.firstName} {seller.lastName}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {seller.phone}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={saveDraftRule}>
              {editingIndex === null ? "Add" : "Update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
