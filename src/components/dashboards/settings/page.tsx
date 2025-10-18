"use client"

import * as React from "react"
import { useState } from "react"
import { Bell, CreditCard, Settings, Shield } from "lucide-react"

import type { LocaleType } from "@/types"
import type { SettingsSection } from "./types"

import { cn } from "@/lib/utils"

import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { BankingSettings } from "./_components/banking-settings"
import { GeneralSettings } from "./_components/general-settings"
import { NotificationSettings } from "./_components/notification-settings"
import { SecuritySettings } from "./_components/security-settings"

interface SettingsPageProps {
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
    phone: string
    image?: string | null
    address?: string | null
    city?: string | null
    postalCode?: string | null
    country?: string | null
    language: string
    timezone?: string | null
    bankName?: string | null
    bankAccountNumber?: string | null
    bankAccountHolderName?: string | null
    iban?: string | null
    notifications?: any
    // Security fields
    isTwoFactorEnable?: boolean
    emailVerified?: Date | null
    // Personal fields for comprehensive settings
    secondaryPhone?: string | null
    whatsappNumber?: string | null
    dateOfBirth?: Date | null
    gender?: "MALE" | "FEMALE" | null
  }
  dictionary: {
    pageTitle: string
    sections: {
      general: { title: string; description: string }
      security: { title: string; description: string }
      banking: { title: string; description: string }
      notifications: { title: string; description: string }
    }
    general: any
    security: any
    banking: any
    notifications: any
  }
  locale: LocaleType
}

export default function SettingsPage({
  user,
  dictionary,
  locale,
}: SettingsPageProps) {
  const [activeSection, setActiveSection] = useState("general")

  const settingsSections: SettingsSection[] = [
    {
      id: "general",
      title: dictionary.sections.general.title,
      description: dictionary.sections.general.description,
      icon: Settings,
    },
    {
      id: "security",
      title: dictionary.sections.security.title,
      description: dictionary.sections.security.description,
      icon: Shield,
    },
    {
      id: "banking",
      title: dictionary.sections.banking.title,
      description: dictionary.sections.banking.description,
      icon: CreditCard,
    },
    {
      id: "notifications",
      title: dictionary.sections.notifications.title,
      description: dictionary.sections.notifications.description,
      icon: Bell,
    },
  ]

  const activeSectionMeta = settingsSections.find(
    (section) => section.id === activeSection
  )

  const renderSection = () => {
    switch (activeSection) {
      case "general":
        return (
          <GeneralSettings
            user={user}
            dictionary={dictionary.general}
            locale={locale}
          />
        )
      case "security":
        return (
          <SecuritySettings
            user={user}
            dictionary={dictionary.security}
            locale={locale}
          />
        )
      case "banking":
        return (
          <BankingSettings
            user={user}
            dictionary={dictionary.banking}
            locale={locale}
          />
        )
      case "notifications":
        return (
          <NotificationSettings
            dictionary={dictionary.notifications}
            locale={locale}
          />
        )
      default:
        return (
          <GeneralSettings
            user={user}
            dictionary={dictionary.general}
            locale={locale}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-background mobile-safe">
      <div className="w-full px-3 sm:px-4 lg:px-8 py-4 sm:py-6 max-w-none mobile-padding">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {dictionary.pageTitle}
          </h1>
        </div>

        {/* Mobile Navigation */}
        <div className="lg:hidden mb-4 sm:mb-6">
          <div className="space-y-2">
            <Select
              value={activeSection}
              onValueChange={(value) => setActiveSection(value)}
            >
              <SelectTrigger className="w-full justify-start gap-2">
                {activeSectionMeta ? (
                  <>
                    {(() => {
                      const IconComponent = activeSectionMeta.icon
                      return (
                        <IconComponent className="h-4 w-4 text-muted-foreground" />
                      )
                    })()}
                    <span className="flex flex-col text-left">
                      <span className="text-sm font-medium leading-tight">
                        {activeSectionMeta.title}
                      </span>
                      <span className="text-xs text-muted-foreground leading-tight truncate">
                        {activeSectionMeta.description}
                      </span>
                    </span>
                  </>
                ) : (
                  <SelectValue
                    placeholder={dictionary.sections.general.title}
                  />
                )}
              </SelectTrigger>
              <SelectContent
                align="start"
                sideOffset={8}
                className="w-[--radix-select-trigger-width]"
              >
                {settingsSections.map((section) => {
                  const IconComponent = section.icon
                  return (
                    <SelectItem
                      key={section.id}
                      value={section.id}
                      className="flex items-center gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <IconComponent className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {section.title}
                        </span>
                      </div>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>

            {activeSectionMeta ? (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {activeSectionMeta.description}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 lg:gap-8 w-full max-w-7xl mx-auto">
          {/* Desktop Sidebar Navigation */}
          <div className="hidden lg:block w-64 flex-shrink-0">
            <div className="sticky top-16">
              <nav className="space-y-2">
                {settingsSections.map((section) => {
                  const IconComponent = section.icon
                  const isActive = activeSection === section.id

                  return (
                    <button
                      key={section.id}
                      onClick={() => setActiveSection(section.id)}
                      className={cn(
                        "w-full flex items-center px-4 py-3 text-left rounded-lg transition-all duration-200",
                        "hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                        isActive
                          ? "bg-primary text-primary-foreground font-medium shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <IconComponent className="h-5 w-5 mr-3 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">
                          {section.title}
                        </div>
                        <div className="text-xs opacity-80 truncate">
                          {section.description}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0 w-full overflow-hidden">
            <Card className="border-0 shadow-sm mobile-safe">
              <CardContent className="p-0">{renderSection()}</CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
