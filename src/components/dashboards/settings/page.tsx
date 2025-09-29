"use client"

import * as React from "react"
import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Settings, Shield, CreditCard, Bell } from "lucide-react"
import type { SettingsSection } from "./types"
import { GeneralSettings } from "./_components/general-settings"
import { BankingSettings } from "./_components/banking-settings"
import { NotificationSettings } from "./_components/notification-settings"
import { SecuritySettings } from "./_components/security-settings"

const settingsSections: SettingsSection[] = [
  {
    id: "general",
    title: "General", 
    description: "Basic account information",
    icon: Settings,
  },
  {
    id: "security",
    title: "Security",
    description: "Password and authentication",
    icon: Shield,
  },
  {
    id: "banking",
    title: "Banking Information",
    description: "Payment details",
    icon: CreditCard,
  },
  {
    id: "notifications",
    title: "Notifications",
    description: "Email and SMS preferences",
    icon: Bell,
  },
]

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
}

export default function SettingsPage({ user }: SettingsPageProps) {
  const [activeSection, setActiveSection] = useState("general")

  const renderSection = () => {
    switch (activeSection) {
      case "general":
        return <GeneralSettings user={user} />
      case "security":
        return <SecuritySettings user={user} />
      case "banking":
        return <BankingSettings user={user} />
      case "notifications":
        return <NotificationSettings  />
      default:
        return <GeneralSettings user={user} />
    }
  }

  return (
    <div className="min-h-screen bg-background mobile-safe">
      <div className="w-full px-3 sm:px-4 lg:px-8 py-4 sm:py-6 max-w-none mobile-padding">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        </div>

        {/* Mobile Navigation */}
        <div className="lg:hidden mb-4 sm:mb-6">
          <div className="flex gap-1 overflow-x-auto pb-2 -mx-3 sm:-mx-4 px-3 sm:px-4 scrollbar-none">
            {settingsSections.map((section) => {
              const IconComponent = section.icon
              return (
                <Button
                  key={section.id}
                  variant={activeSection === section.id ? "default" : "outline"}
                  size="sm"
                  className="whitespace-nowrap flex-shrink-0 min-w-fit text-xs sm:text-sm"
                  onClick={() => setActiveSection(section.id)}
                >
                  <IconComponent className="h-3 w-3 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                  {section.title}
                </Button>
              )
            })}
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
                        <div className="text-sm font-medium">{section.title}</div>
                        <div className="text-xs opacity-80 truncate">{section.description}</div>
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
              <CardContent className="p-0">
                {renderSection()}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
