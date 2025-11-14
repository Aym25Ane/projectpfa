import { Suspense } from "react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"
import type { WhatsappReminderDictionary } from "./types"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { WhatsappReminderPage } from "./_components/whatsapp-reminder-page"
import { WhatsappReminderPageSkeleton } from "./_components/whatsapp-reminder-skeleton"
import { Shell } from "@/components/shell"
import { getWhatsappReminderPageData } from "./_lib/queries"

interface WhatsappRemindersPageProps {
  params: Promise<{ lang: string }>
}

const FALLBACK_DICTIONARY: WhatsappReminderDictionary = {
  pageTitle: "WhatsApp stock reminders",
  pageDescription:
    "Automate the daily post that keeps sellers aligned on focus inventory.",
  form: {
    title: "Automation settings",
    description:
      "Control who the reminder sends to, when it runs, and how the message starts.",
    statusLabel: "Automation status",
    statusHelp: "Toggle off to pause reminders without losing any selections.",
    providerLabel: "Provider",
    providerDescription: "Choose which WhatsApp integration executes the send.",
    providerOptions: {
      META: "Meta WhatsApp Business Cloud",
      TWILIO: "Twilio Conversations",
    },
    senderIdLabel: "Sender phone number ID",
    senderIdPlaceholder: "Defaults to WHATSAPP_PHONE_NUMBER_ID when left blank",
    senderIdDescription:
      "Optional override for the WhatsApp Business phone number ID used to deliver messages.",
    sendTimeLabel: "Send time (UTC)",
    timezoneLabel: "Admin timezone",
    timezonePlaceholder: "Select timezone",
    skipWeekendsLabel: "Skip weekends",
    skipWeekendsDescription:
      "Enable to avoid sending on Saturdays and Sundays.",
    introTextLabel: "Intro text",
    introTextPlaceholder: "Optional headline shown before the product list...",
    lastRunLabel: "Last sent",
    nextRunLabel: "Next scheduled",
    never: "Never",
    actions: {
      save: "Save changes",
      saving: "Saving...",
      sendNow: "Send now",
      sending: "Sending...",
    },
    confirmSendNow: "Send the reminder to all eligible sellers right now?",
    toast: {
      saveSuccess: "Reminder settings updated",
      saveError: "Unable to save reminder settings",
      sendSuccess: "Reminder sent",
      sendError: "Failed to send reminder",
      previewMissing: "Add an intro or at least one product before sending.",
    },
  },
  products: {
    title: "Featured products",
    description: "Pick the items that appear in the daily message.",
    placeholder: "Select products...",
    empty: "No products selected yet",
    reorderHint: "Use the controls to reorder priority.",
    moveUp: "Move up",
    moveDown: "Move down",
    remove: "Remove",
    stockLabel: "{count} variants",
  },
  preview: {
    title: "Message preview",
    description:
      "Live message based on your current settings and stock snapshot.",
    empty: "Select products to generate the WhatsApp message.",
    copy: "Copy message",
    copied: "Message copied",
  },
  recipients: {
    title: "Seller recipients",
    description:
      "Each eligible seller receives the reminder as an individual WhatsApp conversation.",
    summary: "{reachable} of {total} sellers have a WhatsApp-ready number.",
    empty: "No sellers with WhatsApp numbers are available yet.",
    columns: {
      name: "Seller",
      whatsapp: "WhatsApp",
      primaryPhone: "Primary phone",
      secondaryPhone: "Secondary phone",
    },
  },
  history: {
    title: "Run history",
    description:
      "Track recent sends to confirm delivery and diagnose failures.",
    empty: "No reminder runs yet.",
    columns: {
      scheduledFor: "Scheduled for",
      status: "Status",
      duration: "Duration",
      products: "Products",
      error: "Error",
    },
    status: {
      SUCCESS: "Success",
      FAILED: "Failed",
      SKIPPED: "Skipped",
    },
  },
}

export default async function WhatsappRemindersPage({
  params,
}: WhatsappRemindersPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  const adminDictionary =
    (dictionary.adminDashboard as AdminDashboardDictionary | undefined) ??
    ({} as AdminDashboardDictionary)

  const reminderDictionary =
    adminDictionary?.automation?.whatsappReminders ?? FALLBACK_DICTIONARY

  return (
    <Shell className="gap-6">
      <Suspense fallback={<WhatsappReminderPageSkeleton />}>
        <WhatsappReminderPageContent
          dictionary={reminderDictionary}
          locale={locale as LocaleType}
        />
      </Suspense>
    </Shell>
  )
}

async function WhatsappReminderPageContent({
  dictionary,
  locale,
}: {
  dictionary: WhatsappReminderDictionary
  locale: LocaleType
}) {
  const data = await getWhatsappReminderPageData()

  return (
    <WhatsappReminderPage dictionary={dictionary} data={data} locale={locale} />
  )
}
