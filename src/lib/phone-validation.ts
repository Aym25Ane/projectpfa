export const MOROCCAN_PHONE_REGEX = /^0\d{9}$/

export function isValidMoroccanPhone(phone: string): boolean {
  return MOROCCAN_PHONE_REGEX.test(phone.trim())
}
