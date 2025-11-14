"use client"

import * as React from "react"
import { toast } from "sonner"

import type { LocaleType } from "@/types"
import type {
  PreviewMessage,
  ProductInventorySnapshot,
  ReminderProductOption,
  ReminderProductSelection,
  ReminderRunEntry,
  WhatsappReminderDictionary,
  WhatsappReminderFormState,
  WhatsappReminderPageData,
} from "../types"
import type { PreviewBlock } from "./preview-types"
import type { SelectedProductDetail } from "./product-selection-card"

import { formatDate } from "@/lib/format"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  fetchInventoryForProducts,
  saveWhatsappReminder,
  triggerManualReminderSend,
} from "../_lib/actions"
import { MessagePreviewCard } from "./message-preview-card"
import { ProductSelectionCard } from "./product-selection-card"
import { RecipientsCard } from "./recipients-card"
import { ReminderSettingsCard } from "./reminder-settings-card"
import { RunHistoryCard } from "./run-history-card"
import {
  buildInventoryMessageSegments,
  normaliseMessageSpacing,
} from "./stock-message-utils"

interface WhatsappReminderPageProps {
  dictionary: WhatsappReminderDictionary
  data: WhatsappReminderPageData
  locale: LocaleType
}

const TIMEZONE_OPTIONS = [
  { value: "Africa/Casablanca", label: "Africa/Casablanca (UTC+01:00)" },
  { value: "Africa/Tunis", label: "Africa/Tunis (UTC+01:00)" },
  { value: "UTC", label: "UTC" },
  { value: "Europe/Madrid", label: "Europe/Madrid (UTC+01:00)" },
]

type FormState = WhatsappReminderFormState

