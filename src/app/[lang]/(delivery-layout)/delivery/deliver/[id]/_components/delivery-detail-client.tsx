"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle,
  ChevronsUpDown,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type { InternalDeliveryStatus } from "@prisma/client"

import {
  DELIVERY_STATUS_GROUPS,
  getTerminalStatuses,
} from "@/constants/delivery-status"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useDeliveryDictionary } from "../../../_components/delivery-i18n-provider"
import { DeliveryStatusBadge } from "../../../_components/delivery-status-badge"
import {
  formatDeliveryRelativeTime,
  getLocalizedDeliveryStatusLabel,
  translateDeliveryError,
} from "../../../_lib/delivery-i18n"
import {
  completeDelivery,
  reportDeliveryIssue,
  updateDeliveryStatus,
} from "../../../_lib/actions"

interface DeliveryDetailClientProps {
  locale: LocaleType
  deliveryId: string
}

const PICKUP_STATUSES: InternalDeliveryStatus[] = [
  "NEW_PARCEL",
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
]
const IN_TRANSIT_STATUSES: InternalDeliveryStatus[] = [
  "PICKED_UP",
  ...DELIVERY_STATUS_GROUPS.IN_TRANSIT,
]
const LAST_MILE_STATUSES: InternalDeliveryStatus[] = [
  ...DELIVERY_STATUS_GROUPS.ACTIVE_DELIVERY,
  "DISTRIBUTION",
]
const ISSUE_STATUS_OPTIONS = [
  "NO_ANSWER",
  "UNREACHABLE",
  "PHONE_NUMBER_ERROR",
  "NO_ADDRESS",
  "POSTPONED",
  "REFUSED",
] as const
type IssueStatus = (typeof ISSUE_STATUS_OPTIONS)[number]
const TERMINAL_STATUS_SET = new Set<InternalDeliveryStatus>(
  getTerminalStatuses()
)
const IN_TRANSIT_STATUS_SET = new Set<InternalDeliveryStatus>(
  IN_TRANSIT_STATUSES
)
const LAST_MILE_STATUS_SET = new Set<InternalDeliveryStatus>(LAST_MILE_STATUSES)
const COMPLETION_STATUS_SET = new Set<InternalDeliveryStatus>([
  ...Array.from(LAST_MILE_STATUS_SET),
  ...Array.from(IN_TRANSIT_STATUS_SET),
  ...ISSUE_STATUS_OPTIONS,
])
const MANUAL_STATUS_OPTIONS = Array.from(
  new Set<InternalDeliveryStatus>([
    ...PICKUP_STATUSES,
    ...IN_TRANSIT_STATUSES,
    ...DELIVERY_STATUS_GROUPS.ACTIVE_DELIVERY,
    ...DELIVERY_STATUS_GROUPS.COMMUNICATION_ISSUES,
    ...DELIVERY_STATUS_GROUPS.TEAM_FOLLOW_UP,
    ...DELIVERY_STATUS_GROUPS.DELIVERY_ATTEMPTS,
  ])
).filter((status) => !TERMINAL_STATUS_SET.has(status))

const BLOCKED_MANUAL_TARGET_STATUSES = new Set<InternalDeliveryStatus>([
  "NEW_PARCEL",
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
])

