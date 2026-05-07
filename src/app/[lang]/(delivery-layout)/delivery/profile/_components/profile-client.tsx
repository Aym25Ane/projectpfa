"use client"

import * as React from "react"
import { signOut } from "next-auth/react"
import {
  AlertCircle,
  Bike,
  Building,
  Calendar,
  Clock,
  Loader2,
  LogOut,
  Mail,
  Phone,
  User,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { LanguageDropdown } from "@/components/language-dropdown"
import { ModeDropdown } from "@/components/mode-dropdown"
import { useDeliveryDictionary } from "../../_components/delivery-i18n-provider"
import {
  formatDeliveryDate,
  translateDeliveryError,
} from "../../_lib/delivery-i18n"
import { getDeliveryPersonnel, getPersonnelStats } from "../../_lib/actions"

interface ProfileClientProps {
  locale: LocaleType
  dictionary: DictionaryType
}

export function ProfileClient({ locale, dictionary }: ProfileClientProps) {
  const t = useDeliveryDictionary()
  const [personnel, setPersonnel] = React.useState<any>(null)
  const [stats, setStats] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)

  const loadProfile = React.useCallback(async () => {
    setLoading(true)
    try {
      const [personnelResult, statsResult] = await Promise.all([
        getDeliveryPersonnel(),
        getPersonnelStats(),
      ])

      if (!personnelResult.error && personnelResult.personnel) {
        setPersonnel(personnelResult.personnel)
      } else if (personnelResult.error) {
        console.error(translateDeliveryError(personnelResult.error, t))
      }
      if (!statsResult.error && statsResult.stats) {
        setStats(statsResult.stats)
      }
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    loadProfile()
  }, [loadProfile])

  const handleSignOut = async () => {
    await signOut({ callbackUrl: `/${locale}/sign-in` })
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!personnel) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <AlertCircle className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">{t.errors.profileNotFound}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.errors.profileNotFound}
            </p>
          </CardContent>
        </Card>
        <Button variant="destructive" size="sm" onClick={handleSignOut}>
          <LogOut className="mr-2 h-3 w-3" />
          {t.profile.signOut}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {t.profile.preferences}
            </p>
            <p className="text-sm text-muted-foreground">
              {t.profile.preferencesDescription}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ModeDropdown dictionary={dictionary} />
            <LanguageDropdown dictionary={dictionary} />
          </div>
        </div>
      </div>

      {/* Profile Header */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14">
              <AvatarImage src={personnel.user?.image} />
              <AvatarFallback className="text-lg">
                {personnel.user?.name?.charAt(0) ?? "D"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold truncate">
                {personnel.user?.name ?? t.profile.fallbackName}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  variant={
                    personnel.status === "ACTIVE" ? "default" : "secondary"
                  }
                  className="text-xs"
                >
                  {personnel.status}
                </Badge>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Building className="h-3 w-3" />
                {personnel.warehouses?.length > 0
                  ? personnel.warehouses
                      .map((warehouse: any) => warehouse.name)
                      .join(", ")
                  : personnel.warehouse?.name ?? t.profile.noWarehouse}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contact & Shift Info */}
      <div className="grid gap-3 sm:grid-cols-2">
        {/* Contact Info */}
        <Card>
          <CardHeader className="pb-2 p-3">
            <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
              <User className="h-3 w-3" />
              {t.profile.contact}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 p-3 pt-0">
            {personnel.user?.email && (
              <div className="flex items-center gap-2">
                <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{personnel.user.email}</span>
              </div>
            )}
            {personnel.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs">{personnel.phone}</span>
              </div>
            )}
            {personnel.vehicleType && (
              <div className="flex items-center gap-2">
                <Bike className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs capitalize">
                  {personnel.vehicleType.toLowerCase().replace("_", " ")}
                </span>
                {personnel.vehiclePlate && (
                  <Badge variant="outline" className="text-[10px]">
                    {personnel.vehiclePlate}
                  </Badge>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Shift Info */}
        <Card>
          <CardHeader className="pb-2 p-3">
            <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
              <Clock className="h-3 w-3" />
              {t.profile.shift}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 p-3 pt-0 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">{t.profile.onShift}</span>
              <Badge
                variant={personnel.onShift ? "default" : "secondary"}
                className="text-[10px]"
              >
                {personnel.onShift ? t.common.yes : t.common.no}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">{t.profile.available}</span>
              <Badge
                variant={personnel.isAvailable ? "default" : "secondary"}
                className="text-[10px]"
              >
                {personnel.isAvailable ? t.common.yes : t.common.no}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">{t.profile.memberSince}</span>
              <span className="font-medium">
                {formatDeliveryDate(personnel.createdAt, locale)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats */}
      {stats && (
        <Card>
          <CardHeader className="pb-2 p-3">
            <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
              <Calendar className="h-3 w-3" />
              {t.profile.statistics}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="text-lg font-bold">{stats.totalDeliveries}</div>
                <div className="text-[10px] text-muted-foreground">{t.profile.total}</div>
              </div>
              <div>
                <div className="text-lg font-bold text-green-600">
                  {stats.successRate}%
                </div>
                <div className="text-[10px] text-muted-foreground">{t.profile.success}</div>
              </div>
              <div>
                <div className="text-lg font-bold">{stats.thisWeek}</div>
                <div className="text-[10px] text-muted-foreground">{t.profile.week}</div>
              </div>
              <div>
                <div className="text-lg font-bold">{stats.thisMonth}</div>
                <div className="text-[10px] text-muted-foreground">{t.profile.month}</div>
              </div>
            </div>
            <Separator className="my-3" />
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <span className="font-medium text-green-600">
                  {stats.delivered}
                </span>
                <span className="text-muted-foreground ml-1">{t.profile.delivered}</span>
              </div>
              <div>
                <span className="font-medium text-amber-600">
                  {stats.returned}
                </span>
                <span className="text-muted-foreground ml-1">{t.profile.returned}</span>
              </div>
              <div>
                <span className="font-medium text-red-600">{stats.issues}</span>
                <span className="text-muted-foreground ml-1">{t.profile.issues}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sign Out */}
      <Button
        variant="destructive"
        size="sm"
        onClick={handleSignOut}
        className="w-full"
      >
        <LogOut className="mr-2 h-3 w-3" />
        {t.profile.signOut}
      </Button>
    </div>
  )
}
