"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {  CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { UploadDropzone, UploadButton } from "@/utils/uploadthing"
import { X, Upload, User, Calendar, Phone, MessageCircle, Loader2 } from "lucide-react"
import { updateSettings, updateUserImage } from "@/components/dashboards/profile/_lib/actions"
import { updateSettingsSchema } from "@/components/dashboards/profile/_lib/validations"
import type { UpdateSettingsSchema } from "@/components/dashboards/profile/_lib/validations"
import { Gender } from "@prisma/client"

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
}

export function GeneralSettings({ user }: GeneralSettingsProps) {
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
          toast.success(result.message || "Settings updated successfully")
        } else {
          toast.error(result.message || "Failed to update settings")
        }
      } catch (error) {
        console.error("Settings update error:", error)
        toast.error("Something went wrong. Please try again.")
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
    toast.success("Form reset to original values")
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
          console.warn("Failed to delete old image from server, continuing with upload...")
        }
      } catch (error) {
        console.warn("Error deleting old image, continuing with upload:", error)
      }
    }
  }

  const onUploadComplete = async (files: Array<{ url: string; name: string; key: string }>) => {
    if (files?.[0]) {
      try {
        // Update image in database immediately
        const result = await updateUserImage(files[0].url)

        if (result.success) {
          // Update local state only after successful database update
          setProfileImage(files[0].url)
          setCurrentFileKey(files[0].key)
          form.setValue("image", files[0].url)
          toast.success("Profile image updated successfully")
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
          toast.error(result.message || "Failed to update profile image")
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
        toast.error("Failed to update profile image")
      }
    }
    setIsUploading(false)
  }

  const onUploadError = (error: Error) => {
    setIsUploading(false)
    console.error("Upload error:", error)
    toast.error("Failed to upload image. Please try again.")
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
              console.warn("File deleted from database but failed to delete from storage")
            }
          } catch (deleteError) {
            console.warn("File deleted from database but failed to delete from storage:", deleteError)
          }
        }

        // Clear local state only after successful database update
        setProfileImage("")
        setCurrentFileKey("")
        form.setValue("image", "")
        toast.success("Profile image removed successfully")
      } else {
        toast.error(result.message || "Failed to remove profile image")
      }
    } catch (error) {
      console.error("Error removing image:", error)
      toast.error("Failed to remove image. Please try again.")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="w-full">
      <CardHeader className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4 sm:pb-6">
        <CardTitle className="text-xl sm:text-2xl font-semibold">Profile Information</CardTitle>
        <CardDescription>
          Update your public profile details.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 sm:space-y-8">
          {/* Profile Image Section */}
          <div className="space-y-4">
            <Label className="text-base font-medium">Profile Image</Label>
            
            <div className="flex items-start gap-6">
              <div className="relative">
                <Avatar className="h-24 w-24 ring-2 ring-border shadow-lg flex-shrink-0">
                  {profileImage && <AvatarImage src={profileImage} alt="Profile" />}
                  <AvatarFallback className="text-xl font-semibold bg-muted">
                    {form.watch("firstName") && form.watch("lastName") 
                      ? getInitials(form.watch("firstName"), form.watch("lastName"))
                      : <User className="h-8 w-8" />
                    }
                  </AvatarFallback>
                </Avatar>
                {(isUploading || isDeleting) && (
                  <div className="absolute inset-0 bg-background/80 backdrop-blur-sm rounded-full flex items-center justify-center">
                    <div className="flex flex-col items-center gap-1">
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-medium">
                        {isUploading ? "Uploading" : "Deleting"}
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
                          <p className="text-sm font-medium">Uploading...</p>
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
                        uploadIcon: isUploading ? <Loader2 className="h-8 w-8 animate-spin" /> : <Upload className="h-8 w-8" />,
                        label: isUploading ? "Uploading..." : "Upload Photo",
                        allowedContent: "PNG, JPG up to 8MB",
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
                        button: "bg-background text-foreground border border-input hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background inline-flex items-center justify-center whitespace-nowrap",
                        allowedContent: "hidden"
                      }}
                      content={{
                        button({ ready }) {
                          if (isUploading) return (
                            <div className="flex items-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Uploading...
                            </div>
                          );
                          if (ready) return (
                            <div className="flex items-center gap-2">
                              <Upload className="h-4 w-4" />
                              Upload Photo
                            </div>
                          );
                          return "Getting ready...";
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
                          Removing...
                        </>
                      ) : (
                        <>
                          <X className="h-4 w-4" />
                          Remove Photo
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
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                {...form.register("firstName")}
                className="h-11"
                placeholder="John"
              />
              {form.formState.errors.firstName && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                {...form.register("lastName")}
                className="h-11"
                placeholder="Doe"
              />
              {form.formState.errors.lastName && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              {...form.register("email")}
              className="h-11"
              placeholder="john.doe@example.com"
            />
            {form.formState.errors.email && (
              <p className="text-sm text-destructive">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              {...form.register("phone")}
              className="h-11"
              placeholder="+1 555 867 5309"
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
              <h3 className="text-lg font-medium mb-2">Personal Information</h3>
              <p className="text-sm text-muted-foreground">Optional personal details</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="dateOfBirth" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Date of Birth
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
                <Label htmlFor="gender">Gender</Label>
                <Controller
                  name="gender"
                  control={form.control}
                  render={({ field }) => (
                    <Select 
                      value={field.value || ""} 
                      onValueChange={(value) => field.onChange(value || null)}
                    >
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={Gender.MALE}>Male</SelectItem>
                        <SelectItem value={Gender.FEMALE}>Female</SelectItem>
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
                <Label htmlFor="secondaryPhone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Secondary Phone
                </Label>
                <Input
                  id="secondaryPhone"
                  {...form.register("secondaryPhone")}
                  className="h-11"
                  placeholder="Backup phone number"
                />
                {form.formState.errors.secondaryPhone && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.secondaryPhone.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="whatsappNumber" className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Number
                </Label>
                <Input
                  id="whatsappNumber"
                  {...form.register("whatsappNumber")}
                  className="h-11"
                  placeholder="WhatsApp contact number"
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
              <h3 className="text-lg font-medium mb-2">Address Information</h3>
              <p className="text-sm text-muted-foreground">Optional location details</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                {...form.register("address")}
                className="h-11"
                placeholder="123 Main Street, Apt 4B"
              />
              {form.formState.errors.address && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  {...form.register("city")}
                  className="h-11"
                  placeholder="New York"
                />
                {form.formState.errors.city && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.city.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">Zip Code</Label>
                <Input
                  id="postalCode"
                  {...form.register("postalCode")}
                  className="h-11"
                  placeholder="90210"
                />
                {form.formState.errors.postalCode && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.postalCode.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Controller
                name="country"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Morocco">Morocco</SelectItem>
                      <SelectItem value="France">France</SelectItem>
                      <SelectItem value="Spain">Spain</SelectItem>
                      <SelectItem value="United States">United States</SelectItem>
                      <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                      <SelectItem value="Germany">Germany</SelectItem>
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
              <h3 className="text-lg font-medium mb-2">Preferences</h3>
              <p className="text-sm text-muted-foreground">Language and regional settings</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="language">Preferred Language</Label>
                <Controller
                  name="language"
                  control={form.control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="fr">Français</SelectItem>
                        <SelectItem value="ar">العربية</SelectItem>
                        <SelectItem value="es">Español</SelectItem>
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
                <Label htmlFor="timezone">Time Zone</Label>
                <Controller
                  name="timezone"
                  control={form.control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GMT+00:00">GMT+00:00 (UTC)</SelectItem>
                        <SelectItem value="Africa/Casablanca">GMT+01:00 (Morocco)</SelectItem>
                        <SelectItem value="Europe/Paris">GMT+01:00 (Central Europe)</SelectItem>
                        <SelectItem value="America/New_York">GMT-05:00 (Eastern US)</SelectItem>
                        <SelectItem value="America/Los_Angeles">GMT-08:00 (Pacific US)</SelectItem>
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
              Reset
            </Button>
            <Button 
              type="submit" 
              disabled={isPending || isUploading || isDeleting} 
              className="min-w-[100px]"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </div>
  )
}
