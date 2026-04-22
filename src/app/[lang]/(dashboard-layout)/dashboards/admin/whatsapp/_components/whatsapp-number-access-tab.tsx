"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { Edit, Loader2, Plus, Search, Trash2, X } from "lucide-react"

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
import {
  getInboundEligibleSellersAction,
  saveInboundAccessControl,
} from "../_lib/actions"

type AccessRule = {
  inboundKey: string
  sellerIds: string[]
}

type EligibleSeller = {
  id: string
  firstName: string
  lastName: string
  phone: string
  hasWhatsAppNumber: boolean
}

const SELLERS_PAGE_SIZE = 30

interface WhatsAppNumberAccessTabProps {
  inboundAllowedSellers: Record<string, string[]> | null | undefined
  sellers: Array<{
    id: string
    firstName: string
    lastName: string
    phone: string
  }>
}

function toRules(
  map: Record<string, string[]> | null | undefined
): AccessRule[] {
  if (!map) return []

  return Object.entries(map)
    .filter(([key, value]) => key.trim() && Array.isArray(value))
    .map(([inboundKey, sellerIds]) => ({
      inboundKey,
      sellerIds: sellerIds.filter(Boolean),
    }))
}

function toMapping(rules: AccessRule[]) {
  return rules.reduce(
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
}

export function WhatsAppNumberAccessTab({
  inboundAllowedSellers,
  sellers,
}: WhatsAppNumberAccessTabProps) {
  const [isPending, startTransition] = useTransition()
  const [rules, setRules] = useState<AccessRule[]>(
    toRules(inboundAllowedSellers)
  )

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingInboundKey, setEditingInboundKey] = useState<string | null>(
    null
  )
  const [draftKey, setDraftKey] = useState("")
  const [draftSellerIds, setDraftSellerIds] = useState<string[]>([])

  const [sellerSearch, setSellerSearch] = useState("")
  const [debouncedSellerSearch, setDebouncedSellerSearch] = useState("")
  const [sellerPhoneFilter, setSellerPhoneFilter] = useState<
    "all" | "with-whatsapp-number"
  >("all")
  const [availableSellers, setAvailableSellers] = useState<EligibleSeller[]>([])
  const [sellersPage, setSellersPage] = useState(1)
  const [hasMoreSellers, setHasMoreSellers] = useState(true)
  const [isLoadingSellers, setIsLoadingSellers] = useState(false)
  const [hasLoadedSellers, setHasLoadedSellers] = useState(false)
  const sellerRequestIdRef = useRef(0)
  const sellerListRef = useRef<HTMLDivElement | null>(null)

  const sellerMap = useMemo(
    () =>
      new Map(
        [...sellers, ...availableSellers].map((seller) => [seller.id, seller])
      ),
    [availableSellers, sellers]
  )

  const selectedSellerDetails = useMemo(
    () =>
      draftSellerIds
        .map((sellerId) => {
          const seller = sellerMap.get(sellerId)
          if (!seller) return null

          return {
            id: sellerId,
            name: `${seller.firstName} ${seller.lastName}`,
            phone: seller.phone,
          }
        })
        .filter(
          (seller): seller is { id: string; name: string; phone: string } =>
            Boolean(seller)
        ),
    [draftSellerIds, sellerMap]
  )

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSellerSearch(sellerSearch.trim())
    }, 250)

    return () => window.clearTimeout(timeoutId)
  }, [sellerSearch])

  async function loadEligibleSellers({
    page,
    append,
  }: {
    page: number
    append: boolean
  }) {
    if (isLoadingSellers) return

    setIsLoadingSellers(true)
    const requestId = ++sellerRequestIdRef.current

    const result = await getInboundEligibleSellersAction({
      page,
      pageSize: SELLERS_PAGE_SIZE,
      search: debouncedSellerSearch,
      phoneFilter: sellerPhoneFilter,
      excludeInboundKey: editingInboundKey ?? undefined,
    })

    if (requestId !== sellerRequestIdRef.current) {
      return
    }

    if (!result.success || !result.data) {
      setIsLoadingSellers(false)
      setHasLoadedSellers(true)
      toast.error(result.error || "Failed to load sellers")
      return
    }

    setAvailableSellers((prev) => {
      const source = append
        ? [...prev, ...result.data.items]
        : result.data.items
      const unique = new Map(source.map((seller) => [seller.id, seller]))
      return Array.from(unique.values())
    })
    setSellersPage(result.data.page)
    setHasMoreSellers(result.data.hasMore)
    setIsLoadingSellers(false)
    setHasLoadedSellers(true)
  }

  useEffect(() => {
    if (!isDialogOpen) return

    setAvailableSellers([])
    setSellersPage(1)
    setHasMoreSellers(true)
    setHasLoadedSellers(false)
    sellerRequestIdRef.current += 1

    if (sellerListRef.current) {
      sellerListRef.current.scrollTop = 0
    }

    void loadEligibleSellers({ page: 1, append: false })
  }, [
    debouncedSellerSearch,
    editingInboundKey,
    isDialogOpen,
    sellerPhoneFilter,
  ])

  function handleSellerListScroll(event: React.UIEvent<HTMLDivElement>) {
    if (isLoadingSellers || !hasMoreSellers) return

    const target = event.currentTarget
    const remaining =
      target.scrollHeight - target.scrollTop - target.clientHeight

    if (remaining <= 80) {
      void loadEligibleSellers({ page: sellersPage + 1, append: true })
    }
  }

  function persistRules(
    nextRules: AccessRule[],
    previousRules: AccessRule[],
    successMessage: string
  ) {
    const mapping = toMapping(nextRules)

    startTransition(async () => {
      const result = await saveInboundAccessControl(mapping)

      if (!result.success) {
        setRules(previousRules)
        toast.error(result.error || "Failed to save mapping")
        return
      }

      toast.success(successMessage)
    })
  }

  function openCreateDialog() {
    setEditingIndex(null)
    setEditingInboundKey(null)
    setDraftKey("")
    setDraftSellerIds([])
    setSellerSearch("")
    setDebouncedSellerSearch("")
    setSellerPhoneFilter("all")
    setIsDialogOpen(true)
  }

  function openEditDialog(index: number) {
    const rule = rules[index]
    if (!rule) return

    setEditingIndex(index)
    setEditingInboundKey(rule.inboundKey)
    setDraftKey(rule.inboundKey)
    setDraftSellerIds(rule.sellerIds)
    setSellerSearch("")
    setDebouncedSellerSearch("")
    setSellerPhoneFilter("all")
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

    const previousRules = rules
    let nextRules = previousRules

    if (editingIndex === null) {
      const alreadyExists = previousRules.some(
        (rule) => rule.inboundKey.trim().toLowerCase() === key.toLowerCase()
      )

      if (alreadyExists) {
        toast.error("This inbound key already exists. Use Edit instead.")
        return
      }

      nextRules = [...previousRules, nextRule]
    } else {
      const duplicateOnAnotherRule = previousRules.some((rule, index) => {
        if (index === editingIndex) return false
        return rule.inboundKey.trim().toLowerCase() === key.toLowerCase()
      })

      if (duplicateOnAnotherRule) {
        toast.error("This inbound key already exists. Use a unique key.")
        return
      }

      nextRules = [...previousRules]
      nextRules[editingIndex] = nextRule
    }

    setRules(nextRules)

    setIsDialogOpen(false)
    setEditingInboundKey(null)

    persistRules(
      nextRules,
      previousRules,
      editingIndex === null
        ? "Inbound access rule added"
        : "Inbound access rule updated"
    )
  }

  function removeRule(index: number) {
    const previousRules = rules
    const nextRules = previousRules.filter((_, i) => i !== index)

    setRules(nextRules)
    persistRules(nextRules, previousRules, "Inbound access rule removed")
  }

  function toggleDraftSeller(sellerId: string, checked: boolean) {
    const next = new Set(draftSellerIds)

    if (checked) {
      next.add(sellerId)
    } else {
      next.delete(sellerId)
    }

    setDraftSellerIds(Array.from(next))
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Number Access Management</CardTitle>
          <CardDescription>
            Add inbound number/session keys and assign allowed sellers.
            <br />
            Key examples: <strong>2126XXXXXXXX</strong> or{" "}
            <strong>session:main-device</strong>.
            <br />
            <span className="text-xs text-muted-foreground">
              Changes are saved automatically when you add, edit, or remove a
              rule.
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={openCreateDialog}
              disabled={isPending}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Number/Session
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
                            <Badge
                              key={`${rule.inboundKey}-${sellerId}`}
                              variant="secondary"
                            >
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
                          disabled={isPending}
                          onClick={() => openEditDialog(index)}
                        >
                          <Edit className="mr-2 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isPending}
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

      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingInboundKey(null)
          }
        }}
      >
        <DialogContent className="h-[90dvh] w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] sm:!max-w-[min(60rem,calc(100vw-2rem))] max-h-[90dvh] overflow-hidden p-0">
          <div className="flex h-full min-h-0 flex-col">
            <DialogHeader className="space-y-2 border-b px-6 py-4">
              <DialogTitle>
                {editingIndex === null
                  ? "Add Inbound Rule"
                  : "Edit Inbound Rule"}
              </DialogTitle>
              <DialogDescription>
                Choose inbound key and assign eligible sellers. Sellers already
                assigned to another inbound key are excluded.
              </DialogDescription>
            </DialogHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-6 min-[980px]:grid min-[980px]:grid-cols-[320px_minmax(0,1fr)] min-[980px]:overflow-hidden">
              <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    Inbound Number/Session
                  </label>
                  <Input
                    placeholder="2126XXXXXXXX or session:main-device"
                    value={draftKey}
                    onChange={(event) => setDraftKey(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Selected Sellers</p>
                  <p className="text-xs text-muted-foreground">
                    {draftSellerIds.length} selected
                  </p>

                  {selectedSellerDetails.length === 0 ? (
                    <div className="rounded-md border border-dashed bg-background px-3 py-6 text-center text-sm text-muted-foreground">
                      No sellers selected yet.
                    </div>
                  ) : (
                    <div className="max-h-28 space-y-1 overflow-y-auto min-[980px]:max-h-[46vh]">
                      {selectedSellerDetails.map((seller) => (
                        <div
                          key={`selected-${seller.id}`}
                          className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {seller.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {seller.phone}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => toggleDraftSeller(seller.id, false)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex min-h-[14rem] flex-1 flex-col rounded-lg border min-[980px]:h-auto min-[980px]:min-h-0">
                <div className="space-y-3 border-b p-4">
                  <label className="text-sm font-medium">Allowed Sellers</label>

                  <div className="grid gap-2 grid-cols-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={sellerSearch}
                        onChange={(event) =>
                          setSellerSearch(event.target.value)
                        }
                        placeholder="Search by seller name or phone"
                        className="ps-9"
                      />
                    </div>

                    <select
                      value={sellerPhoneFilter}
                      onChange={(event) =>
                        setSellerPhoneFilter(
                          event.target.value as "all" | "with-whatsapp-number"
                        )
                      }
                      className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="all">All eligible sellers</option>
                      <option value="with-whatsapp-number">
                        WhatsApp number only
                      </option>
                    </select>
                  </div>
                </div>

                <div
                  ref={sellerListRef}
                  onScroll={handleSellerListScroll}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 touch-pan-y"
                >
                  <div className="space-y-1">
                    {availableSellers.map((seller) => {
                      const checked = draftSellerIds.includes(seller.id)

                      return (
                        <label
                          key={`draft-${seller.id}`}
                          className="flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors hover:bg-muted/60"
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 shrink-0"
                            checked={checked}
                            onChange={(event) =>
                              toggleDraftSeller(seller.id, event.target.checked)
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {seller.firstName} {seller.lastName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {seller.phone}
                            </p>
                          </div>
                          {seller.hasWhatsAppNumber ? (
                            <Badge variant="secondary" className="text-[10px]">
                              WhatsApp
                            </Badge>
                          ) : null}
                        </label>
                      )
                    })}

                    {isLoadingSellers ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading sellers...
                      </div>
                    ) : null}

                    {!isLoadingSellers &&
                    hasLoadedSellers &&
                    availableSellers.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted-foreground">
                        No eligible sellers found for this search/filter.
                      </p>
                    ) : null}

                    {!isLoadingSellers &&
                    hasLoadedSellers &&
                    !hasMoreSellers &&
                    availableSellers.length > 0 ? (
                      <p className="py-2 text-center text-xs text-muted-foreground">
                        All matching sellers loaded.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t px-6 py-4 flex flex-row justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false)
                  setEditingInboundKey(null)
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={saveDraftRule}
                disabled={isPending}
              >
                {editingIndex === null ? "Add" : "Update"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
