"use client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { User, MapPin, Phone, CreditCard, Settings, Heart, CheckCircle2, AlertCircle, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import type { UserProfile, ProfileSection } from "./types"

interface ProfileSectionsProps {
  user: UserProfile
}

export function ProfileSections({ user }: ProfileSectionsProps) {
  const calculateSectionCompletion = (fields: (string | Date | null | undefined)[]): number => {
    const totalFields = fields.length
    const completedFields = fields.filter((field) => field !== null && field !== undefined && field !== "").length
    return totalFields > 0 ? (completedFields / totalFields) * 100 : 0
  }

  const sections: ProfileSection[] = [
    {
      id: "basic",
      title: "Basic Information",
      description: "Personal details and contact information",
      icon: User,
      isComplete: calculateSectionCompletion([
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
      title: "Contact Details",
      description: "Phone numbers and communication preferences",
      icon: Phone,
      isComplete: calculateSectionCompletion([user.phone, user.secondaryPhone, user.whatsappNumber]) >= 50,
      completionPercentage: calculateSectionCompletion([user.phone, user.secondaryPhone, user.whatsappNumber]),
    },
    {
      id: "address",
      title: "Address Information",
      description: "Location and shipping details",
      icon: MapPin,
      isComplete: calculateSectionCompletion([user.address, user.city, user.postalCode, user.country]) >= 75,
      completionPercentage: calculateSectionCompletion([user.address, user.city, user.postalCode, user.country]),
    },
    {
      id: "personal",
      title: "Personal Details",
      description: "Date of birth and other personal information",
      icon: Heart,
      isComplete: calculateSectionCompletion([user.dateOfBirth, user.gender]) >= 50,
      completionPercentage: calculateSectionCompletion([user.dateOfBirth, user.gender]),
    },
    {
      id: "banking",
      title: "Banking Information",
      description: "Payment and financial details",
      icon: CreditCard,
      isComplete: calculateSectionCompletion([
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
      title: "Preferences & Settings",
      description: "Language, timezone, and notification settings",
      icon: Settings,
      isComplete: calculateSectionCompletion([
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
      return <IconComponent className={cn(baseClasses, "text-emerald-600 dark:text-emerald-400")} />
    }

    if (section.completionPercentage > 0) {
      return <IconComponent className={cn(baseClasses, "text-amber-600 dark:text-amber-400")} />
    }

    return <IconComponent className={cn(baseClasses, "text-muted-foreground")} />
  }

  const getCompletionBadge = (section: ProfileSection) => {
    if (section.isComplete) {
      return (
        <Badge variant="default" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">
          <CheckCircle2 className="h-3 w-3 mr-1" />
          Complete
        </Badge>
      )
    }

    if (section.completionPercentage > 0) {
      return (
        <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100">
          <Clock className="h-3 w-3 mr-1" />
          Partial
        </Badge>
      )
    }

    return (
      <Badge variant="outline" className="text-muted-foreground">
        <AlertCircle className="h-3 w-3 mr-1" />
        Empty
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
              <span className={labelClasses}>First Name</span>
              <span className={valueClasses}>{user.firstName || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Last Name</span>
              <span className={valueClasses}>{user.lastName || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Email</span>
              <span className={valueClasses}>{user.email}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Profile Image</span>
              <span className={valueClasses}>{user.image ? "Set" : "Not set"}</span>
            </div>
          </div>
        )

      case "contact":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>Primary Phone</span>
              <span className={valueClasses}>{user.phone}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Secondary Phone</span>
              <span className={valueClasses}>{user.secondaryPhone || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>WhatsApp</span>
              <span className={valueClasses}>{user.whatsappNumber || "Not set"}</span>
            </div>
          </div>
        )

      case "address":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>Address</span>
              <span className={valueClasses}>{user.address || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>City</span>
              <span className={valueClasses}>{user.city || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Postal Code</span>
              <span className={valueClasses}>{user.postalCode || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Country</span>
              <span className={valueClasses}>{user.country || "Not set"}</span>
            </div>
          </div>
        )

      case "personal":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>Date of Birth</span>
              <span className={valueClasses}>
                {user.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString() : "Not set"}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Gender</span>
              <span className={valueClasses}>
                {user.gender ? user.gender.toLowerCase().replace("_", " ") : "Not set"}
              </span>
            </div>
          </div>
        )

      case "banking":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>Bank Name</span>
              <span className={valueClasses}>{user.bankName || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Account Number</span>
              <span className={cn(valueClasses, "font-mono")}>
                {user.bankAccountNumber ? "••••••••" + user.bankAccountNumber.slice(-4) : "Not set"}
              </span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Account Holder</span>
              <span className={valueClasses}>{user.bankAccountHolderName || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>IBAN</span>
              <span className={valueClasses}>{user.iban ? "Set" : "Not set"}</span>
            </div>
          </div>
        )

      case "preferences":
        return (
          <div className="space-y-1">
            <div className={detailClasses}>
              <span className={labelClasses}>Language</span>
              <span className={cn(valueClasses, "capitalize")}>{user.language}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Timezone</span>
              <span className={valueClasses}>{user.timezone || "Not set"}</span>
            </div>
            <div className={detailClasses}>
              <span className={labelClasses}>Notifications</span>
              <span className={valueClasses}>{user.notifications ? "Configured" : "Default"}</span>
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
        <h2 className="text-2xl font-bold tracking-tight mb-2">Profile Information</h2>
        <p className="text-muted-foreground">
          Complete your profile sections to unlock all features and improve your experience.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {sections.map((section) => (
          <Card key={section.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getSectionIcon(section)}
                  <div>
                    <CardTitle className="text-base font-semibold">{section.title}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">{section.description}</p>
                  </div>
                </div>
                {getCompletionBadge(section)}
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Progress Bar */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">Completion</span>
                  <span className="text-xs font-semibold">{Math.round(section.completionPercentage)}%</span>
                </div>
                <Progress value={section.completionPercentage} className="h-2" />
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
