/**
 * Internal Delivery PDF Generator
 *
 * Generates PDFs for internal deliveries:
 * 1. BL (Bon de Livraison) - Standard delivery note
 * 2. Labels 10x10cm - Individual parcel labels
 * 3. Labels A4 - Multiple labels on A4 sheets
 *
 * Branding: Maroc Affiliate
 * Color Scheme: Deep burgundy/red (#8B0000, #C41E3A)
 */

import fs from "node:fs"
import path from "node:path"

import jsPDF from "jspdf"

import {
  containsArabic,
  formatDocumentDate,
  formatDocumentPrice,
  generateQRCode,
  getBarcodePattern,
  processArabicText,
  truncateText,
} from "./utils"

// ============================================================================
// TYPES
// ============================================================================

export interface CompanyInfo {
  name: string
  address: string
  phone: string
  email?: string
  website?: string
}

export interface WarehouseInfo {
  id: number
  name: string
  city: string
  address?: string
}

export interface InternalParcelData {
  deliveryNumber: string
  recipientName: string
  recipientPhone: string
  recipientCity: string
  recipientAddress: string
  codAmount: number
  orderNumber: string
  articles?: string // Product description
  sellerName?: string
  sellerPhone?: string
  storeName?: string // Store name (preferred over sellerName for display)
}

export interface InternalBLData {
  blReference: string
  date: Date
  warehouse: WarehouseInfo
  client: {
    name: string
    phone: string
  }
  parcels: InternalParcelData[]
  totalCodAmount: number
}

// ============================================================================
// BRANDING CONFIGURATION
// ============================================================================

const BRAND = {
  name: "MAROC AFFILIATE",
  tagline: "Votre partenaire de livraison de confiance",
  slogan: "La confiance en livraison",
  phone: "06 00 00 00 00",
  email: "contact@marocaffiliate.com",
  website: "www.marocaffiliate.com",
}

const BRAND_LOGO_DATA_URL = (() => {
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "logo.png")
    const logoBuffer = fs.readFileSync(logoPath)
    return `data:image/png;base64,${logoBuffer.toString("base64")}`
  } catch {
    return null
  }
})()

// Load Arabic font data for jsPDF embedding
const ARABIC_FONT_DATA = (() => {
  try {
    const fontPath = path.join(
      process.cwd(),
      "fonts",
      "NotoNaskhArabic-Regular.ttf"
    )
    const fontBuffer = fs.readFileSync(fontPath)
    return fontBuffer.toString("base64")
  } catch {
    console.warn("[PDF] Could not load Arabic font")
    return null
  }
})()

/**
 * Register Arabic font with a jsPDF instance
 */
function registerArabicFont(doc: jsPDF): void {
  if (!ARABIC_FONT_DATA) return

  const fontName = "NotoNaskhArabic"
  doc.addFileToVFS(`${fontName}.ttf`, ARABIC_FONT_DATA)
  doc.addFont(`${fontName}.ttf`, fontName, "normal")
  doc.addFont(`${fontName}.ttf`, fontName, "bold")
}

/**
 * Set font with Arabic support - uses Arabic font when text contains Arabic chars
 */
function setFontWithArabicSupport(
  doc: jsPDF,
  text: string,
  style: "normal" | "bold" = "normal"
): void {
  if (containsArabic(text) && ARABIC_FONT_DATA) {
    doc.setFont("NotoNaskhArabic", style)
  } else {
    doc.setFont("helvetica", style)
  }
}

/**
 * Draw text with Arabic support - processes Arabic text and sets correct font
 */
function drawText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  options?: { align?: "left" | "center" | "right"; maxWidth?: number }
): void {
  const processed = processArabicText(text)
  setFontWithArabicSupport(doc, text, "normal")
  doc.text(processed, x, y, options)
}

/**
 * Draw bold text with Arabic support
 */
function drawBoldText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  options?: { align?: "left" | "center" | "right"; maxWidth?: number }
): void {
  const processed = processArabicText(text)
  setFontWithArabicSupport(doc, text, "bold")
  doc.text(processed, x, y, options)
}

/**
 * Get the display name for the sender (store name preferred, fallback to seller name)
 */
function getSenderDisplayName(parcel: InternalParcelData): string {
  return parcel.storeName || parcel.sellerName || "Maroc Affiliate"
}

