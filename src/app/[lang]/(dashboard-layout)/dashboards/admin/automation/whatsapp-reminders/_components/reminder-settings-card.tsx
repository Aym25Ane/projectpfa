"use client"

import * as React from "react"

import type {
  WhatsappReminderDictionary,
  WhatsappReminderFormState,
} from "../types"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

interface TimezoneOption {
  value: string
  label: string
}

interface ReminderSettingsCardProps {
  dictionary: WhatsappReminderDictionary["form"]
  form: WhatsappReminderFormState
  timezoneOptions: TimezoneOption[]
  lastRunLabel: string
  nextRunLabel: string
  isSaving: boolean
  isSending: boolean
  canSendNow: boolean
  hasReminderId: boolean
  onFormChange: (updates: Partial<WhatsappReminderFormState>) => void
  onSave: () => void
  onSendNow: () => void
}

export const ReminderSettingsCard = React.memo(function ReminderSettingsCard({
  dictionary,
  form,
  timezoneOptions,
  lastRunLabel,
  nextRunLabel,
  isSaving,
  isSending,
  canSendNow,
  hasReminderId,
  onFormChange,
  onSave,
  onSendNow,
}: ReminderSettingsCardProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-md border px-4 py-3">
          <div>
            <p className="font-medium">{dictionary.statusLabel}</p>
            <p className="text-sm text-muted-foreground">
              {dictionary.statusHelp}
            </p>
          </div>
          <Switch
            checked={form.isEnabled}
            onCheckedChange={(checked) => onFormChange({ isEnabled: checked })}
            aria-label={dictionary.statusLabel}
          />
        </div>

        <div className="rounded-md border px-4 py-3">
          <p className="text-sm font-medium text-muted-foreground">
            {dictionary.lastRunLabel}
          </p>
          <p className="text-sm font-semibold">{lastRunLabel}</p>
          <p className="mt-2 text-sm font-medium text-muted-foreground">
            {dictionary.nextRunLabel}
          </p>
          <p className="text-sm font-semibold">{nextRunLabel}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="provider">{dictionary.providerLabel}</Label>
          <Select
            value={form.provider}
            onValueChange={(value) =>
              onFormChange({
                provider: value as WhatsappReminderFormState["provider"],
              })
            }
          >
            <SelectTrigger id="provider">
              <SelectValue placeholder={dictionary.providerLabel} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="META">
                {dictionary.providerOptions.META}
              </SelectItem>
              <SelectItem value="TWILIO">
                {dictionary.providerOptions.TWILIO}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {dictionary.providerDescription}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="senderPhoneNumberId">
            {dictionary.senderIdLabel}
          </Label>
          <Input
            id="senderPhoneNumberId"
            value={form.senderPhoneNumberId}
            onChange={(event) =>
              onFormChange({ senderPhoneNumberId: event.target.value })
            }
            placeholder={dictionary.senderIdPlaceholder}
          />
          <p className="text-xs text-muted-foreground">
            {dictionary.senderIdDescription}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="sendTime">{dictionary.sendTimeLabel}</Label>
          <Input
            id="sendTime"
            type="time"
            value={form.sendTimeUtc}
            onChange={(event) =>
              onFormChange({ sendTimeUtc: event.target.value })
            }
          />
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label>{dictionary.timezoneLabel}</Label>
          <Select
            value={form.timezone}
            onValueChange={(value) => onFormChange({ timezone: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder={dictionary.timezonePlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {timezoneOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-md border px-4 py-3">
        <div>
          <p className="font-medium">{dictionary.skipWeekendsLabel}</p>
          <p className="text-sm text-muted-foreground">
            {dictionary.skipWeekendsDescription}
          </p>
        </div>
        <Switch
          checked={form.skipWeekends}
          onCheckedChange={(checked) => onFormChange({ skipWeekends: checked })}
          aria-label={dictionary.skipWeekendsLabel}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="introText">{dictionary.introTextLabel}</Label>
        <Textarea
          id="introText"
          value={form.introText}
          onChange={(event) => onFormChange({ introText: event.target.value })}
          placeholder={dictionary.introTextPlaceholder}
          className="h-24"
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={onSave} disabled={isSaving}>
          {isSaving ? dictionary.actions.saving : dictionary.actions.save}
        </Button>
        <Button
          variant="secondary"
          onClick={onSendNow}
          disabled={isSending || !hasReminderId || !canSendNow}
        >
          {isSending ? dictionary.actions.sending : dictionary.actions.sendNow}
        </Button>
      </div>
    </div>
  )
})
