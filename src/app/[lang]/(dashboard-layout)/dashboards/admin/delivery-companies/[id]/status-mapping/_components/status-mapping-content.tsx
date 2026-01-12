"use client"

import * as React from "react"
import { useTransition } from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  XCircle,
} from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"

import {
  DELIVERY_STATUS_CONFIG,
  DELIVERY_STATUS_GROUPS,
} from "@/constants/delivery-status"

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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  bulkUpdateStatusMappings,
  getCompanyStatusMappings,
} from "../../../_lib/delivery-actions"

interface StatusMappingContentProps {
  companyId: number
  companyName: string
}

type StatusWithMapping = {
  id: number
  code: string
  name: string
  description: string | null
  color: string | null
  isTerminal: boolean
  isSuccess: boolean
  isFailure: boolean
  sortOrder: number
  mapping: {
    id: number
    internalStatus: InternalDeliveryStatus
  } | null
}

export function StatusMappingContent({
  companyId,
  companyName,
}: StatusMappingContentProps) {
  const [statuses, setStatuses] = React.useState<StatusWithMapping[]>([])
  const [localMappings, setLocalMappings] = React.useState<
    Record<number, InternalDeliveryStatus>
  >({})
  const [originalMappings, setOriginalMappings] = React.useState<
    Record<number, InternalDeliveryStatus>
  >({})
  const [isLoading, setIsLoading] = React.useState(true)
  const [isPending, startTransition] = useTransition()

  // Load statuses on mount
  React.useEffect(() => {
    async function loadStatuses() {
      setIsLoading(true)
      const result = await getCompanyStatusMappings(companyId)
      if (result.success && result.data) {
        setStatuses(result.data.statuses)
        // Initialize local mappings from existing mappings
        const mappings: Record<number, InternalDeliveryStatus> = {}
        result.data.statuses.forEach((s) => {
          if (s.mapping) {
            mappings[s.id] = s.mapping.internalStatus
          }
        })
        setLocalMappings(mappings)
        setOriginalMappings(mappings)
      }
      setIsLoading(false)
    }
    loadStatuses()
  }, [companyId])

  // Check if there are unsaved changes
  const hasChanges = React.useMemo(() => {
    return Object.keys(localMappings).some(
      (key) => localMappings[Number(key)] !== originalMappings[Number(key)]
    )
  }, [localMappings, originalMappings])

  // Handle mapping change
  const handleMappingChange = (
    statusId: number,
    internalStatus: InternalDeliveryStatus
  ) => {
    setLocalMappings((prev) => ({
      ...prev,
      [statusId]: internalStatus,
    }))
  }

  // Save all mappings
  const handleSave = () => {
    startTransition(async () => {
      const mappingsToUpdate = Object.entries(localMappings).map(
        ([statusId, internalStatus]) => ({
          externalStatusId: Number(statusId),
          internalStatus,
        })
      )

      const result = await bulkUpdateStatusMappings({
        companyId,
        mappings: mappingsToUpdate,
      })

      if (result.success) {
        toast.success("Status mappings saved successfully")
        setOriginalMappings({ ...localMappings })
      } else {
        toast.error(result.error || "Failed to save mappings")
      }
    })
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex h-96 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (statuses.length === 0) {
    return (
      <Card>
        <CardContent className="flex h-96 flex-col items-center justify-center gap-4">
          <AlertCircle className="h-12 w-12 text-muted-foreground" />
          <div className="text-center">
            <h3 className="font-semibold">No Statuses Found</h3>
            <p className="text-sm text-muted-foreground">
              This delivery company has no statuses configured yet.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Get unique internal statuses used
  const mappedInternalStatuses = new Set(Object.values(localMappings))
  const unmappedCount = statuses.filter((s) => !localMappings[s.id]).length

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Mapping Summary</CardTitle>
          <CardDescription>
            Map {companyName}&apos;s delivery statuses to your internal statuses
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-sm">
                {statuses.length} External Statuses
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={unmappedCount > 0 ? "destructive" : "default"}
                className="text-sm"
              >
                {unmappedCount > 0 ? `${unmappedCount} Unmapped` : "All Mapped"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-sm">
                {mappedInternalStatuses.size} Internal Statuses Used
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Mapping Table */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="text-lg">Status Mappings</CardTitle>
            <CardDescription>
              Configure how each external status maps to your internal delivery
              statuses
            </CardDescription>
          </div>
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isPending}
            className="gap-2"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Changes
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">External Status</TableHead>
                  <TableHead className="w-[50px] text-center"></TableHead>
                  <TableHead className="w-[280px]">Internal Status</TableHead>
                  <TableHead className="w-[100px] text-center">Type</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((status) => {
                  const currentMapping = localMappings[status.id]
                  const config = currentMapping
                    ? DELIVERY_STATUS_CONFIG[currentMapping]
                    : null

                  return (
                    <TableRow key={status.id}>
                      {/* External Status */}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div
                            className="h-3 w-3 rounded-full flex-shrink-0"
                            style={{
                              backgroundColor: status.color || "#94a3b8",
                            }}
                          />
                          <div>
                            <div className="font-medium">{status.name}</div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {status.code}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      {/* Arrow */}
                      <TableCell className="text-center">
                        <ArrowRight className="h-4 w-4 text-muted-foreground mx-auto" />
                      </TableCell>

                      {/* Internal Status Select */}
                      <TableCell>
                        <Select
                          value={currentMapping || ""}
                          onValueChange={(value) =>
                            handleMappingChange(
                              status.id,
                              value as InternalDeliveryStatus
                            )
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select internal status">
                              {config && (
                                <div className="flex items-center gap-2">
                                  <div
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: config.color }}
                                  />
                                  <span>{config.name}</span>
                                </div>
                              )}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {/* Payment & Invoice */}
                            <SelectGroup>
                              <SelectLabel>Payment & Invoice</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.PAYMENT.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          DELIVERY_STATUS_CONFIG[s].color,
                                      }}
                                    />
                                    <span>
                                      {DELIVERY_STATUS_CONFIG[s].name}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Initial Stages */}
                            <SelectGroup>
                              <SelectLabel>Initial Stages</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.INITIAL.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          DELIVERY_STATUS_CONFIG[s].color,
                                      }}
                                    />
                                    <span>
                                      {DELIVERY_STATUS_CONFIG[s].name}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* In Transit */}
                            <SelectGroup>
                              <SelectLabel>In Transit</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.IN_TRANSIT.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          DELIVERY_STATUS_CONFIG[s].color,
                                      }}
                                    />
                                    <span>
                                      {DELIVERY_STATUS_CONFIG[s].name}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Active Delivery */}
                            <SelectGroup>
                              <SelectLabel>Active Delivery</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.ACTIVE_DELIVERY.map(
                                (s) => (
                                  <SelectItem key={s} value={s}>
                                    <div className="flex items-center gap-2">
                                      <div
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            DELIVERY_STATUS_CONFIG[s].color,
                                        }}
                                      />
                                      <span>
                                        {DELIVERY_STATUS_CONFIG[s].name}
                                      </span>
                                    </div>
                                  </SelectItem>
                                )
                              )}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Communication Issues */}
                            <SelectGroup>
                              <SelectLabel>Communication Issues</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.COMMUNICATION_ISSUES.map(
                                (s) => (
                                  <SelectItem key={s} value={s}>
                                    <div className="flex items-center gap-2">
                                      <div
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            DELIVERY_STATUS_CONFIG[s].color,
                                        }}
                                      />
                                      <span>
                                        {DELIVERY_STATUS_CONFIG[s].name}
                                      </span>
                                    </div>
                                  </SelectItem>
                                )
                              )}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Team Follow-up */}
                            <SelectGroup>
                              <SelectLabel>Team Follow-up</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.TEAM_FOLLOW_UP.map(
                                (s) => (
                                  <SelectItem key={s} value={s}>
                                    <div className="flex items-center gap-2">
                                      <div
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            DELIVERY_STATUS_CONFIG[s].color,
                                        }}
                                      />
                                      <span>
                                        {DELIVERY_STATUS_CONFIG[s].name}
                                      </span>
                                    </div>
                                  </SelectItem>
                                )
                              )}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Delivery Attempts */}
                            <SelectGroup>
                              <SelectLabel>Delivery Attempts</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.DELIVERY_ATTEMPTS.map(
                                (s) => (
                                  <SelectItem key={s} value={s}>
                                    <div className="flex items-center gap-2">
                                      <div
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor:
                                            DELIVERY_STATUS_CONFIG[s].color,
                                        }}
                                      />
                                      <span>
                                        {DELIVERY_STATUS_CONFIG[s].name}
                                      </span>
                                    </div>
                                  </SelectItem>
                                )
                              )}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Success */}
                            <SelectGroup>
                              <SelectLabel>Success</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.SUCCESS.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          DELIVERY_STATUS_CONFIG[s].color,
                                      }}
                                    />
                                    <span>
                                      {DELIVERY_STATUS_CONFIG[s].name}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                            <SelectSeparator />

                            {/* Failure */}
                            <SelectGroup>
                              <SelectLabel>Failure</SelectLabel>
                              {DELIVERY_STATUS_GROUPS.FAILURE.map((s) => (
                                <SelectItem key={s} value={s}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          DELIVERY_STATUS_CONFIG[s].color,
                                      }}
                                    />
                                    <span>
                                      {DELIVERY_STATUS_CONFIG[s].name}
                                    </span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Type Badges */}
                      <TableCell className="text-center">
                        <TooltipProvider>
                          <div className="flex justify-center gap-1">
                            {status.isTerminal && (
                              <Tooltip>
                                <TooltipTrigger>
                                  {status.isSuccess ? (
                                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                                  ) : status.isFailure ? (
                                    <XCircle className="h-4 w-4 text-red-600" />
                                  ) : (
                                    <Check className="h-4 w-4 text-gray-600" />
                                  )}
                                </TooltipTrigger>
                                <TooltipContent>
                                  {status.isSuccess
                                    ? "Terminal (Success)"
                                    : status.isFailure
                                      ? "Terminal (Failure)"
                                      : "Terminal"}
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TooltipProvider>
                      </TableCell>

                      {/* Description */}
                      <TableCell className="text-sm text-muted-foreground">
                        {status.description || "-"}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Floating Save Bar */}
      {hasChanges && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <Card className="shadow-lg border-primary/20">
            <CardContent className="flex items-center gap-4 p-4">
              <span className="text-sm font-medium">
                You have unsaved changes
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocalMappings({ ...originalMappings })}
              >
                Discard
              </Button>
              <Button size="sm" onClick={handleSave} disabled={isPending}>
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