// Color palette - optimized for B&W thermal printing
// Use high contrast: black, dark gray, white only
const COLORS = {
  primary: { r: 0, g: 0, b: 0 }, // Black (for borders, headers)
  accent: { r: 0, g: 0, b: 0 }, // Black (was red - not visible on B&W)
  lightBg: { r: 240, g: 240, b: 240 }, // Light gray for subtle backgrounds
  white: { r: 255, g: 255, b: 255 },
  black: { r: 0, g: 0, b: 0 },
  gray: { r: 80, g: 80, b: 80 },
  lightGray: { r: 230, g: 230, b: 230 },
  darkGray: { r: 40, g: 40, b: 40 }, // For filled sections
}

/**
 * Two-column layout type (Ozone-style)
 * Left column: Zone + Expediteur + Destinataire (with comments)
 * Right column: City/Centre + QR + Info boxes
 */
type ComputedLabelLayout = {
  width: number
  height: number
  margin: number
  gutter: number
  leftColWidth: number
  rightColWidth: number
  leftX: number
  rightX: number
  headerY: number
  headerH: number
  bodyY: number // Where body starts after header
  // Right column elements
  qrSize: number
  // Body content heights
  recipientBoxY: number
  recipientBoxH: number
  // Barcode section
  barcodeY: number
  barcodeH: number
  trackingY: number
  // Footer
  footerY: number
  footerH: number
  // Comment data
  commentLabel: string
  commentLabelW: number
  commentLines: string[]
  addressLines: string[]
}

function wrapTextToWidth(
  measureDoc: jsPDF,
  text: string,
  maxWidthMm: number
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (!cleaned) return []

  const words = cleaned.split(" ")
  const lines: string[] = []
  let current = ""

  const pushCurrent = () => {
    if (current.trim()) lines.push(current.trim())
    current = ""
  }

  const splitLongWord = (word: string): string[] => {
    const parts: string[] = []
    let buffer = ""
    for (const ch of word) {
      const candidate = buffer + ch
      if (measureDoc.getTextWidth(candidate) <= maxWidthMm) {
        buffer = candidate
      } else {
        if (buffer) parts.push(buffer)
        buffer = ch
      }
    }
    if (buffer) parts.push(buffer)
    return parts
  }

  for (const originalWord of words) {
    const wordParts =
      measureDoc.getTextWidth(originalWord) <= maxWidthMm
        ? [originalWord]
        : splitLongWord(originalWord)

    for (const word of wordParts) {
      const candidate = current ? `${current} ${word}` : word
      if (measureDoc.getTextWidth(candidate) <= maxWidthMm) {
        current = candidate
      } else {
        pushCurrent()
        current = word
      }
    }
  }

  pushCurrent()
  return lines
}

