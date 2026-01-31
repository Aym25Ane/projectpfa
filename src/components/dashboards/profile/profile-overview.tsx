"use client"

import { useMemo } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe2,
  HelpCircle,
  Mail,
  MapPin,
  Phone,
  Settings,
  Shield,
  Store,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type { ProfileDictionary, ProfileStats, UserProfile } from "./types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

interface ProfileOverviewProps {
  user: UserProfile
  stats: ProfileStats
  dictionary: ProfileDictionary
  locale: LocaleType
  isEditable?: boolean
}

export function ProfileOverview({
  user,
  stats,
  dictionary,
  locale,
  isEditable = true,
}: ProfileOverviewProps) {
  const router = useRouter()
  const pathname = usePathname()
  const dashboardPrefix = useMemo(() => {
    if (!pathname) return "/dashboards/seller"
    if (pathname.includes("/dashboards/admin")) return "/dashboards/admin"
    if (pathname.includes("/dashboards/warehouse"))
      return "/dashboards/warehouse"
    if (pathname.includes("/dashboards/seller")) return "/dashboards/seller"
    return "/dashboards/seller"
  }, [pathname])
  
  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  const formatDate = (date: Date | string | null) => {
    if (!date) return dictionary.overview.notSet
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(date))
  }

  const getCompletionColor = (percentage: number) => {
    if (percentage >= 80) return "text-emerald-600 dark:text-emerald-400"
    if (percentage >= 50) return "text-amber-600 dark:text-amber-400"
    return "text-red-500 dark:text-red-400"
  }

  const getCompletionIcon = (percentage: number) => {
    if (percentage >= 80) return CheckCircle2
    return AlertCircle
  }

  const CompletionIcon = getCompletionIcon(stats.completeness)

  return (
    <div className="space-y-8">
      {/* Main Profile Header */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-8">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Column - Avatar and Basic Info */}
            <div className="flex flex-col items-center lg:items-start space-y-6">
              <Avatar className="h-32 w-32 ring-4 ring-background shadow-lg">
                <AvatarImage
                  src={user.image || undefined}
                  alt={`${user.firstName} ${user.lastName}`}
                />
                <AvatarFallback className="text-2xl font-semibold bg-primary text-primary-foreground">
                  {getInitials(user.firstName, user.lastName)}
                </AvatarFallback>
              </Avatar>

              <div className="text-center lg:text-left space-y-2">
                <h1 className="text-3xl font-bold tracking-tight">
                  {user.firstName} {user.lastName}
                </h1>
                <p className="text-lg text-muted-foreground">{user.email}</p>

                {/* Store Name Display */}
                {user.storeName && (
                  <div className="flex items-center justify-center lg:justify-start gap-2 text-muted-foreground">
                    <Store className="h-4 w-4" />
                    <span className="font-medium text-foreground">
                      {user.storeName}
                    </span>
                  </div>
                )}

                {user.isVerifiedByAdmin ? (
                  <Badge
                    variant="default"
                    className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100"
                  >
                    <Shield className="h-3 w-3 mr-1" />
                    {dictionary.overview.verifiedAccount}
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100"
                  >
                    <Clock className="h-3 w-3 mr-1" />
                    {dictionary.overview.pendingVerification}
                  </Badge>
                )}
              </div>

              {/* Edit Profile Button */}
              {isEditable && (
                <Button
                  onClick={() =>
                    router.push(
                      ensureLocalizedPathname(
                        `${dashboardPrefix}/settings`,
                        locale
                      )
                    )
                  }
                  size="lg"
                  className="w-full lg:w-auto"
                >
                  <Settings className="h-4 w-4 mr-2" />
                  {dictionary.overview.editProfile}
                </Button>
              )}
            </div>

            {/* Right Column - Profile Information */}
            <div className="flex-1 space-y-8">
              {/* Profile Completion */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CompletionIcon
                      className={cn(
                        "h-5 w-5",
                        getCompletionColor(stats.completeness)
                      )}
                    />
                    <span className="font-semibold text-lg">
                      {dictionary.overview.profileCompletion}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-lg font-bold",
                      getCompletionColor(stats.completeness)
                    )}
                  >
                    {Math.round(stats.completeness)}%
                  </span>
                </div>
                <Progress value={stats.completeness} className="h-3" />
                <p className="text-sm text-muted-foreground">
                  {dictionary.overview.sectionsCompleted
                    .replace("{completed}", stats.completedSections.toString())
                    .replace("{total}", stats.totalSections.toString())}
                </p>
              </div>

              {/* Quick Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Contact */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Phone className="h-4 w-4 text-primary" />
                    {dictionary.overview.contactInformation}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {dictionary.overview.email}
                      </span>
                      <span className="font-medium">{user.email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {dictionary.overview.phone}
                      </span>
                      <span className="font-medium">{user.phone}</span>
                    </div>
                    {user.whatsappNumber && (
                      <div className="flex items-center gap-3">
                        <Phone className="h-4 w-4 text-emerald-500" />
                        <span className="text-muted-foreground">
                          {dictionary.overview.whatsapp}
                        </span>
                        <span className="font-medium">
                          {user.whatsappNumber}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    {dictionary.overview.location}
                  </h3>
                  <div className="space-y-3 text-sm">
                    {user.address ? (
                      <>
                        <div className="flex items-start gap-3">
                          <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                          <div>
                            <span className="text-muted-foreground">
                              {dictionary.overview.address}
                            </span>
                            <p className="font-medium">{user.address}</p>
                            {user.city && (
                              <p className="font-medium">
                                {user.city}
                                {user.postalCode && `, ${user.postalCode}`}
                                {user.country && `, ${user.country}`}
                              </p>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-muted-foreground italic">
                        {dictionary.overview.noAddress}
                      </p>
                    )}
                  </div>
                </div>

                {/* Account Info */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    {dictionary.overview.accountDetails}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {dictionary.overview.memberSince}
                      </span>
                      <span className="font-medium">
                        {formatDate(stats.joinedDate)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {dictionary.overview.lastUpdated}
                      </span>
                      <span className="font-medium">
                        {formatDate(stats.lastUpdated)}
                      </span>
                    </div>
                    {user.language && (
                      <div className="flex items-center gap-3">
                        <Globe2 className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {dictionary.overview.language}
                        </span>
                        <span className="font-medium capitalize">
                          {user.language}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Banking (if available) */}
                {user.bankAccountNumber && (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-base flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" />
                      {dictionary.overview.bankingInformation}
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center gap-3">
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {dictionary.overview.bank}
                        </span>
                        <span className="font-medium">
                          {user.bankName || dictionary.overview.notSpecified}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {dictionary.overview.account}
                        </span>
                        <span className="font-medium font-mono">
                          ••••••••{user.bankAccountNumber.slice(-4)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Store Information Card - Only shown for sellers with a store name */}
      {user.storeName && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <Store className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg">
                    {dictionary.overview.storeInformation ||
                      "Store Information"}
                  </h3>
                  <p className="text-2xl font-bold text-primary">
                    {user.storeName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                <HelpCircle className="h-4 w-4 flex-shrink-0" />
                <span>
                  {dictionary.overview.storeNameChangeNote ||
                    "Want to change your store name?"}{" "}
                  <Button
                    variant="link"
                    className="h-auto p-0 text-primary"
                    onClick={() =>
                      router.push(
                        ensureLocalizedPathname(
                          `${dashboardPrefix}/support/tickets`,
                          locale
                        )
                      )
                    }
                  >
                    {dictionary.overview.contactSupport || "Contact Support"}
                  </Button>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
