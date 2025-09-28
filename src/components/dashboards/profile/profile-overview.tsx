"use client"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Settings,
  Shield,
  Clock,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Globe2,
  CreditCard,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { format } from "date-fns"
import type { UserProfile, ProfileStats } from "./types"

interface ProfileOverviewProps {
  user: UserProfile
  stats: ProfileStats
  isEditable?: boolean
}

export function ProfileOverview({ user, stats, isEditable = true }: ProfileOverviewProps) {
  const router = useRouter()
  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  const formatDate = (date: Date | string | null) => {
    if (!date) return "Not set"
    return format(new Date(date), "MMM dd, yyyy")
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
                <AvatarImage src={user.image || undefined} alt={`${user.firstName} ${user.lastName}`} />
                <AvatarFallback className="text-2xl font-semibold bg-primary text-primary-foreground">
                  {getInitials(user.firstName, user.lastName)}
                </AvatarFallback>
              </Avatar>

              <div className="text-center lg:text-left space-y-2">
                <h1 className="text-3xl font-bold tracking-tight">
                  {user.firstName} {user.lastName}
                </h1>
                <p className="text-lg text-muted-foreground">{user.email}</p>

                {user.isVerifiedByAdmin ? (
                  <Badge
                    variant="default"
                    className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100"
                  >
                    <Shield className="h-3 w-3 mr-1" />
                    Verified Account
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100"
                  >
                    <Clock className="h-3 w-3 mr-1" />
                    Pending Verification
                  </Badge>
                )}
              </div>

              {/* Edit Profile Button */}
              {isEditable && (
                <Button 
                  onClick={() => router.push("/settings")} 
                  size="lg" 
                  className="w-full lg:w-auto"
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Edit Profile
                </Button>
              )}
            </div>

            {/* Right Column - Profile Information */}
            <div className="flex-1 space-y-8">
              {/* Profile Completion */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CompletionIcon className={cn("h-5 w-5", getCompletionColor(stats.completeness))} />
                    <span className="font-semibold text-lg">Profile Completion</span>
                  </div>
                  <span className={cn("text-lg font-bold", getCompletionColor(stats.completeness))}>
                    {Math.round(stats.completeness)}%
                  </span>
                </div>
                <Progress value={stats.completeness} className="h-3" />
                <p className="text-sm text-muted-foreground">
                  {stats.completedSections} of {stats.totalSections} sections completed
                </p>
              </div>

              {/* Quick Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Contact */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Phone className="h-4 w-4 text-primary" />
                    Contact Information
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Email:</span>
                      <span className="font-medium">{user.email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium">{user.phone}</span>
                    </div>
                    {user.whatsappNumber && (
                      <div className="flex items-center gap-3">
                        <Phone className="h-4 w-4 text-emerald-500" />
                        <span className="text-muted-foreground">WhatsApp:</span>
                        <span className="font-medium">{user.whatsappNumber}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    Location
                  </h3>
                  <div className="space-y-3 text-sm">
                    {user.address ? (
                      <>
                        <div className="flex items-start gap-3">
                          <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                          <div>
                            <span className="text-muted-foreground">Address:</span>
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
                      <p className="text-muted-foreground italic">No address information</p>
                    )}
                  </div>
                </div>

                {/* Account Info */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    Account Details
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Member since:</span>
                      <span className="font-medium">{formatDate(stats.joinedDate)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Last updated:</span>
                      <span className="font-medium">{formatDate(stats.lastUpdated)}</span>
                    </div>
                    {user.language && (
                      <div className="flex items-center gap-3">
                        <Globe2 className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Language:</span>
                        <span className="font-medium capitalize">{user.language}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Banking (if available) */}
                {user.bankAccountNumber && (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-base flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" />
                      Banking Information
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center gap-3">
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Bank:</span>
                        <span className="font-medium">{user.bankName || "Not specified"}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Account:</span>
                        <span className="font-medium font-mono">••••••••{user.bankAccountNumber.slice(-4)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
