export interface SettingsSection {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}

export interface SettingsNavItem {
  id: string
  title: string
  href: string
}

// Form types for different settings sections
export interface GeneralSettingsFormData {
  firstName: string
  lastName: string
  email: string
  phone: string
  image?: string
  address?: string
  city?: string
  postalCode?: string
  country?: string
  language: string
  timezone?: string
}

export interface SecuritySettingsFormData {
  currentPassword: string
  newPassword: string
  confirmPassword: string
  isTwoFactorEnabled: boolean
}

export interface BankingSettingsFormData {
  bankName?: string
  bankAccountNumber?: string
  bankAccountHolderName?: string
  iban?: string
}

export interface NotificationSettingsFormData {
  emailNotifications: boolean
  smsNotifications: boolean
  orderUpdates: boolean
  promotionalEmails: boolean
  systemAlerts: boolean
  weeklyReports: boolean
}