export function DeliveryDetailClient({
  locale,
  deliveryId,
}: DeliveryDetailClientProps) {
  const t = useDeliveryDictionary()
  const [delivery, setDelivery] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)
  const [updating, setUpdating] = React.useState(false)
  const [showCompleteDialog, setShowCompleteDialog] = React.useState(false)
  const [showIssueDialog, setShowIssueDialog] = React.useState(false)
  const [statusComboboxOpen, setStatusComboboxOpen] = React.useState(false)

  const [recipientName, setRecipientName] = React.useState("")
  const [codCollected, setCodCollected] = React.useState(false)
  const [completeNotes, setCompleteNotes] = React.useState("")

  const [issueStatus, setIssueStatus] = React.useState<IssueStatus | "">("")
  const [issueReason, setIssueReason] = React.useState("")
  const [issueNotes, setIssueNotes] = React.useState("")
  const [manualStatus, setManualStatus] = React.useState<
    InternalDeliveryStatus | ""
  >("")

  const loadDelivery = React.useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/delivery/${deliveryId}`)
      if (response.ok) {
        const data = await response.json()
        setDelivery(data)
      } else {
        toast.error(t.errors.loadDeliveryDetails)
      }
    } catch (_error) {
      // handled by UI state
    } finally {
      setLoading(false)
    }
  }, [deliveryId, t.errors.loadDeliveryDetails])

  React.useEffect(() => {
    loadDelivery()
  }, [loadDelivery])

  const handleStatusUpdate = async (newStatus: InternalDeliveryStatus) => {
    if (!delivery || delivery.status === newStatus) {
      toast.info(t.toasts.statusAlreadySet)
      return
    }

    setUpdating(true)
    try {
      const result = await updateDeliveryStatus(deliveryId, newStatus)
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        toast.success(t.toasts.statusUpdated)
        setDelivery((d: any) => (d ? { ...d, status: newStatus } : d))
        setManualStatus("")
      }
    } finally {
      setUpdating(false)
    }
  }

  const handleComplete = async () => {
    if (delivery?.codAmount && !codCollected) {
      toast.error(t.toasts.confirmCod)
      return
    }

    setUpdating(true)
    try {
      const result = await completeDelivery(deliveryId, {
        recipientName: recipientName || undefined,
        codCollected,
        notes: completeNotes || undefined,
      })
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        toast.success(t.toasts.completeDelivery)
        setShowCompleteDialog(false)
        setDelivery((d: any) =>
          d
            ? {
                ...d,
                status: "DELIVERED",
                codCollected,
                codCollectedAt: new Date().toISOString(),
              }
            : d
        )
      }
    } finally {
      setUpdating(false)
    }
  }

  const handleReportIssue = async () => {
    if (!issueStatus || !issueReason) {
      toast.error(t.toasts.selectStatusAndReason)
      return
    }

    setUpdating(true)
    try {
      const result = await reportDeliveryIssue(deliveryId, {
        status: issueStatus,
        failureReason: issueReason,
        notes: issueNotes || undefined,
      })
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        toast.success(t.toasts.issueReported)
        setShowIssueDialog(false)
        setDelivery((d: any) => ({ ...d, status: issueStatus }))
        setIssueReason("")
        setIssueNotes("")
      }
    } finally {
      setUpdating(false)
    }
  }

  const openGoogleMaps = () => {
    if (delivery?.recipientAddress) {
      const query = encodeURIComponent(
        `${delivery.recipientAddress}, ${delivery.recipientCity}`
      )
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${query}`,
        "_blank"
      )
    }
  }

  const callCustomer = () => {
    if (delivery?.recipientPhone) {
      window.open(`tel:${delivery.recipientPhone}`, "_self")
    }
  }

  const openWhatsApp = () => {
    if (!delivery?.recipientPhone) return
    const url = buildWhatsAppUrl(delivery.recipientPhone)
    if (url) {
      window.open(url, "_blank")
    }
  }

  const deliveryStatus = delivery?.status as InternalDeliveryStatus | undefined

  const manualStatusOptions = React.useMemo(
    () =>
      MANUAL_STATUS_OPTIONS.filter(
        (status) =>
          status !== deliveryStatus &&
          !BLOCKED_MANUAL_TARGET_STATUSES.has(status)
      ),
    [deliveryStatus]
  )

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!delivery) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <Button asChild variant="ghost" size="sm" className="w-fit">
          <Link href={`/${locale}/delivery/assigned`}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            {t.common.back}
          </Link>
        </Button>
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">{t.detail.notFoundTitle}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.detail.notFoundDescription}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const normalizedStatus = delivery.status as InternalDeliveryStatus
  const isTerminal = TERMINAL_STATUS_SET.has(normalizedStatus)
  const canComplete = COMPLETION_STATUS_SET.has(normalizedStatus) && !isTerminal
  const canReportIssue = !isTerminal
  const lastUpdate = formatRelativeTimestamp(
    delivery.updatedAt || delivery.assignedAt,
    locale,
    t
  )
  const selectedManualStatus = manualStatus || manualStatusOptions[0] || null
  const selectedManualStatusLabel = selectedManualStatus
    ? getLocalizedDeliveryStatusLabel(selectedManualStatus, locale, t)
    : null

  const handleManualStatusSubmit = () => {
    if (!selectedManualStatus) {
      toast.error(t.toasts.selectStatus)
      return
    }
    handleStatusUpdate(selectedManualStatus)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-36 sm:gap-5 sm:pb-40">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="h-8 w-8">
          <Link href={`/${locale}/delivery/assigned`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            #{delivery.deliveryNumber}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold">
              {delivery.order?.orderNumber ?? t.navigation.home}
            </h1>
            <DeliveryStatusBadge status={normalizedStatus} locale={locale} />
          </div>
          <p className="text-sm text-muted-foreground">
            {delivery.recipientCity} • {lastUpdate ?? t.common.justUpdated}
          </p>
        </div>
      </div>

      {manualStatusOptions.length > 0 && (
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              {t.detail.manualStatusControl}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Popover
                open={statusComboboxOpen}
                onOpenChange={setStatusComboboxOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={statusComboboxOpen}
                    disabled={updating}
                    className="flex-1 justify-between"
                  >
                    <span className="truncate">
                      {selectedManualStatusLabel ?? t.detail.selectStatus}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[min(100vw-2rem,28rem)] p-0" align="start">
                  <Command>
                    <CommandInput placeholder={t.detail.searchStatuses} />
                    <CommandList>
                      <CommandEmpty>{t.detail.noStatusFound}</CommandEmpty>
                      <CommandGroup>
                        {manualStatusOptions.map((status) => (
                          <CommandItem
                            key={status}
                            value={`${status} ${getLocalizedDeliveryStatusLabel(status, locale, t)}`}
                            onSelect={() => {
                              setManualStatus(status)
                              setStatusComboboxOpen(false)
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                selectedManualStatus === status
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {getLocalizedDeliveryStatusLabel(status, locale, t)}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <Button
                className="whitespace-nowrap"
                onClick={handleManualStatusSubmit}
                disabled={updating}
              >
                {t.detail.applyUpdate}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t.detail.manualStatusHelp}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide">
            {t.detail.customerAccess}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0">
          <div className="space-y-2 text-sm">
            <p className="font-semibold">
              {delivery.order?.customer?.name ??
                delivery.recipientName ??
                t.common.recipient}
            </p>
            <div className="flex items-start gap-2 text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4" />
              <span>
                {delivery.recipientAddress}, {delivery.recipientCity}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="h-4 w-4" />
              <span>{delivery.recipientPhone}</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Button variant="outline" onClick={callCustomer} className="w-full">
              <Phone className="mr-2 h-4 w-4" /> {t.detail.call}
            </Button>
            <Button
              variant="outline"
              onClick={openWhatsApp}
              disabled={!delivery.recipientPhone}
              className="w-full"
            >
              <MessageCircle className="mr-2 h-4 w-4" /> {t.detail.whatsApp}
            </Button>
            <Button
              variant="secondary"
              onClick={openGoogleMaps}
              className="w-full"
            >
              <Navigation className="mr-2 h-4 w-4" /> {t.detail.navigate}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide">
            {t.detail.parcelOverview}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric
              label={t.common.cod}
              value={
                delivery.codAmount
                  ? `${delivery.codAmount.toFixed(2)} ${t.common.mad}`
                  : "—"
              }
              highlight={Boolean(delivery.codAmount && !delivery.codCollected)}
              badge={
                delivery.codCollected
                  ? t.detail.collected
                  : delivery.codAmount
                    ? t.detail.toCollect
                    : undefined
              }
            />
            <Metric
              label={t.detail.attempts}
              value={`${delivery.attemptCount ?? 0}/${delivery.maxAttempts ?? 3}`}
            />
            <Metric
              label={t.detail.warehouse}
              value={
                delivery.warehouse?.name ??
                delivery.order?.warehouse?.name ??
                "—"
              }
            />
          </div>
          {delivery.personnelNotes && (
            <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground">
                {t.detail.notes}
              </p>
              {delivery.personnelNotes}
            </div>
          )}
        </CardContent>
      </Card>

      {delivery.order?.orderItems && (
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              {t.detail.items.replace(
                "{count}",
                String(delivery.order.orderItems.length)
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 p-4 pt-0">
            {delivery.order.orderItems.map((item: any) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl border bg-muted/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.productVariantAssignment?.product?.name ?? t.common.product}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.productVariantAssignment?.productVariant?.name ??
                      t.common.variant}
                  </p>
                </div>
                <Badge variant="outline">x{item.quantity}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {delivery.failureReason && (
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              {t.detail.failureReason}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 text-sm text-muted-foreground">
            {delivery.failureReason}
          </CardContent>
        </Card>
      )}

      {!isTerminal && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 p-3 shadow-xl">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row">
            {canComplete && (
              <Button
                className="flex-1"
                size="lg"
                onClick={() => setShowCompleteDialog(true)}
                disabled={updating}
              >
                <CheckCircle className="mr-2 h-4 w-4" />
                {t.detail.markDelivered}
              </Button>
            )}

            {canReportIssue && (
              <Button
                variant="outline"
                className="flex-1"
                size="lg"
                onClick={() => setShowIssueDialog(true)}
                disabled={updating}
              >
                <AlertCircle className="mr-2 h-4 w-4" />
                {t.detail.reportIssue}
              </Button>
            )}
          </div>
        </div>
      )}

      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.detail.completeDelivery}</DialogTitle>
            <DialogDescription>{t.detail.confirmDropoff}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t.detail.recipientNameOptional}</Label>
              <Input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t.detail.recipientPlaceholder}
              />
            </div>
            {delivery?.codAmount && (
              <div className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">
                    {t.detail.codAmount}
                  </p>
                  <p className="text-2xl font-semibold">
                    {delivery.codAmount.toFixed(2)} {t.common.mad}
                  </p>
                </div>
                <Button
                  variant={codCollected ? "default" : "outline"}
                  onClick={() => setCodCollected((prev) => !prev)}
                >
                  {codCollected ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" /> {t.detail.collected}
                    </>
                  ) : (
                    t.detail.markAsCollected
                  )}
                </Button>
              </div>
            )}
            <div>
              <Label>{t.detail.notesOptional}</Label>
              <Textarea
                value={completeNotes}
                onChange={(e) => setCompleteNotes(e.target.value)}
                placeholder={t.detail.notesPlaceholder}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCompleteDialog(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleComplete}
              disabled={updating || (delivery?.codAmount && !codCollected)}
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="mr-2 h-4 w-4" />
              )}
              {t.detail.completeDeliveryAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showIssueDialog} onOpenChange={setShowIssueDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.detail.reportIssueTitle}</DialogTitle>
            <DialogDescription>{t.detail.reportIssueDescription}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t.detail.issueType}</Label>
              <Select
                value={issueStatus}
                onValueChange={(value) => setIssueStatus(value as IssueStatus)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t.detail.selectIssue} />
                </SelectTrigger>
                <SelectContent>
                  {ISSUE_STATUS_OPTIONS.map((status) => {
                    return (
                      <SelectItem key={status} value={status}>
                        {getLocalizedDeliveryStatusLabel(status, locale, t)}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t.detail.reason}</Label>
              <Input
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                placeholder={t.detail.reasonPlaceholder}
              />
            </div>
            <div>
              <Label>{t.detail.additionalNotesOptional}</Label>
              <Textarea
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder={t.detail.additionalNotesPlaceholder}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowIssueDialog(false)}>
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleReportIssue}
              disabled={updating || !issueStatus || !issueReason}
              variant="destructive"
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="mr-2 h-4 w-4" />
              )}
              {t.detail.submitIssue}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Metric({
  label,
  value,
  highlight,
  badge,
}: {
  label: string
  value: string
  highlight?: boolean | null
  badge?: string
}) {
  return (
    <div className="rounded-2xl border bg-muted/30 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <p className={cn("text-lg font-semibold", highlight && "text-primary")}>
        {value}
      </p>
      {badge && (
        <Badge variant="outline" className="mt-1 text-[10px]">
          {badge}
        </Badge>
      )}
    </div>
  )
}

function formatRelativeTimestamp(
  value: string | null | undefined,
  locale: LocaleType,
  dictionary: ReturnType<typeof useDeliveryDictionary>
) {
  return formatDeliveryRelativeTime(value, locale, dictionary)
}

function buildWhatsAppUrl(phone: string) {
  const digits = phone.replace(/[^0-9]/g, "")
  if (!digits) return null
  const normalized = digits.startsWith("212")
    ? digits
    : digits.startsWith("0")
      ? `212${digits.slice(1)}`
      : digits
  return `https://wa.me/${normalized}`
}
