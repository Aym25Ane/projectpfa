/**
 * Utility functions for PDF generation
 */

import ArabicReshaper from "arabic-reshaper"
import qrcode from "qrcode-generator"

// ============================================================================
// ARABIC TEXT SUPPORT
// ============================================================================

/**
 * Check if a string contains Arabic characters
 */
export function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(
    text
  )
}

/**
 * Process text for proper Arabic rendering in jsPDF:
 * 1. Reshape Arabic characters (proper letter joining forms)
 * 2. Reverse the text (jsPDF renders LTR, Arabic is RTL)
 * 3. Handle mixed Arabic/Latin text segments
 */
export function processArabicText(text: string): string {
  if (!text || !containsArabic(text)) return text

  // Reshape Arabic characters to proper connected forms
  const reshaped = ArabicReshaper.convertArabic(text)

  // Reverse the entire string for RTL display in jsPDF
  // Split by spaces to handle word order
  const words = reshaped.split(" ")
  const reversed = words.reverse().join(" ")

  return reversed
}

/**
 * Generate a QR code as base64 data URL
 */
export function generateQRCode(data: string, size: number = 4): string {
  const qr = qrcode(0, "M")
  qr.addData(data)
  qr.make()
  return qr.createDataURL(size, 0)
}

/**
 * Code128 encoding tables
 */
const CODE128_START_B = 104
const CODE128_STOP = 106

const CODE128_PATTERNS: Record<number, string> = {
  0: "11011001100",
  1: "11001101100",
  2: "11001100110",
  3: "10010011000",
  4: "10010001100",
  5: "10001001100",
  6: "10011001000",
  7: "10011000100",
  8: "10001100100",
  9: "11001001000",
  10: "11001000100",
  11: "11000100100",
  12: "10110011100",
  13: "10011011100",
  14: "10011001110",
  15: "10111001100",
  16: "10011101100",
  17: "10011100110",
  18: "11001110010",
  19: "11001011100",
  20: "11001001110",
  21: "11011100100",
  22: "11001110100",
  23: "11101101110",
  24: "11101001100",
  25: "11100101100",
  26: "11100100110",
  27: "11101100100",
  28: "11100110100",
  29: "11100110010",
  30: "11011011000",
  31: "11011000110",
  32: "11000110110",
  33: "10100011000",
  34: "10001011000",
  35: "10001000110",
  36: "10110001000",
  37: "10001101000",
  38: "10001100010",
  39: "11010001000",
  40: "11000101000",
  41: "11000100010",
  42: "10110111000",
  43: "10110001110",
  44: "10001101110",
  45: "10111011000",
  46: "10111000110",
  47: "10001110110",
  48: "11101110110",
  49: "11010001110",
  50: "11000101110",
  51: "11011101000",
  52: "11011100010",
  53: "11011101110",
  54: "11101011000",
  55: "11101000110",
  56: "11100010110",
  57: "11101101000",
  58: "11101100010",
  59: "11100011010",
  60: "11101111010",
  61: "11001000010",
  62: "11110001010",
  63: "10100110000",
  64: "10100001100",
  65: "10010110000",
  66: "10010000110",
  67: "10000101100",
  68: "10000100110",
  69: "10110010000",
  70: "10110000100",
  71: "10011010000",
  72: "10011000010",
  73: "10000110100",
  74: "10000110010",
  75: "11000010010",
  76: "11001010000",
  77: "11110111010",
  78: "11000010100",
  79: "10001111010",
  80: "10100111100",
  81: "10010111100",
  82: "10010011110",
  83: "10111100100",
  84: "10011110100",
  85: "10011110010",
  86: "11110100100",
  87: "11110010100",
  88: "11110010010",
  89: "11011011110",
  90: "11011110110",
  91: "11110110110",
  92: "10101111000",
  93: "10100011110",
  94: "10001011110",
  95: "10111101000",
  96: "10111100010",
  97: "11110101000",
  98: "11110100010",
  99: "10111011110",
  100: "10111101110",
  101: "11101011110",
  102: "11110101110",
  103: "11010000100", // Start A
  104: "11010010000", // Start B
  105: "11010011100", // Start C
  106: "1100011101011", // Stop
}

/**
 * Convert a character to Code128 B value
 */
function charToCode128B(char: string): number {
  const code = char.charCodeAt(0)
  if (code >= 32 && code <= 126) {
    return code - 32
  }
  return 0 // Default to space
}

/**
 * Generate Code128 barcode pattern
 */
function generateCode128Pattern(data: string): string {
  const values: number[] = [CODE128_START_B]

  // Convert characters to values
  for (const char of data) {
    values.push(charToCode128B(char))
  }

  // Calculate checksum
  let checksum = values[0]
  for (let i = 1; i < values.length; i++) {
    checksum += values[i] * i
  }
  checksum = checksum % 103
  values.push(checksum)
  values.push(CODE128_STOP)

  // Convert to pattern
  let pattern = ""
  for (const value of values) {
    pattern += CODE128_PATTERNS[value] || ""
  }

  return pattern
}

/**
 * Generate a barcode as base64 PNG data URL using canvas-like approach
 * Creates a simple SVG and converts to data URL
 * Note: For jsPDF, use drawBarcode() function instead which draws directly
 */
export function generateBarcode(
  data: string,
  width: number = 200,
  height: number = 50
): string {
  const pattern = generateCode128Pattern(data)
  const barWidth = width / pattern.length

  // Create SVG
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  svg += `<rect width="100%" height="100%" fill="white"/>`

  let x = 0
  for (const bit of pattern) {
    if (bit === "1") {
      svg += `<rect x="${x}" y="0" width="${barWidth}" height="${height}" fill="black"/>`
    }
    x += barWidth
  }

  svg += "</svg>"

  // Convert SVG to data URL
  const base64 = Buffer.from(svg).toString("base64")
  return `data:image/svg+xml;base64,${base64}`
}

/**
 * Get the barcode pattern for drawing directly on jsPDF
 * Returns pattern string of 0s and 1s
 */
export function getBarcodePattern(data: string): string {
  return generateCode128Pattern(data)
}

/**
 * Format date for display on documents
 */
export function formatDocumentDate(date: Date): string {
  return date.toLocaleDateString("fr-FR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

/**
 * Format price for display on documents
 * Shows whole number if no decimals, otherwise shows 2 decimal places
 */
export function formatDocumentPrice(amount: number): string {
  if (Number.isInteger(amount)) {
    return `${amount} DH`
  }
  return `${amount.toFixed(2)} DH`
}

/**
 * Calculate check digit for Code128 barcode
 */
export function calculateCode128CheckDigit(data: string): number {
  let sum = 104 // Start code B
  for (let i = 0; i < data.length; i++) {
    const charCode = data.charCodeAt(i) - 32
    sum += charCode * (i + 1)
  }
  return sum % 103
}

/**
 * Truncate text to fit within a certain width
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength - 3) + "..."
}

/**
 * Split text into multiple lines based on max width
 */
export function wrapText(text: string, maxCharsPerLine: number): string[] {
  const words = text.split(" ")
  const lines: string[] = []
  let currentLine = ""

  for (const word of words) {
    if ((currentLine + " " + word).trim().length <= maxCharsPerLine) {
      currentLine = (currentLine + " " + word).trim()
    } else {
      if (currentLine) lines.push(currentLine)
      currentLine = word
    }
  }
  if (currentLine) lines.push(currentLine)

  return lines
}
