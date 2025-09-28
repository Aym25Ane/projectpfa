"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {  CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { UploadDropzone, UploadButton } from "@/utils/uploadthing"
import { X, Upload, User } from "lucide-react"
import { updateBasicInfo } from "@/components/dashboards/profile/_lib/actions"
import { updateBasicInfoSchema } from "@/components/dashboards/profile/_lib/validations"
import type { UpdateBasicInfoSchema } from "@/components/dashboards/profile/_lib/validations"

interface GeneralSettingsProps {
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
  }
}

export function GeneralSettings({ user }: GeneralSettingsProps) {
  const [isPending, startTransition] = useTransition()
  const [profileImage, setProfileImage] = useState<string>(user?.image || "")
  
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

  const form = useForm<UpdateBasicInfoSchema>({
    resolver: zodResolver(updateBasicInfoSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      phone: user?.phone || "",
      image: user?.image || "",
    },
  })

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
  }

  const onSubmit = async (data: UpdateBasicInfoSchema) => {
    startTransition(async () => {
      try {
        const result = await updateBasicInfo({
          ...data,
          image: profileImage,
        })

        if (result.success) {
          toast.success(result.message || "Profile updated successfully")
        } else {
          toast.error(result.message || "Failed to update profile")
        }
      } catch (error) {
        console.error("Profile update error:", error)
        toast.error("Something went wrong. Please try again.")
      }
    })
  }

  const onUploadComplete = (files: Array<{ url: string; name: string; key: string }>) => {
    if (files?.[0]) {
      setProfileImage(files[0].url)
      setCurrentFileKey(files[0].key)
      form.setValue("image", files[0].url)
      toast.success("Profile image uploaded successfully")
    }
  }

  const onUploadError = (error: Error) => {
    console.error("Upload error:", error)
    toast.error("Failed to upload image. Please try again.")
  }

  const removeImage = async () => {
    try {
      // If we have a current file key, delete it from UploadThing
      if (currentFileKey) {
        const response = await fetch("/api/uploadthing/delete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ keys: [currentFileKey] }),
        })

        if (!response.ok) {
          throw new Error("Failed to delete file from server")
        }
      }

      // Clear local state
      setProfileImage("")
      setCurrentFileKey("")
      form.setValue("image", "")
      toast.success("Profile image removed successfully")
    } catch (error) {
      console.error("Error removing image:", error)
      toast.error("Failed to remove image. Please try again.")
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
              <Avatar className="h-24 w-24 ring-2 ring-border shadow-lg flex-shrink-0">
                {profileImage && <AvatarImage src={profileImage} alt="Profile" />}
                <AvatarFallback className="text-xl font-semibold bg-muted">
                  {form.watch("firstName") && form.watch("lastName") 
                    ? getInitials(form.watch("firstName"), form.watch("lastName"))
                    : <User className="h-8 w-8" />
                  }
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-3">
                {!profileImage ? (
                  <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 min-w-[280px]">
                    <UploadDropzone
                      endpoint="imageUploader"
                      onClientUploadComplete={onUploadComplete}
                      onUploadError={onUploadError}
                      appearance={{
                        container: "border-none p-0",
                        uploadIcon: "text-muted-foreground",
                        label: "text-sm font-medium text-muted-foreground",
                        allowedContent: "text-xs text-muted-foreground",
                      }}
                      content={{
                        uploadIcon: <Upload className="h-8 w-8" />,
                        label: "Upload Photo",
                        allowedContent: "PNG, JPG up to 8MB",
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <UploadButton
                      endpoint="imageUploader"
                      onClientUploadComplete={onUploadComplete}
                      onUploadError={onUploadError}
                      appearance={{
                        button: "bg-background text-foreground border border-input hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background inline-flex items-center justify-center whitespace-nowrap",
                        allowedContent: "hidden"
                      }}
                      content={{
                        button({ ready }) {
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
                      className="flex items-center gap-2 h-9 px-4"
                    >
                      <X className="h-4 w-4" />
                      Remove Photo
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
                defaultValue={user?.address || ""}
                className="h-11"
                placeholder="123 Main Street, Apt 4B"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  defaultValue={user?.city || ""}
                  className="h-11"
                  placeholder="New York"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">Zip Code</Label>
                <Input
                  id="postalCode"
                  defaultValue={user?.postalCode || ""}
                  className="h-11"
                  placeholder="90210"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Select defaultValue={user?.country || "Morocco"}>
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
                <Select defaultValue={user?.language || "en"}>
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Time Zone</Label>
                <Select defaultValue={user?.timezone || "Africa/Casablanca"}>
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
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-6 border-t">
            <Button type="button" variant="outline">
              Reset
            </Button>
            <Button type="submit" disabled={isPending} className="min-w-[100px]">
              {isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </CardContent>
    </div>
  )
}
