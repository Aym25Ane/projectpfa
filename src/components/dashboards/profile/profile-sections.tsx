"use client"

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Heart,
  MapPin,
  Phone,
  Settings,
  User,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type { ProfileDictionary, ProfileSection, UserProfile } from "./types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

interface ProfileSectionsProps {
  user: UserProfile
  dictionary: ProfileDictionary
  locale: LocaleType
}

export function ProfileSections({
  user,
  dictionary,
  locale,
}: ProfileSectionsProps) {
  const calculateSectionCompletion = (
    fields: (string | Date | null | undefined)[]
  ): number => {
    const totalFields = fields.length
    const completedFields = fields.filter(
      (field) => field !== null && field !== undefined && field !== ""
    ).length
    return totalFields > 0 ? (completedFields / totalFields) * 100 : 0
  }

  const sections: ProfileSection[] = [
    {
      id: "basic",
      title: dictionary.sections.basic.title,
      description: dictionary.sections.basic.description,
      icon: User,
      isComplete:
        calculateSectionCompletion([
          user.firstName,
          user.lastName,
          user.email,
          user.phone,
          user.image,
        ]) >= 80,
      completionPercentage: calculateSectionCompletion([
        user.firstName,
        user.lastName,
        user.email,
        user.phone,
        user.image,
      ]),
    },
    {
      id: "contact",
      title: dictionary.sections.contact.title,
      description: dictionary.sections.contact.description,
      icon: Phone,
      isComplete: calculateSectionCompletion([user.phone]) >= 100,
      completionPercentage: calculateSectionCompletion([user.phone]),
    },
    {
      id: "address",
      title: dictionary.sections.address.title,
      description: dictionary.sections.address.description,
      icon: MapPin,
      isComplete:
        calculateSectionCompletion([
          user.address,
          user.city,
          user.postalCode,
          user.country,
        ]) >= 75,
      completionPercentage: calculateSectionCompletion([
        user.address,
        user.city,
        user.postalCode,
        user.country,
      ]),
    },
    {
      id: "personal",
      title: dictionary.sections.personal.title,
      description: dictionary.sections.personal.description,
      icon: Heart,
      isComplete:
        calculateSectionCompletion([user.dateOfBirth, user.gender]) >= 50,
      completionPercentage: calculateSectionCompletion([
        user.dateOfBirth,
        user.gender,
      ]),
    },
    {
      id: "banking",
      title: dictionary.sections.banking.title,
      description: dictionary.sections.banking.description,
      icon: CreditCard,
      isComplete:
        calculateSectionCompletion([
          user.bankName,
          user.bankAccountNumber,
          user.bankAccountHolderName,
          user.iban,
        ]) >= 75,
      completionPercentage: calculateSectionCompletion([
        user.bankName,
        user.bankAccountNumber,
        user.bankAccountHolderName,
        user.iban,
      ]),
    },
    {
      id: "preferences",
      title: dictionary.sections.preferences.title,
      description: dictionary.sections.preferences.description,
      icon: Settings,
      isComplete:
        calculateSectionCompletion([
          user.language,
          user.timezone,
          user.notifications ? "configured" : null,
        ]) >= 75,
      completionPercentage: calculateSectionCompletion([
        user.language,
        user.timezone,
        user.notifications ? "configured" : null,
      ]),
    },
  ]

  const getSectionIcon = (section: ProfileSection) => {
    const IconComponent = section.icon
    const baseClasses = "h-5 w-5"

    if (section.isComplete) {
      return (
        <IconComponent
          className={cn(baseClasses, "text-emerald-600 dark:text-emerald-400")}
        />
      )
    }

    if (section.completionPercentage > 0) {
      return (
        <IconComponent
          className={cn(baseClasses, "text-amber-600 dark:text-amber-400")}
        />
      )
    }

    return (
      <IconComponent className={cn(baseClasses, "text-muted-foreground")} />
    )
  }

  const getCompletionBadge = (section: ProfileSection) => {
    if (section.isComplete) {
      return (
        <Badge
          variant="default"
          className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100"
        >
          <CheckCircle2 className="h-3 w-3 mr-1" />
          {dictionary.sections.complete}
        </Badge>
      )
    }

    if (section.completionPercentage > 0) {
      return (
        <Badge
          variant="secondary"
          className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100"
        >
          <Clock className="h-3 w-3 mr-1" />
          {dictionary.sections.partial}
        </Badge>
      )
    }

    return (
      <Badge variant="outline" className="text-muted-foreground">
        <AlertCircle className="h-3 w-3 mr-1" />
        {dictionary.sections.empty}
      </Badge>
    )
  }

  const renderSectionDetails = (section: ProfileSection) => {
    const detailClasses = "flex justify-between items-center py-2"
    const labelClasses = "text-sm text-muted-foreground"
    const valueClasses = "text-sm font-medium"

    switch (section.id) {
      case "basic":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.basic.firstName}
              </span>
              <span className={valueClasses}>
                {user.firstName || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.basic.lastName}
              </span>
              <span className={valueClasses}>
                {user.lastName || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.basic.email}
              </span>
              <span className={valueClasses}>{user.email}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.basic.profileImage}
              </span>
              <span className={valueClasses}>
                {user.image
                  ? dictionary.sections.basic.set
                  : dictionary.sections.basic.notSet}
              </span>
            </div>
          </div>
        )

      case "contact":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.contact.primaryPhone}
              </span>
              <span className={valueClasses}>{user.phone}</span>
            </div>
          </div>
        )

      case "address":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.address.address}
              </span>
              <span className={valueClasses}>
                {user.address || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.address.city}
              </span>
              <span className={valueClasses}>
                {user.city || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.address.postalCode}
              </span>
              <span className={valueClasses}>
                {user.postalCode || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.address.country}
              </span>
              <span className={valueClasses}>
                {user.country || dictionary.sections.basic.notSet}
              </span>
            </div>
          </div>
        )

      case "personal":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.personal.dateOfBirth}
              </span>
              <span className={valueClasses}>
                {user.dateOfBirth
                  ? new Intl.DateTimeFormat(locale, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    }).format(new Date(user.dateOfBirth))
                  : dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.personal.gender}
              </span>
              <span className={valueClasses}>
                {user.gender
                  ? user.gender.toLowerCase().replace("_", " ")
                  : dictionary.sections.basic.notSet}
              </span>
            </div>
          </div>
        )

      case "banking":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.banking.bankName}
              </span>
              <span className={valueClasses}>
                {user.bankName || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.banking.accountNumber}
              </span>
              <span className={cn(valueClasses, "font-mono")}>
                {user.bankAccountNumber
                  ? "••••••••" + user.bankAccountNumber.slice(-4)
                  : dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.banking.accountHolder}
              </span>
              <span className={valueClasses}>
                {user.bankAccountHolderName || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.banking.iban}
              </span>
              <span className={valueClasses}>
                {user.iban
                  ? dictionary.sections.basic.set
                  : dictionary.sections.basic.notSet}
              </span>
            </div>
          </div>
        )

      case "preferences":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.preferences.language}
              </span>
              <span className={cn(valueClasses, "capitalize")}>
                {user.language}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.preferences.timezone}
              </span>
              <span className={valueClasses}>
                {user.timezone || dictionary.sections.basic.notSet}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>
                {dictionary.sections.preferences.notifications}
              </span>
              <span className={valueClasses}>
                {user.notifications
                  ? dictionary.sections.preferences.configured
                  : dictionary.sections.preferences.default}
              </span>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">
          {dictionary.sections.title}
        </h2>
        <p className="text-muted-foreground">
          {dictionary.sections.description}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {sections.map((section) => (
          <Card
            key={section.id}
            className="border-0 shadow-sm hover:shadow-md transition-shadow"
          >
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getSectionIcon(section)}
                  <div>
                    <CardTitle className="text-base font-semibold">
                      {section.title}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {section.description}
                    </p>
                  </div>
                </div>
                {getCompletionBadge(section)}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">
                    {dictionary.sections.completion}
                  </span>
                  <span className="text-xs font-semibold">
                    {Math.round(section.completionPercentage)}%
                  </span>
                </div>
                <Progress
                  value={section.completionPercentage}
                  className="h-2"
                />
              </div>

              {/* Section Details */}
              {renderSectionDetails(section)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
