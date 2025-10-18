"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { UploadButton, UploadDropzone } from "@/utils/uploadthing"
import { zodResolver } from "@hookform/resolvers/zod"
import { Gender } from "@prisma/client"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import {
  Calendar,
  Loader2,
  MessageCircle,
  Phone,
  Upload,
  User,
  X,
} from "lucide-react"

import type { UpdateSettingsSchema } from "@/components/dashboards/profile/_lib/validations"
import type { LocaleType } from "@/types"

import { cn } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  updateSettings,
  updateUserImage,
} from "@/components/dashboards/profile/_lib/actions"
import { updateSettingsSchema } from "@/components/dashboards/profile/_lib/validations"

interface GeneralSettingsProps {
  user?: {
    id: string
    firstName: string
    lastName: string
    email: string
    phone: string
    image?: string | null
    dateOfBirth?: Date | null
    gender?: "MALE" | "FEMALE" | null
    secondaryPhone?: string | null
    whatsappNumber?: string | null
    address?: string | null
    city?: string | null
    postalCode?: string | null
    country?: string | null
    language: string
    timezone?: string | null
  }
  dictionary: any
  locale: LocaleType
}

export function GeneralSettings({
  user,
  dictionary,
  locale: _locale,
}: GeneralSettingsProps) {
  const [isPending, startTransition] = useTransition()
  const [profileImage, setProfileImage] = useState<string>(user?.image || "")
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Extract file key from existing image URL if it exists
  const getFileKeyFromUrl = (url: string): string => {
    if (!url) return ""
    // UploadThing URLs typically contain the file key in the path
    const matches = url.match(/\/([^/]+)$/)
    return matches ? matches[1] : ""
  }

  const [currentFileKey, setCurrentFileKey] = useState<string>(
    user?.image ? getFileKeyFromUrl(user.image) : ""
  )

  const form = useForm<UpdateSettingsSchema>({
    resolver: zodResolver(updateSettingsSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      phone: user?.phone || "",
      image: user?.image || "",
      dateOfBirth: user?.dateOfBirth || null,
      gender: user?.gender || null,
      secondaryPhone: user?.secondaryPhone || "",
      whatsappNumber: user?.whatsappNumber || "",
      address: user?.address || "",
      city: user?.city || "",
      postalCode: user?.postalCode || "",
      country: user?.country || "Morocco",
      language: user?.language || "en",
      timezone: user?.timezone || "Africa/Casablanca",
    },
  })

  // Sync local state with user prop changes (important for cache updates)
  React.useEffect(() => {
    if (user?.image !== profileImage) {
      setProfileImage(user?.image || "")
      setCurrentFileKey(user?.image ? getFileKeyFromUrl(user.image) : "")
      form.setValue("image", user?.image || "")
    }
  }, [user?.image, profileImage, form])

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  const onSubmit = async (data: UpdateSettingsSchema) => {
    startTransition(async () => {
      try {
        // Exclude image from form submission since it's handled separately
        // Image operations (upload/delete) are handled immediately via updateUserImage action
        const { image, ...formData } = data

        const result = await updateSettings(formData)

        if (result.success) {
          toast.success(result.message || dictionary.toasts.updateSuccess)
        } else {
          toast.error(result.message || dictionary.toasts.updateFailed)
        }
      } catch (error) {
        console.error("Settings update error:", error)
        toast.error(dictionary.toasts.error)
      }
    })
  }

  const onReset = () => {
    form.reset({
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      phone: user?.phone || "",
      image: user?.image || "",
      dateOfBirth: user?.dateOfBirth || null,
      gender: user?.gender || null,
      secondaryPhone: user?.secondaryPhone || "",
      whatsappNumber: user?.whatsappNumber || "",
      address: user?.address || "",
      city: user?.city || "",
      postalCode: user?.postalCode || "",
      country: user?.country || "Morocco",
      language: user?.language || "en",
      timezone: user?.timezone || "Africa/Casablanca",
    })
    setProfileImage(user?.image || "")
    setCurrentFileKey(user?.image ? getFileKeyFromUrl(user.image) : "")
    toast.success(dictionary.toasts.resetSuccess)
  }

  const onUploadBegin = async () => {
    setIsUploading(true)

    // If there's an existing image, delete it first
    if (currentFileKey) {
      try {
        const response = await fetch("/api/uploadthing/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ keys: [currentFileKey] }),
        })

        if (!response.ok) {
          console.warn(
            "Failed to delete old image from server, continuing with upload..."
          )
        }
      } catch (error) {
        console.warn("Error deleting old image, continuing with upload:", error)
      }
    }
  }

  const onUploadComplete = async (
    files: Array<{ url: string; name: string; key: string }>
  ) => {
    if (files?.[0]) {
      try {
        // Update image in database immediately
        const result = await updateUserImage(files[0].url)

        if (result.success) {
          // Update local state only after successful database update
          setProfileImage(files[0].url)
          setCurrentFileKey(files[0].key)
          form.setValue("image", files[0].url)
          toast.success(dictionary.toasts.imageUpdateSuccess)
        } else {
          // If database update fails, delete the uploaded file
          try {
            await fetch("/api/uploadthing/delete", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ keys: [files[0].key] }),
            })
          } catch (deleteError) {
            console.error("Failed to cleanup uploaded file:", deleteError)
          }
          toast.error(result.message || dictionary.toasts.imageUpdateFailed)
        }
      } catch (error) {
        console.error("Error updating profile image:", error)
        // Cleanup uploaded file on error
        try {
          await fetch("/api/uploadthing/delete", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ keys: [files[0].key] }),
          })
        } catch (deleteError) {
          console.error("Failed to cleanup uploaded file:", deleteError)
        }
        toast.error(dictionary.toasts.imageUpdateFailed)
      }
    }
    setIsUploading(false)
  }

  const onUploadError = (error: Error) => {
    setIsUploading(false)
    console.error("Upload error:", error)
    toast.error(dictionary.toasts.imageUploadFailed)
  }

  const removeImage = async () => {
    try {
      setIsDeleting(true)

      // Update database first to remove image reference
      const result = await updateUserImage(null)

      if (result.success) {
        // If database update successful, delete file from UploadThing
        if (currentFileKey) {
          try {
            const response = await fetch("/api/uploadthing/delete", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ keys: [currentFileKey] }),
            })

            if (!response.ok) {
              console.warn(
                "File deleted from database but failed to delete from storage"
              )
            }
          } catch (deleteError) {
            console.warn(
              "File deleted from database but failed to delete from storage:",
              deleteError
            )
          }
        }

        // Clear local state only after successful database update
        setProfileImage("")
        setCurrentFileKey("")
        form.setValue("image", "")
        toast.success(dictionary.toasts.imageRemoveSuccess)
      } else {
        toast.error(result.message || dictionary.toasts.imageRemoveFailed)
      }
    } catch (error) {
      console.error("Error removing image:", error)
      toast.error(dictionary.toasts.imageRemoveFailed)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="w-full">
      <CardHeader className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4 sm:pb-6">
        <CardTitle className="text-xl sm:text-2xl font-semibold">
          {dictionary.title}
        </CardTitle>
        <CardDescription>{dictionary.description}</CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-6 sm:space-y-8"
        >
          {/* Profile Image Section */}
          <div className="space-y-4">
            <Label className="text-base font-medium">
              {dictionary.profileImage.label}
            </Label>

            <div className="flex items-start gap-6">
              <div className="relative">
                <Avatar className="h-24 w-24 ring-2 ring-border shadow-lg flex-shrink-0">
                  {profileImage && (
                    <AvatarImage src={profileImage} alt="Profile" />
                  )}
                  <AvatarFallback className="text-xl font-semibold bg-muted">
                    {form.watch("firstName") && form.watch("lastName") ? (
                      getInitials(
                        form.watch("firstName"),
                        form.watch("lastName")
                      )
                    ) : (
                      <User className="h-8 w-8" />
                    )}
                  </AvatarFallback>
                </Avatar>
                {(isUploading || isDeleting) && (
                  <div className="absolute inset-0 bg-background/80 backdrop-blur-sm rounded-full flex items-center justify-center">
                    <div className="flex flex-col items-center gap-1">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-medium">
                        {isUploading
                          ? dictionary.profileImage.uploadingLabel
                          : dictionary.profileImage.removingLabel}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {!profileImage ? (
                  <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 min-w-[280px] relative">
                    {isUploading && (
                      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm rounded-lg flex items-center justify-center z-10">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-8 w-8 animate-spin" />
                          <p className="text-sm font-medium">
                            {dictionary.profileImage.uploadingLabel}
                          </p>
                        </div>
                      </div>
                    )}
                    <UploadDropzone
                      endpoint="imageUploader"
                      onUploadBegin={onUploadBegin}
                      onClientUploadComplete={onUploadComplete}
                      onUploadError={onUploadError}
                      disabled={isUploading}
                      appearance={{
                        container: "border-none p-0",
                        uploadIcon: "text-muted-foreground",
                        label: "text-sm font-medium text-muted-foreground",
                        allowedContent: "text-xs text-muted-foreground",
                      }}
                      content={{
                        uploadIcon: isUploading ? (
                          <Loader2 className="h-8 w-8 animate-spin" />
                        ) : (
                          <Upload className="h-8 w-8" />
                        ),
                        label: isUploading
                          ? dictionary.profileImage.uploadingLabel
                          : dictionary.profileImage.uploadLabel,
                        allowedContent:
                          dictionary.profileImage.uploadDescription,
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <UploadButton
                      endpoint="imageUploader"
                      onUploadBegin={onUploadBegin}
                      onClientUploadComplete={onUploadComplete}
                      onUploadError={onUploadError}
                      disabled={isUploading || isDeleting}
                      appearance={{
                        button: cn(
                          buttonVariants({ variant: "outline" }),
                          "h-9 gap-2 !text-foreground"
                        ),
                        allowedContent: "hidden",
                      }}
                      content={{
                        button({ ready }) {
                          if (isUploading) {
                            return (
                              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {dictionary.profileImage.uploadingLabel}
                              </span>
                            )
                          }

                          if (ready) {
                            return (
                              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                                <Upload className="h-4 w-4" />
                                {dictionary.profileImage.uploadLabel}
                              </span>
                            )
                          }

                          return (
                            <span className="text-sm font-medium text-foreground">
                              {dictionary.profileImage.gettingReady}
                            </span>
                          )
                        },
                      }}
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={removeImage}
                      disabled={isDeleting || isUploading}
                      className="flex items-center gap-2 h-9 px-4"
                    >
                      {isDeleting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {dictionary.profileImage.removingLabel}
                        </>
                      ) : (
                        <>
                          <X className="h-4 w-4" />
                          {dictionary.profileImage.removeLabel}
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="space-y-2">
              <Label htmlFor="firstName">
                {dictionary.basicInfo.firstName.label}
              </Label>
              <Input
                id="firstName"
                {...form.register("firstName")}
                className="h-11"
                placeholder={dictionary.basicInfo.firstName.placeholder}
              />
              {form.formState.errors.firstName && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName">
                {dictionary.basicInfo.lastName.label}
              </Label>
              <Input
                id="lastName"
                {...form.register("lastName")}
                className="h-11"
                placeholder={dictionary.basicInfo.lastName.placeholder}
              />
              {form.formState.errors.lastName && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">{dictionary.basicInfo.email.label}</Label>
            <Input
              id="email"
              type="email"
              {...form.register("email")}
              className="h-11"
              placeholder={dictionary.basicInfo.email.placeholder}
            />
            {form.formState.errors.email && (
              <p className="text-sm text-destructive">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">{dictionary.basicInfo.phone.label}</Label>
            <Input
              id="phone"
              {...form.register("phone")}
              className="h-11"
              placeholder={dictionary.basicInfo.phone.placeholder}
            />
            {form.formState.errors.phone && (
              <p className="text-sm text-destructive">
                {form.formState.errors.phone.message}
              </p>
            )}
          </div>

          {/* Personal Information */}
          <div className="space-y-6 pt-6 border-t">
            <div>
              <h3 className="text-lg font-medium mb-2">
                {dictionary.personalInfo.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {dictionary.personalInfo.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label
                  htmlFor="dateOfBirth"
                  className="flex items-center gap-2"
                >
                  <Calendar className="h-4 w-4" />
                  {dictionary.personalInfo.dateOfBirth.label}
                </Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  {...form.register("dateOfBirth")}
                  className="h-11"
                />
                {form.formState.errors.dateOfBirth && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.dateOfBirth.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">
                  {dictionary.personalInfo.gender.label}
                </Label>
                <Controller
                  name="gender"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      value={field.value || ""}
                      onValueChange={(value) => field.onChange(value || null)}
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue
                          placeholder={
                            dictionary.personalInfo.gender.placeholder
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={Gender.MALE}>
                          {dictionary.personalInfo.gender.male}
                        </SelectItem>
                        <SelectItem value={Gender.FEMALE}>
                          {dictionary.personalInfo.gender.female}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.gender && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.gender.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label
                  htmlFor="secondaryPhone"
                  className="flex items-center gap-2"
                >
                  <Phone className="h-4 w-4" />
                  {dictionary.personalInfo.secondaryPhone.label}
                </Label>
                <Input
                  id="secondaryPhone"
                  {...form.register("secondaryPhone")}
                  className="h-11"
                  placeholder={
                    dictionary.personalInfo.secondaryPhone.placeholder
                  }
                />
                {form.formState.errors.secondaryPhone && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.secondaryPhone.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="whatsappNumber"
                  className="flex items-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  {dictionary.personalInfo.whatsappNumber.label}
                </Label>
                <Input
                  id="whatsappNumber"
                  {...form.register("whatsappNumber")}
                  className="h-11"
                  placeholder={
                    dictionary.personalInfo.whatsappNumber.placeholder
                  }
                />
                {form.formState.errors.whatsappNumber && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.whatsappNumber.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Address Information */}
          <div className="space-y-6 pt-6 border-t">
            <div>
              <h3 className="text-lg font-medium mb-2">
                {dictionary.addressInfo.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {dictionary.addressInfo.description}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">
                {dictionary.addressInfo.address.label}
              </Label>
              <Input
                id="address"
                {...form.register("address")}
                className="h-11"
                placeholder={dictionary.addressInfo.address.placeholder}
              />
              {form.formState.errors.address && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="city">
                  {dictionary.addressInfo.city.label}
                </Label>
                <Input
                  id="city"
                  {...form.register("city")}
                  className="h-11"
                  placeholder={dictionary.addressInfo.city.placeholder}
                />
                {form.formState.errors.city && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.city.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">
                  {dictionary.addressInfo.postalCode.label}
                </Label>
                <Input
                  id="postalCode"
                  {...form.register("postalCode")}
                  className="h-11"
                  placeholder={dictionary.addressInfo.postalCode.placeholder}
                />
                {form.formState.errors.postalCode && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.postalCode.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">
                {dictionary.addressInfo.country.label}
              </Label>
              <Controller
                name="country"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-11">
                      <SelectValue
                        placeholder={dictionary.addressInfo.country.placeholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Morocco">
                        {dictionary.addressInfo.country.options.morocco}
                      </SelectItem>
                      <SelectItem value="France">
                        {dictionary.addressInfo.country.options.france}
                      </SelectItem>
                      <SelectItem value="Spain">
                        {dictionary.addressInfo.country.options.spain}
                      </SelectItem>
                      <SelectItem value="United States">
                        {dictionary.addressInfo.country.options.unitedStates}
                      </SelectItem>
                      <SelectItem value="United Kingdom">
                        {dictionary.addressInfo.country.options.unitedKingdom}
                      </SelectItem>
                      <SelectItem value="Germany">
                        {dictionary.addressInfo.country.options.germany}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              {form.formState.errors.country && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.country.message}
                </p>
              )}
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-6 pt-6 border-t">
            <div>
              <h3 className="text-lg font-medium mb-2">
                {dictionary.preferences.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {dictionary.preferences.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="language">
                  {dictionary.preferences.language.label}
                </Label>
                <Controller
                  name="language"
                  control={form.control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">
                          {dictionary.preferences.language.options.en}
                        </SelectItem>
                        <SelectItem value="fr">
                          {dictionary.preferences.language.options.fr}
                        </SelectItem>
                        <SelectItem value="ar">
                          {dictionary.preferences.language.options.ar}
                        </SelectItem>
                        <SelectItem value="es">
                          {dictionary.preferences.language.options.es}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.language && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.language.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">
                  {dictionary.preferences.timezone.label}
                </Label>
                <Controller
                  name="timezone"
                  control={form.control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-11">
                        <SelectValue
                          placeholder={
                            dictionary.preferences.timezone.placeholder
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GMT+00:00">
                          {dictionary.preferences.timezone.options.utc}
                        </SelectItem>
                        <SelectItem value="Africa/Casablanca">
                          {dictionary.preferences.timezone.options.morocco}
                        </SelectItem>
                        <SelectItem value="Europe/Paris">
                          {
                            dictionary.preferences.timezone.options
                              .centralEurope
                          }
                        </SelectItem>
                        <SelectItem value="America/New_York">
                          {dictionary.preferences.timezone.options.easternUs}
                        </SelectItem>
                        <SelectItem value="America/Los_Angeles">
                          {dictionary.preferences.timezone.options.pacificUs}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
                {form.formState.errors.timezone && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.timezone.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              disabled={isPending || isUploading || isDeleting}
            >
              {dictionary.actions.reset}
            </Button>
            <Button
              type="submit"
              disabled={isPending || isUploading || isDeleting}
              className="min-w-[100px]"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {dictionary.actions.saving}
                </>
              ) : (
                dictionary.actions.save
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </div>
  )
}