function computeSingleLabelLayout(
  measureDoc: jsPDF,
  parcel: InternalParcelData
): ComputedLabelLayout {
  const width = 100
  const minHeight = 100

  // Small margin on left/right edges only (1mm)
  const edgeMargin = 1
  const margin = 0
  const gutter = 1.5 // Gap between left and right columns
  const sectionGap = 1.5 // Gap between sections vertically

  // 68/32 split columns with edge margins
  const usableWidth = width - edgeMargin * 2
  const leftColWidth = usableWidth * 0.68
  const rightColWidth = usableWidth * 0.32 - gutter
  const leftX = edgeMargin
  const rightX = edgeMargin + leftColWidth + gutter

  // Header
  const headerY = 0
  const headerH = 12
  const bodyY = headerY + headerH + sectionGap

  // Right column layout (from top to bottom)
  const qrSize = 22

  // Left column elements heights - BIGGER text sizes
  const zoneH = 10
  const senderH = 12
  const lineStep = 4.0 // Increased from 3.2
  const commentLineStep = 3.2 // Increased from 2.8

  // Calculate comment lines with width-based wrapping
  const innerPadding = 2
  const contentWidth = leftColWidth - innerPadding * 2

  const commentLabel = "Commentaire:"
  measureDoc.setFont("helvetica", "bold")
  measureDoc.setFontSize(6) // Increased from 4.6
  const commentLabelW = measureDoc.getTextWidth(commentLabel)

  measureDoc.setFont("helvetica", "normal")
  measureDoc.setFontSize(6) // Increased from 4.6
  const articles = parcel.articles || ""
  const firstLineMax = Math.max(10, contentWidth - (commentLabelW + 2))
  const restLineMax = Math.max(10, contentWidth)

  const commentLines = (() => {
    if (!articles) return []
    const lines: string[] = []
    const words = articles.replace(/\s+/g, " ").trim().split(" ")
    let current = ""
    let lineIndex = 0

    const maxWidthForLine = (idx: number) =>
      idx === 0 ? firstLineMax : restLineMax

    for (const w of words) {
      const maxW = maxWidthForLine(lineIndex)
      const candidate = current ? `${current} ${w}` : w

      if (measureDoc.getTextWidth(candidate) <= maxW) {
        current = candidate
        continue
      }

      if (current) {
        lines.push(current)
        lineIndex += 1
        current = ""
      }

      if (measureDoc.getTextWidth(w) > maxW) {
        const parts = wrapTextToWidth(measureDoc, w, maxW)
        for (const part of parts) {
          if (current) {
            lines.push(current)
            lineIndex += 1
            current = ""
          }
          lines.push(part)
          lineIndex += 1
        }
      } else {
        current = w
      }
    }
    if (current) lines.push(current)
    return lines
  })()

  const commentLinesCount = commentLines.length

  // Calculate address wrapping
  const labelColW = 18
  const addressMaxWidth = Math.max(10, contentWidth - labelColW)
  if (containsArabic(parcel.recipientAddress || "") && ARABIC_FONT_DATA) {
    measureDoc.setFont("NotoNaskhArabic", "normal")
  } else {
    measureDoc.setFont("helvetica", "normal")
  }
  measureDoc.setFontSize(6.5)
  const addressLines = parcel.recipientAddress
    ? wrapTextToWidth(measureDoc, parcel.recipientAddress, addressMaxWidth)
    : [""]
  const addressExtraLines = Math.max(0, addressLines.length - 1)

  // Recipient box height calculation
  const baseInfoHeight = 5 + lineStep * 4 + addressExtraLines * lineStep // Destinataire + Tel + Ville + Adr (multi-line)
  const sepGap = 3
  const commentAreaHeight =
    commentLinesCount > 0 ? commentLinesCount * commentLineStep : 0
  const natureLineHeight = 5
  const padding = 3

  let recipientBoxH =
    baseInfoHeight + sepGap + commentAreaHeight + natureLineHeight + padding
  recipientBoxH = Math.max(recipientBoxH, 34) // Minimum height

  const recipientBoxY = bodyY + zoneH + sectionGap + senderH + sectionGap

  // Barcode section
  const barcodeH = 10 // Increased from 8
  const trackingGap = 2
  const barcodeY = recipientBoxY + recipientBoxH + sectionGap
  const trackingY = barcodeY + barcodeH + trackingGap

  // Footer
  const footerH = 5
  const footerY = trackingY + 3

  let height = footerY + footerH

  // Ensure minimum height
  if (height < minHeight) {
    const extra = minHeight - height
    recipientBoxH += extra
    height = minHeight
  }

  return {
    width,
    height,
    margin,
    gutter,
    leftColWidth,
    rightColWidth,
    leftX,
    rightX,
    headerY,
    headerH,
    bodyY,
    qrSize,
    recipientBoxY,
    recipientBoxH:
      recipientBoxH + (height > minHeight ? 0 : minHeight - height),
    barcodeY: recipientBoxY + recipientBoxH + 2,
    barcodeH,
    trackingY: recipientBoxY + recipientBoxH + 2 + barcodeH + trackingGap,
    footerY: height - footerH,
    footerH,
    commentLabel,
    commentLabelW,
    commentLines,
    addressLines,
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Draw a Code128 barcode directly on the PDF
 */
function drawBarcode(
  doc: jsPDF,
  data: string,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  const pattern = getBarcodePattern(data)
  const barWidth = width / pattern.length

  doc.setFillColor(0, 0, 0)

  let currentX = x
  for (const bit of pattern) {
    if (bit === "1") {
      doc.rect(currentX, y, barWidth, height, "F")
    }
    currentX += barWidth
  }
}

// ============================================================================
// BL PDF GENERATOR (Standard Delivery Note)
// ============================================================================

/**
 * Generate a Bon de Livraison (BL) PDF
 */
export function generateInternalBLPdf(data: InternalBLData): ArrayBuffer {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 15

  // ========== HEADER BANNER ==========
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(0, 0, pageWidth, 25, "F")

  // Brand name
  doc.setFontSize(22)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(BRAND.name, margin, 16)

  // Tagline
  doc.setFontSize(8)
  doc.setFont("helvetica", "normal")
  doc.text("Livraison Interne", pageWidth - margin, 12, { align: "right" })
  doc.text(data.warehouse.city.toUpperCase(), pageWidth - margin, 18, {
    align: "right",
  })

  // ========== WAREHOUSE & BL INFO ==========
  const infoY = 32

  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Entrepot: " + data.warehouse.name, margin, infoY)

  doc.setFontSize(14)
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text("BL: " + data.blReference, pageWidth - margin, infoY, {
    align: "right",
  })

  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")
  doc.setTextColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b)
  doc.text("Ville: " + data.warehouse.city, margin, infoY + 6)
  doc.text(
    "Date: " + formatDocumentDate(data.date),
    pageWidth - margin,
    infoY + 6,
    { align: "right" }
  )

  // ========== SEPARATOR LINE ==========
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.setLineWidth(0.5)
  doc.line(margin, infoY + 10, pageWidth - margin, infoY + 10)

  // ========== PARCEL TABLE ==========
  const tableY = infoY + 18
  const tableWidth = pageWidth - margin * 2

  // Table header
  const colWidths = [12, 50, 40, 40, 35] // N°, Code, Téléphone, Ville, CRBT
  const headers = ["N", "Code Envoi", "Telephone", "Ville", "CRBT (DH)"]

  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(margin, tableY, tableWidth, 10, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)

  let x = margin + 2
  headers.forEach((header, i) => {
    doc.text(header, x, tableY + 7)
    x += colWidths[i]
  })

  // Table rows
  doc.setFont("helvetica", "normal")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  let rowY = tableY + 10

  data.parcels.forEach((parcel, index) => {
    const rowHeight = 10

    // Alternating row background
    if (index % 2 === 0) {
      doc.setFillColor(
        COLORS.lightGray.r,
        COLORS.lightGray.g,
        COLORS.lightGray.b
      )
      doc.rect(margin, rowY, tableWidth, rowHeight, "F")
    }

    doc.setDrawColor(200, 200, 200)
    doc.rect(margin, rowY, tableWidth, rowHeight)

    x = margin + 2
    const rowData = [
      String(index + 1),
      truncateText(parcel.deliveryNumber, 22),
      parcel.recipientPhone,
      truncateText(parcel.recipientCity, 18),
      formatDocumentPrice(parcel.codAmount),
    ]

    doc.setFontSize(9)
    rowData.forEach((text, i) => {
      doc.text(text, x, rowY + 6.5)
      x += colWidths[i]
    })

    rowY += rowHeight
  })

  // Total row
  doc.setFillColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(margin, rowY, tableWidth, 10, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)

  const totalLabelX = margin + colWidths[0] + colWidths[1] + colWidths[2]
  doc.text("TOTAL:", totalLabelX, rowY + 7)
  doc.text(
    formatDocumentPrice(data.totalCodAmount) + " DH",
    totalLabelX + colWidths[3],
    rowY + 7
  )
  doc.text(data.parcels.length + " colis", margin + 2, rowY + 7)

  // ========== SIGNATURE SECTION ==========
  const signatureY = rowY + 25

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Signature Client:", margin, signatureY)
  doc.text("Signature Livreur:", pageWidth / 2 + 10, signatureY)

  // Signature boxes
  doc.setDrawColor(COLORS.gray.r, COLORS.gray.g, COLORS.gray.b)
  doc.setLineWidth(0.3)
  doc.rect(margin, signatureY + 5, 70, 25)
  doc.rect(pageWidth / 2 + 10, signatureY + 5, 70, 25)

  // ========== FOOTER ==========
  const footerY = doc.internal.pageSize.getHeight() - 15
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(0, footerY - 5, pageWidth, 20, "F")

  doc.setFontSize(9)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(BRAND.name + " - " + BRAND.tagline, pageWidth / 2, footerY + 3, {
    align: "center",
  })

  return doc.output("arraybuffer")
}

// ============================================================================
// 10x10cm LABEL PDF GENERATOR
// ============================================================================

/**
 * Generate individual 10x10cm labels for each parcel
 * Professional design matching Ozone Express quality
 */
export function generateInternalLabelsPdf(
  parcels: InternalParcelData[],
  warehouse: WarehouseInfo,
  blReference: string
): ArrayBuffer {
  if (parcels.length === 0) {
    const emptyDoc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [100, 100],
    })
    return emptyDoc.output("arraybuffer")
  }

  const measureDoc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [100, 100],
  })

  const firstLayout = computeSingleLabelLayout(measureDoc, parcels[0])
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [firstLayout.width, firstLayout.height],
  })

  // Register Arabic font for proper Arabic text rendering
  registerArabicFont(doc)
  registerArabicFont(measureDoc)

  parcels.forEach((parcel, index) => {
    const layout = computeSingleLabelLayout(measureDoc, parcel)
    if (index > 0) {
      doc.addPage([layout.width, layout.height])
    }

    generateSingleLabel(doc, parcel, warehouse, blReference, layout)
  })

  return doc.output("arraybuffer")
}

