export const MOROCCAN_PHONE_REGEX = /^0\d{9}$/

export function isValidMoroccanPhone(phone: string): boolean {
  return MOROCCAN_PHONE_REGEX.test(phone.trim())
}

export function getMoroccanPhoneValidationMessage(): string {
  return "Phone number must be a valid Moroccan number starting with 0 and exactly 10 digits"
}
