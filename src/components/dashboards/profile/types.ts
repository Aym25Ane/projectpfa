import type { User, Gender } from "@prisma/client"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

export interface UserProfile extends User {
  _count: {
    userRoles: number
    managedWarehouse?: number
    orders?: number
  }
}

export type ProfileDictionary = SellerDashboardDictionary["profile"]

export interface ProfileFormData {
  // Basic Information
  firstName: string
  lastName: string
  email: string
  phone: string
  secondaryPhone?: string
  whatsappNumber?: string
  
  // Address Information
  address?: string
  city?: string
  postalCode?: string
  country?: string
  
  // Personal Information
  dateOfBirth?: Date
  gender?: Gender
  
  // Banking Information
  bankName?: string
  bankAccountNumber?: string
  bankAccountHolderName?: string
  iban?: string
  
  // Preferences
  language: string
  timezone?: string
  notifications?: any
}

export interface ProfileSection {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  isComplete: boolean
  completionPercentage: number
}

export interface ProfileStats {
  completeness: number
  lastUpdated: Date
  joinedDate: Date
  totalSections: number
  completedSections: number
}