/**
 * Generate a single professional 10x10cm label
 * Two-column layout with Maroc Affiliate branding
 * Optimized for B&W thermal printing with Arabic text support
 * Left: Zone + Store/Sender + Destinataire (with comments)
 * Right: City/Centre + QR + Info boxes
 */
function generateSingleLabel(
  doc: jsPDF,
  parcel: InternalParcelData,
  warehouse: WarehouseInfo,
  blReference: string,
  layout: ComputedLabelLayout,
  offsetX: number = 0,
  offsetY: number = 0
): void {
  const {
    width,
    leftColWidth,
    rightColWidth,
    headerY,
    headerH,
    bodyY,
    recipientBoxY,
    recipientBoxH,
    barcodeY,
    barcodeH,
    trackingY,
    footerY,
    footerH,
    commentLabel,
    commentLabelW,
    commentLines,
    addressLines,
  } = layout

  // All coordinates are offset by (offsetX, offsetY) for A4 placement
  const ox = offsetX
  const oy = offsetY

  const edgeMargin = 1
  const sectionGap = 1.5
  const gutter = 1.5
  const actualLeftX = ox + edgeMargin
  const actualRightX = ox + edgeMargin + leftColWidth + gutter

  // ========== HEADER BANNER (B&W optimized) ==========
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.rect(ox, oy + headerY, width, headerH, "F")
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.3)
  doc.rect(ox, oy + headerY, width, headerH)

  if (BRAND_LOGO_DATA_URL) {
    doc.addImage(BRAND_LOGO_DATA_URL, "PNG", ox + 3, oy + headerY + 1, 34, 10)
  } else {
    doc.setFontSize(14)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
    doc.text("MAROC AFFILIATE", ox + 6, oy + headerY + 8)
  }

  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("Livraison Interne", ox + width - 4, oy + headerY + 5, {
    align: "right",
  })
  doc.setFontSize(5.5)
  doc.setFont("helvetica", "normal")
  doc.text(BRAND.slogan, ox + width - 4, oy + headerY + 9.5, { align: "right" })

  // ========== ZONE ROW (55/45 split) ==========
  const zoneH = 10
  const zoneFullWidth = width - edgeMargin * 2
  const zoneLeftW = zoneFullWidth * 0.55
  const zoneRightW = zoneFullWidth * 0.45

  // BL reference box - BLACK solid background
  doc.setFillColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.rect(ox + edgeMargin, oy + bodyY, zoneLeftW, zoneH, "F")
  doc.setFontSize(7) // Smaller to fit long BL references
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(blReference, ox + edgeMargin + zoneLeftW / 2, oy + bodyY + 7, {
    align: "center",
  })

  // City box - thick black border, white background
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.rect(ox + edgeMargin + zoneLeftW, oy + bodyY, zoneRightW, zoneH, "F")
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.5)
  doc.rect(ox + edgeMargin + zoneLeftW, oy + bodyY, zoneRightW, zoneH)
  doc.setFontSize(13)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(
    truncateText(parcel.recipientCity.toUpperCase(), 12),
    ox + edgeMargin + zoneLeftW + zoneRightW / 2,
    oy + bodyY + 7,
    { align: "center" }
  )

  // ========== TWO-COLUMN BODY LAYOUT ==========
  const columnsY = oy + bodyY + zoneH + sectionGap
  const senderH = 12

  // ===== LEFT COLUMN (68%) =====
  const senderY = columnsY
  const senderDisplayName = getSenderDisplayName(parcel)
  doc.setFillColor(COLORS.lightGray.r, COLORS.lightGray.g, COLORS.lightGray.b)
  doc.rect(actualLeftX, senderY, leftColWidth, senderH, "F")
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.3)
  doc.rect(actualLeftX, senderY, leftColWidth, senderH)

  const labelColW = 18

  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Magasin:", actualLeftX + 2, senderY + 4)
  doc.setFont("helvetica", "normal")
  drawText(
    doc,
    truncateText(senderDisplayName, 22),
    actualLeftX + labelColW,
    senderY + 4
  )

  doc.setFontSize(6.5)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setFont("helvetica", "normal")
  doc.text("Tel:", actualLeftX + 2, senderY + 7.5)
  doc.text(
    parcel.sellerPhone || BRAND.phone,
    actualLeftX + labelColW,
    senderY + 7.5
  )
  doc.text("Date:", actualLeftX + 2, senderY + 10.5)
  doc.text(
    formatDocumentDate(new Date()),
    actualLeftX + labelColW,
    senderY + 10.5
  )

  // Destinataire box
  const recipientBoxYAbs = oy + recipientBoxY
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.4)
  doc.rect(actualLeftX, recipientBoxYAbs, leftColWidth, recipientBoxH)

  const innerX = actualLeftX + 2
  const lineStep = 4.0
  let currentY = recipientBoxYAbs + 4.5

  doc.setFont("helvetica", "bold")
  doc.setFontSize(7)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Destinataire:", innerX, currentY)
  doc.setFontSize(7)
  drawBoldText(
    doc,
    truncateText(parcel.recipientName, 24),
    innerX + labelColW,
    currentY
  )

  currentY += lineStep
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  const phoneFormatted = parcel.recipientPhone.replace(/(\d{2})(?=\d)/g, "$1-")
  doc.text("Tel:", innerX, currentY)
  doc.setFont("helvetica", "normal")
  doc.text(phoneFormatted, innerX + labelColW, currentY)

  currentY += lineStep
  doc.setFont("helvetica", "bold")
  doc.text("Ville:", innerX, currentY)
  doc.setFont("helvetica", "normal")
  doc.text(parcel.recipientCity, innerX + labelColW, currentY)

  currentY += lineStep
  doc.setFont("helvetica", "bold")
  doc.text("Adr:", innerX, currentY)
  doc.setFontSize(6.5)
  doc.setFont("helvetica", "normal")
  for (let i = 0; i < addressLines.length; i++) {
    drawText(doc, addressLines[i], innerX + labelColW, currentY + i * lineStep)
  }
  if (addressLines.length > 1) {
    currentY += (addressLines.length - 1) * lineStep
  }

  // Separator line
  currentY += 2.5
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.15)
  doc.line(innerX, currentY, actualLeftX + leftColWidth - 2, currentY)

  // Comments section
  currentY += 3
  doc.setFont("helvetica", "bold")
  doc.setFontSize(6)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(commentLabel, innerX, currentY)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(5.5)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  const commentLineStep = 3.2
  const maxCommentLines = Math.min(commentLines.length, 5)
  for (let idx = 0; idx < maxCommentLines; idx++) {
    const y = currentY + idx * commentLineStep
    const x = idx === 0 ? innerX + commentLabelW + 2 : innerX
    doc.text(truncateText(commentLines[idx], 50), x, y)
  }
  if (commentLines.length > maxCommentLines) {
    const y = currentY + maxCommentLines * commentLineStep
    doc.text("...", innerX, y)
  }

  // Nature line
  const natureY = recipientBoxYAbs + recipientBoxH - 3.5
  doc.setFontSize(6)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Nature:", innerX, natureY)
  doc.setFont("helvetica", "normal")
  doc.text("Commande " + parcel.orderNumber, innerX + 12, natureY)

  // ===== RIGHT COLUMN (32%) =====
  const rightColActualWidth = rightColWidth

  const actualQrSize = Math.min(rightColActualWidth - 4, 20)
  const qrBoxY = columnsY
  const qrBoxH = actualQrSize + 4

  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.3)
  doc.rect(actualRightX, qrBoxY, rightColActualWidth, qrBoxH)

  const qrX = actualRightX + (rightColActualWidth - actualQrSize) / 2
  const qrY = qrBoxY + 2
  const qrDataUrl = generateQRCode(parcel.deliveryNumber, 2)
  doc.addImage(qrDataUrl, "PNG", qrX, qrY, actualQrSize, actualQrSize)

  // Info boxes below QR
  const infoY = qrBoxY + qrBoxH + 1
  const infoBoxH = 5.5
  const infoGap = 1

  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setLineWidth(0.3)
  doc.rect(actualRightX, infoY, rightColActualWidth, infoBoxH)
  doc.setFontSize(5.5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(
    "Peut ouvrir le colis",
    actualRightX + rightColActualWidth / 2,
    infoY + 3.5,
    { align: "center" }
  )

  const domicileY = infoY + infoBoxH + infoGap
  doc.setFillColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.rect(actualRightX, domicileY, rightColActualWidth, infoBoxH, "F")
  doc.setFontSize(6.5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(
    "A domicile",
    actualRightX + rightColActualWidth / 2,
    domicileY + 3.5,
    { align: "center" }
  )

  const crbtY = domicileY + infoBoxH + infoGap
  const crbtH = 10
  doc.setFillColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.rect(actualRightX, crbtY, rightColActualWidth, crbtH, "F")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(5)
  doc.text(
    "CRBT: C/Espece",
    actualRightX + rightColActualWidth / 2,
    crbtY + 3,
    { align: "center" }
  )
  doc.setFontSize(11)
  doc.text(
    formatDocumentPrice(parcel.codAmount),
    actualRightX + rightColActualWidth / 2,
    crbtY + 8,
    { align: "center" }
  )

  // ========== BARCODE SECTION ==========
  drawBarcode(
    doc,
    parcel.deliveryNumber,
    ox + 15,
    oy + barcodeY,
    width - 30,
    barcodeH
  )

  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(parcel.deliveryNumber, ox + width / 2, oy + trackingY, {
    align: "center",
  })

  // ========== FOOTER BANNER (BLACK) ==========
  doc.setFillColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.rect(ox, oy + footerY, width, footerH, "F")

  doc.setFontSize(5.5)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(
    "MAROC AFFILIATE - " + BRAND.slogan,
    ox + width / 2,
    oy + footerY + 3.5,
    {
      align: "center",
    }
  )
}

// ============================================================================
// A4 LABELS PDF GENERATOR (4 labels per page)
// ============================================================================

/**
 * Generate A4 pages with multiple labels (4 per page, 2x2 grid)
 * Reuses the same 10x10cm label layout for consistency
 */
export function generateInternalLabelsA4Pdf(
  parcels: InternalParcelData[],
  warehouse: WarehouseInfo,
  blReference: string
): ArrayBuffer {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  })

  // Register Arabic font for proper Arabic text rendering
  registerArabicFont(doc)

  // Measurement doc for layout computation
  const measureDoc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [100, 100],
  })
  registerArabicFont(measureDoc)

  const pageWidth = 210
  const pageHeight = 297
  const labelWidth = 100
  const labelHeight = 100
  const marginX = (pageWidth - labelWidth * 2) / 3
  const marginY = (pageHeight - labelHeight * 2) / 3

  const positions = [
    { x: marginX, y: marginY }, // Top left
    { x: marginX * 2 + labelWidth, y: marginY }, // Top right
    { x: marginX, y: marginY * 2 + labelHeight }, // Bottom left
    { x: marginX * 2 + labelWidth, y: marginY * 2 + labelHeight }, // Bottom right
  ]

  parcels.forEach((parcel, index) => {
    const pageIndex = Math.floor(index / 4)
    const posIndex = index % 4

    if (pageIndex > 0 && posIndex === 0) {
      doc.addPage()
    }

    const pos = positions[posIndex]

    // Use the same layout computation as 10x10 labels
    const layout = computeSingleLabelLayout(measureDoc, parcel)

    // Draw a thin border around the label area for cutting guides
    doc.setDrawColor(200, 200, 200)
    doc.setLineWidth(0.2)
    doc.rect(pos.x, pos.y, layout.width, layout.height)

    // Render the exact same label with offset
    generateSingleLabel(
      doc,
      parcel,
      warehouse,
      blReference,
      layout,
      pos.x,
      pos.y
    )
  })

  return doc.output("arraybuffer")
}