export function WhatsappReminderPage({
  dictionary,
  data,
  locale,
}: WhatsappReminderPageProps) {
  const initialForm: FormState = React.useMemo(
    () => ({
      reminderId: data.reminder?.id ?? null,
      isEnabled: data.reminder?.isEnabled ?? true,
      provider: (data.reminder?.provider as FormState["provider"]) ?? "META",
      senderPhoneNumberId: data.reminder?.senderPhoneNumberId ?? "",
      sendTimeUtc: data.reminder?.sendTimeUtc ?? "09:00",
      timezone: data.reminder?.timezone ?? "Africa/Casablanca",
      skipWeekends: data.reminder?.skipWeekends ?? false,
      introText: data.reminder?.introText ?? "",
    }),
    [data.reminder]
  )

  const [form, setForm] = React.useState<FormState>(initialForm)

  const [selectedProducts, setSelectedProducts] = React.useState<
    ReminderProductSelection[]
  >(() =>
    (data.reminder?.products ?? [])
      .slice()
      .sort((a, b) => a.priority - b.priority)
  )

  const [inventorySnapshots, setInventorySnapshots] = React.useState<
    ProductInventorySnapshot[]
  >(data.selectedInventory)
  const [runHistory, setRunHistory] = React.useState<ReminderRunEntry[]>(
    data.runs
  )
  const [sellerRecipients, setSellerRecipients] = React.useState(
    data.sellerRecipients
  )

  const [isSaving, startSaving] = React.useTransition()
  const [isSending, startSending] = React.useTransition()
  const [isFetchingInventory, startFetchingInventory] = React.useTransition()

  const historyStatusMap = React.useMemo(
    () => dictionary.history.status as Record<string, string>,
    [dictionary.history.status]
  )

  const productOptions = React.useMemo(() => data.productOptions, [data])
  const productOptionMap = React.useMemo(() => {
    return new Map<number, ReminderProductOption>(
      productOptions.map((option) => [option.id, option])
    )
  }, [productOptions])

  const inventoryMap = React.useMemo(() => {
    return new Map<number, ProductInventorySnapshot>(
      inventorySnapshots.map((snapshot) => [snapshot.productId, snapshot])
    )
  }, [inventorySnapshots])

  const selectedProductIds = React.useMemo(
    () => selectedProducts.map((product) => product.productId),
    [selectedProducts]
  )

  const sortedSelectionKey = React.useMemo(() => {
    if (selectedProductIds.length === 0) return ""
    return [...selectedProductIds].sort((a, b) => a - b).join("-")
  }, [selectedProductIds])

  const selectionKeyRef = React.useRef<string>(sortedSelectionKey)

  React.useEffect(() => {
    if (sortedSelectionKey === selectionKeyRef.current) {
      return
    }

    selectionKeyRef.current = sortedSelectionKey

    if (selectedProductIds.length === 0) {
      setInventorySnapshots([])
      return
    }

    startFetchingInventory(async () => {
      const response = await fetchInventoryForProducts({
        productIds: selectedProductIds,
      })

      if (response.error) {
        toast.error(response.error)
        return
      }

      setInventorySnapshots(response.data)
    })
  }, [selectedProductIds, sortedSelectionKey, startFetchingInventory])

  const syncFromServer = React.useCallback(
    (payload: WhatsappReminderPageData) => {
      const reminder = payload.reminder

      setForm({
        reminderId: reminder?.id ?? null,
        isEnabled: reminder?.isEnabled ?? true,
        provider: (reminder?.provider as FormState["provider"]) ?? "META",
        senderPhoneNumberId: reminder?.senderPhoneNumberId ?? "",
        sendTimeUtc: reminder?.sendTimeUtc ?? "09:00",
        timezone: reminder?.timezone ?? "Africa/Casablanca",
        skipWeekends: reminder?.skipWeekends ?? false,
        introText: reminder?.introText ?? "",
      })

      setSelectedProducts(
        (reminder?.products ?? [])
          .slice()
          .sort((a, b) => a.priority - b.priority)
      )
      setInventorySnapshots(payload.selectedInventory)
      setRunHistory(payload.runs)
      setSellerRecipients(payload.sellerRecipients)

      const nextKey = reminder?.products?.length
        ? reminder.products
            .map((product) => product.productId)
            .sort((a, b) => a - b)
            .join("-")
        : ""
      selectionKeyRef.current = nextKey
    },
    []
  )

  const productSelectOptions = React.useMemo(
    () =>
      productOptions.map((option) => ({
        label: option.name,
        value: option.id.toString(),
        description: option.code,
      })),
    [productOptions]
  )

  const selectedProductIdStrings = React.useMemo(
    () => selectedProductIds.map((id) => id.toString()),
    [selectedProductIds]
  )

  const productSelectionDetails = React.useMemo<SelectedProductDetail[]>(
    () =>
      selectedProducts.map((selection) => {
        const product = productOptionMap.get(selection.productId)
        const inventory = inventoryMap.get(selection.productId)

        return {
          selection,
          product,
          inventory,
          totalAvailable: inventory?.totalAvailable ?? 0,
        }
      }),
    [inventoryMap, productOptionMap, selectedProducts]
  )

  const handleFormChange = React.useCallback((updates: Partial<FormState>) => {
    setForm((previous) => ({ ...previous, ...updates }))
  }, [])

  const handleProductSelectionChange = React.useCallback((values: string[]) => {
    setSelectedProducts((previous) => {
      const selectionMap = new Map<number, ReminderProductSelection>(
        previous.map((product) => [product.productId, product])
      )

      return values.map((value, index) => {
        const productId = Number(value)
        const existing = selectionMap.get(productId)

        return {
          productId,
          priority: index,
          customNote: existing?.customNote ?? null,
        }
      })
    })
  }, [])

  const handleRemoveProduct = React.useCallback((productId: number) => {
    setSelectedProducts((previous) =>
      previous
        .filter((product) => product.productId !== productId)
        .map((product, index) => ({
          ...product,
          priority: index,
        }))
    )
  }, [])

  const handleMoveProduct = React.useCallback(
    (productId: number, direction: "up" | "down") => {
      setSelectedProducts((previous) => {
        const index = previous.findIndex(
          (product) => product.productId === productId
        )

        if (index === -1) return previous

        const nextIndex = direction === "up" ? index - 1 : index + 1

        if (nextIndex < 0 || nextIndex >= previous.length) {
          return previous
        }

        const reordered = [...previous]
        const [moved] = reordered.splice(index, 1)
        reordered.splice(nextIndex, 0, moved)

        return reordered.map((product, idx) => ({
          ...product,
          priority: idx,
        }))
      })
    },
    []
  )

  const trimmedIntro = React.useMemo(
    () => form.introText.trim(),
    [form.introText]
  )

  const productPreviewMessages = React.useMemo<PreviewMessage[]>(() => {
    const messages: PreviewMessage[] = []

    selectedProducts.forEach((selection) => {
      const productOption = productOptionMap.get(selection.productId)
      const inventory = inventoryMap.get(selection.productId)

      if (!productOption) {
        return
      }

      const total = inventory?.totalAvailable ?? 0
      const messageLines: string[] = [`${productOption.name} (${total})`]
      const customNote = selection.customNote?.trim()

      if (customNote) {
        messageLines.push(customNote)
      }

      if (!inventory || inventory.variants.length === 0) {
        messageLines.push("No detailed stock available")
      } else {
        const { matrixLines, simpleLines } = buildInventoryMessageSegments(
          inventory.variants
        )

        if (matrixLines) {
          messageLines.push("```")
          messageLines.push(...matrixLines)
          messageLines.push("```")
        }

        if (simpleLines.length > 0) {
          if (matrixLines) {
            messageLines.push("")
          }

          simpleLines.forEach((line) => {
            messageLines.push(line)
          })
        }

        if (!matrixLines && simpleLines.length === 0) {
          messageLines.push("No detailed stock available")
        }
      }

      messages.push({
        id: `product-${selection.productId}`,
        label: productOption.name,
        content: normaliseMessageSpacing(messageLines),
        imageUrl:
          inventory?.primaryImageUrl ?? productOption.images?.[0] ?? null,
      })
    })

    return messages
  }, [inventoryMap, productOptionMap, selectedProducts])

  const previewPayload = React.useMemo(() => {
    if (!trimmedIntro && productPreviewMessages.length === 0) {
      return null
    }

    return {
      intro: trimmedIntro || undefined,
      products: productPreviewMessages.map((message) => ({
        content: message.content,
        imageUrl: message.imageUrl,
      })),
      productCount: selectedProducts.length,
    }
  }, [productPreviewMessages, selectedProducts.length, trimmedIntro])

  const canSendNow = React.useMemo(
    () => Boolean(previewPayload),
    [previewPayload]
  )

  const previewBlocks = React.useMemo<PreviewBlock[]>(() => {
    const blocks: PreviewBlock[] = []

    if (trimmedIntro) {
      blocks.push({
        id: "intro",
        label: dictionary.form.introTextLabel,
        content: trimmedIntro,
        isIntro: true,
      })
    }

    productPreviewMessages.forEach((message) => {
      blocks.push({
        id: message.id,
        label: message.label,
        content: message.content,
      })
    })

    return blocks
  }, [dictionary.form.introTextLabel, productPreviewMessages, trimmedIntro])

  const reachableRecipientCount = React.useMemo(
    () =>
      sellerRecipients.filter((recipient) =>
        Boolean(
          recipient.whatsappNumber ||
            recipient.phone ||
            recipient.secondaryPhone
        )
      ).length,
    [sellerRecipients]
  )

  const recipientSummary = React.useMemo(() => {
    return dictionary.recipients.summary
      .replace("{reachable}", reachableRecipientCount.toString())
      .replace("{total}", sellerRecipients.length.toString())
  }, [
    dictionary.recipients.summary,
    reachableRecipientCount,
    sellerRecipients.length,
  ])

  const lastRun = React.useMemo(() => {
    if (!data.reminder?.lastRunAt) {
      return dictionary.form.never
    }

    return (
      formatDate(data.reminder.lastRunAt, undefined, locale) ||
      dictionary.form.never
    )
  }, [data.reminder?.lastRunAt, dictionary.form.never, locale])

  const nextRun = React.useMemo(() => {
    if (!data.reminder?.nextRunAt) {
      return dictionary.form.never
    }

    return (
      formatDate(data.reminder.nextRunAt, undefined, locale) ||
      dictionary.form.never
    )
  }, [data.reminder?.nextRunAt, dictionary.form.never, locale])

  const handleSave = React.useCallback(() => {
    startSaving(async () => {
      const response = await saveWhatsappReminder({
        reminderId: form.reminderId,
        isEnabled: form.isEnabled,
        provider: form.provider,
        senderPhoneNumberId: form.senderPhoneNumberId,
        sendTimeUtc: form.sendTimeUtc,
        timezone: form.timezone,
        skipWeekends: form.skipWeekends,
        introText: form.introText,
        products: selectedProducts.map((product, index) => ({
          productId: product.productId,
          priority: index,
          customNote: product.customNote ?? null,
        })),
      })

      if (response.error || !response.data) {
        toast.error(response.error ?? dictionary.form.toast.saveError)
        return
      }

      toast.success(dictionary.form.toast.saveSuccess)
      syncFromServer(response.data)
    })
  }, [
    dictionary.form.toast.saveError,
    dictionary.form.toast.saveSuccess,
    form,
    selectedProducts,
    startSaving,
    syncFromServer,
  ])

  const handleSendNow = React.useCallback(() => {
    if (!form.reminderId) {
      toast.error(dictionary.form.toast.sendError)
      return
    }

    if (!previewPayload) {
      toast.error(dictionary.form.toast.previewMissing)
      return
    }

    if (!window.confirm(dictionary.form.confirmSendNow)) {
      return
    }

    startSending(async () => {
      const response = await triggerManualReminderSend({
        reminderId: form.reminderId!,
        preview: previewPayload,
      })

      if (response.error || !response.data) {
        toast.error(response.error ?? dictionary.form.toast.sendError)
        return
      }

      toast.success(dictionary.form.toast.sendSuccess)
      syncFromServer(response.data)
    })
  }, [
    dictionary.form.confirmSendNow,
    dictionary.form.toast.sendError,
    dictionary.form.toast.sendSuccess,
    dictionary.form.toast.previewMissing,
    form.reminderId,
    previewPayload,
    startSending,
    syncFromServer,
  ])

  const handleCopyMessage = React.useCallback(
    (content: string) => {
      const trimmed = content.trim()

      if (!trimmed) {
        return
      }

      navigator.clipboard
        .writeText(trimmed)
        .then(() => {
          toast.success(dictionary.preview.copied)
        })
        .catch(() => {
          toast.error(dictionary.form.toast.sendError)
        })
    },
    [dictionary.form.toast.sendError, dictionary.preview.copied]
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {dictionary.pageTitle}
        </h1>
        <p className="text-muted-foreground">{dictionary.pageDescription}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.form.title}</CardTitle>
              <CardDescription>{dictionary.form.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <ReminderSettingsCard
                dictionary={dictionary.form}
                form={form}
                timezoneOptions={TIMEZONE_OPTIONS}
                lastRunLabel={lastRun}
                nextRunLabel={nextRun}
                isSaving={isSaving}
                isSending={isSending}
                canSendNow={canSendNow}
                hasReminderId={Boolean(form.reminderId)}
                onFormChange={handleFormChange}
                onSave={handleSave}
                onSendNow={handleSendNow}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{dictionary.products.title}</CardTitle>
              <CardDescription>
                {dictionary.products.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ProductSelectionCard
                dictionary={dictionary.products}
                options={productSelectOptions}
                selectedIds={selectedProductIdStrings}
                selectedProducts={productSelectionDetails}
                onSelectionChange={handleProductSelectionChange}
                onMoveProduct={handleMoveProduct}
                onRemoveProduct={handleRemoveProduct}
                isFetchingInventory={isFetchingInventory}
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.preview.title}</CardTitle>
              <CardDescription>
                {dictionary.preview.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <MessagePreviewCard
                dictionary={dictionary.preview}
                previewBlocks={previewBlocks}
                onCopyMessage={handleCopyMessage}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{dictionary.recipients.title}</CardTitle>
              <CardDescription>
                {dictionary.recipients.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <RecipientsCard
                dictionary={dictionary.recipients}
                recipients={sellerRecipients}
                summary={recipientSummary}
              />
            </CardContent>
          </Card>

          <Card className="h-full">
            <CardHeader>
              <CardTitle>{dictionary.history.title}</CardTitle>
              <CardDescription>
                {dictionary.history.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <RunHistoryCard
                dictionary={dictionary.history}
                historyStatusMap={historyStatusMap}
                runHistory={runHistory}
                locale={locale}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
