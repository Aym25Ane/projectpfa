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

import jsPDF from "jspdf"
import fs from "node:fs"
import path from "node:path"

import {
  formatDocumentDate,
  formatDocumentPrice,
  generateQRCode,
  getBarcodePattern,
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

// Color palette (Burgundy/Red theme like Ozone Express)
const COLORS = {
  // Brand colors: green + red
  primary: { r: 11, g: 122, b: 48 }, // Green
  accent: { r: 196, g: 30, b: 58 }, // Red
  lightBg: { r: 238, g: 250, b: 241 }, // Very light green background
  white: { r: 255, g: 255, b: 255 },
  black: { r: 0, g: 0, b: 0 },
  gray: { r: 100, g: 100, b: 100 },
  lightGray: { r: 240, g: 240, b: 240 },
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
  const gutter = 1 // Gap between left and right columns
  const sectionGap = 1.5 // Gap between sections vertically

  // 70/30 split columns with edge margins
  const usableWidth = width - edgeMargin * 2
  const leftColWidth = usableWidth * 0.7
  const rightColWidth = usableWidth * 0.3 - gutter
  const leftX = edgeMargin
  const rightX = edgeMargin + leftColWidth + gutter

  // Header (bigger)
  const headerY = 0
  const headerH = 12
  const bodyY = headerY + headerH + sectionGap

  // Right column layout (from top to bottom)
  const qrSize = 20

  // Left column elements heights
  const zoneH = 9
  const senderH = 11
  const lineStep = 3.2
  const commentLineStep = 2.8

  // Calculate comment lines with width-based wrapping
  const innerPadding = 2
  const contentWidth = leftColWidth - innerPadding * 2

  const commentLabel = "Commentaire:"
  measureDoc.setFont("helvetica", "bold")
  measureDoc.setFontSize(4.6)
  const commentLabelW = measureDoc.getTextWidth(commentLabel)

  measureDoc.setFont("helvetica", "normal")
  measureDoc.setFontSize(4.6)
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

  // Recipient box height calculation
  // Content: Destinataire label + 4 info lines + separator + comment label + comment lines + nature line
  const baseInfoHeight = 4 + lineStep * 4 // Destinataire + Tel + Ville + Adr + buffer
  const sepGap = 3
  const commentAreaHeight =
    commentLinesCount > 0 ? commentLinesCount * commentLineStep : 0
  const natureLineHeight = 5
  const padding = 3

  let recipientBoxH =
    baseInfoHeight + sepGap + commentAreaHeight + natureLineHeight + padding
  recipientBoxH = Math.max(recipientBoxH, 32) // Minimum height

  const recipientBoxY = bodyY + zoneH + sectionGap + senderH + sectionGap

  // Barcode section (smaller, closer to footer)
  const barcodeH = 8
  const trackingGap = 2
  const barcodeY = recipientBoxY + recipientBoxH + sectionGap
  const trackingY = barcodeY + barcodeH + trackingGap

  // Footer
  const footerH = 5
  const footerY = trackingY + 2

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
 * Two-column layout (Ozone-style) with Maroc Affiliate branding
 * Left: Zone + Expediteur + Destinataire (with comments)
 * Right: City/Centre + QR + Info boxes
 */
function generateSingleLabel(
  doc: jsPDF,
  parcel: InternalParcelData,
  warehouse: WarehouseInfo,
  _blReference: string,
  layout: ComputedLabelLayout
): void {
  const {
    width,
    margin: _margin,
    gutter: _gutter,
    leftColWidth,
    rightColWidth,
    leftX: _leftX,
    rightX: _rightX,
    headerY,
    headerH,
    bodyY,
    qrSize: _qrSize,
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
  } = layout

  // ========== HEADER BANNER (Bigger, Red/Green design) ==========
  // Main header - red background
  doc.setFillColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(0, headerY, width, headerH, "F")

  // Green accent strip on right side
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(width * 0.65, headerY, width * 0.35, headerH, "F")

  if (BRAND_LOGO_DATA_URL) {
    doc.addImage(BRAND_LOGO_DATA_URL, "PNG", 3, headerY + 1, 34, 10)
  } else {
    doc.setFontSize(14)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
    doc.text("MAROC", 6, headerY + 8)
    doc.text("AFFILIATE", 28, headerY + 8)
  }

  doc.setFontSize(6)
  doc.text("Livraison Interne", width - 4, headerY + 5, { align: "right" })
  doc.setFontSize(5)
  doc.text(BRAND.slogan, width - 4, headerY + 9.5, { align: "right" })

  // ========== ZONE ROW (60/40 split with edge margins) ==========
  const edgeMargin = 1
  const sectionGap = 1.5
  const zoneH = 9
  const zoneFullWidth = width - edgeMargin * 2
  const zoneLeftW = zoneFullWidth * 0.6
  const zoneRightW = zoneFullWidth * 0.4

  // Zone code box (INT-1) - 60% - RED solid background
  doc.setFillColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(edgeMargin, bodyY, zoneLeftW, zoneH, "F")
  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text("INT-" + warehouse.id, edgeMargin + zoneLeftW / 2, bodyY + 6, {
    align: "center",
  })

  // City box - 40% - GREEN border, white background
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.rect(edgeMargin + zoneLeftW, bodyY, zoneRightW, zoneH, "F")
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.setLineWidth(0.3)
  doc.rect(edgeMargin + zoneLeftW, bodyY, zoneRightW, zoneH)
  doc.setFontSize(11)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text(
    truncateText(parcel.recipientCity.toUpperCase(), 10),
    edgeMargin + zoneLeftW + zoneRightW / 2,
    bodyY + 6,
    { align: "center" }
  )

  // ========== TWO-COLUMN BODY LAYOUT (70/30 split with padding) ==========
  const columnsY = bodyY + zoneH + sectionGap
  const senderH = 11
  const gutter = 1
  const actualLeftX = edgeMargin
  const actualRightX = edgeMargin + leftColWidth + gutter

  // ===== LEFT COLUMN (70%) =====

  // Expediteur box
  const senderY = columnsY
  doc.setFillColor(COLORS.lightGray.r, COLORS.lightGray.g, COLORS.lightGray.b)
  doc.rect(actualLeftX, senderY, leftColWidth, senderH, "F")
  doc.setDrawColor(180, 180, 180)
  doc.setLineWidth(0.2)
  doc.rect(actualLeftX, senderY, leftColWidth, senderH)

  doc.setFontSize(6)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text("Expediteur:", actualLeftX + 2, senderY + 3.5)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(
    truncateText(parcel.sellerName || "Maroc Affiliate", 24),
    actualLeftX + 18,
    senderY + 3.5
  )

  doc.setFontSize(5)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(
    "Telephone: " + (parcel.sellerPhone || BRAND.phone),
    actualLeftX + 2,
    senderY + 6.8
  )
  doc.text(
    "Date: " + formatDocumentDate(new Date()),
    actualLeftX + 2,
    senderY + 9.5
  )

  // Destinataire box (with comments - expands)
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.setLineWidth(0.25)
  doc.rect(actualLeftX, recipientBoxY, leftColWidth, recipientBoxH)

  const innerX = actualLeftX + 2
  const lineStep = 3.2
  let currentY = recipientBoxY + 4

  // Destinataire header
  doc.setFont("helvetica", "bold")
  doc.setFontSize(6)
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text("Destinataire:", innerX, currentY)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(truncateText(parcel.recipientName, 26), innerX + 18, currentY)

  currentY += lineStep
  doc.setFontSize(5.5)
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  const phoneFormatted = parcel.recipientPhone.replace(/(\d{2})(?=\d)/g, "$1-")
  doc.text("Tel:", innerX, currentY)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(phoneFormatted, innerX + 7, currentY)

  currentY += lineStep
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text("Ville:", innerX, currentY)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(parcel.recipientCity, innerX + 9, currentY)

  currentY += lineStep
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text("Adr:", innerX, currentY)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(truncateText(parcel.recipientAddress, 50), innerX + 7, currentY)

  // Separator line
  currentY += 2
  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.2)
  doc.line(innerX, currentY, actualLeftX + leftColWidth - 2, currentY)

  // Comments section
  currentY += 2.5
  doc.setFont("helvetica", "bold")
  doc.setFontSize(5)
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text(commentLabel, innerX, currentY)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(4.5)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  const commentLineStep = 2.8
  // Limit comment lines to prevent overflow
  const maxCommentLines = Math.min(commentLines.length, 6)
  for (let idx = 0; idx < maxCommentLines; idx++) {
    const y = currentY + idx * commentLineStep
    const x = idx === 0 ? innerX + commentLabelW + 2 : innerX
    doc.text(truncateText(commentLines[idx], 55), x, y)
  }
  // Show ellipsis if more lines were truncated
  if (commentLines.length > maxCommentLines) {
    const y = currentY + maxCommentLines * commentLineStep
    doc.text("...", innerX, y)
  }

  // Nature line
  const natureY = recipientBoxY + recipientBoxH - 3
  doc.setFontSize(5)
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text("Nature:", innerX, natureY)
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("Commande " + parcel.orderNumber, innerX + 10, natureY)

  // ===== RIGHT COLUMN (30%) =====
  const rightColActualWidth = rightColWidth - gutter

  // QR Code box (compact with thin border)
  const actualQrSize = rightColActualWidth - 4
  const qrBoxY = columnsY
  const qrBoxH = actualQrSize + 4

  // QR border box aligned with column
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.setLineWidth(0.2)
  doc.rect(actualRightX, qrBoxY, rightColActualWidth, qrBoxH)

  // QR code centered inside
  const qrX = actualRightX + (rightColActualWidth - actualQrSize) / 2
  const qrY = qrBoxY + 2
  const qrDataUrl = generateQRCode(parcel.deliveryNumber, 2)
  doc.addImage(qrDataUrl, "PNG", qrX, qrY, actualQrSize, actualQrSize)

  // Info boxes below QR (compact spacing)
  const infoY = qrBoxY + qrBoxH + 1
  const infoBoxH = 6
  const infoGap = 1

  // "Peut ouvrir le colis" box - RED border
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.setLineWidth(0.2)
  doc.rect(actualRightX, infoY, rightColActualWidth, infoBoxH)
  doc.setFontSize(4.5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text(
    "Peut ouvrir le colis",
    actualRightX + rightColActualWidth / 2,
    infoY + 4,
    { align: "center" }
  )

  // "A domicile" box - GREEN solid
  const domicileY = infoY + infoBoxH + infoGap
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(actualRightX, domicileY, rightColActualWidth, infoBoxH, "F")
  doc.setFontSize(5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text(
    "A domicile",
    actualRightX + rightColActualWidth / 2,
    domicileY + 4,
    { align: "center" }
  )

  // CRBT box (RED solid) - sized to fit within column height
  const crbtY = domicileY + infoBoxH + infoGap
  const crbtH = 12
  doc.setFillColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(actualRightX, crbtY, rightColActualWidth, crbtH, "F")
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(4.5)
  doc.text(
    "CRBT: C/Espece",
    actualRightX + rightColActualWidth / 2,
    crbtY + 3.5,
    { align: "center" }
  )
  doc.setFontSize(10)
  doc.text(
    formatDocumentPrice(parcel.codAmount),
    actualRightX + rightColActualWidth / 2,
    crbtY + 9.5,
    { align: "center" }
  )

  // ========== BARCODE SECTION (smaller, closer to footer) ==========
  drawBarcode(doc, parcel.deliveryNumber, 20, barcodeY, width - 40, barcodeH)

  doc.setFontSize(5.5)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(parcel.deliveryNumber, width / 2, trackingY, { align: "center" })

  // ========== FOOTER BANNER (GREEN) ==========
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(0, footerY, width, footerH, "F")

  doc.setFontSize(5)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text("MAROC AFFILIATE - " + BRAND.slogan, width / 2, footerY + 3.5, {
    align: "center",
  })
}

// ============================================================================
// A4 LABELS PDF GENERATOR (4 labels per page)
// ============================================================================

/**
 * Generate A4 pages with multiple labels (4 per page, 2x2 grid)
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
    generateA4Label(doc, parcel, warehouse, blReference, pos.x, pos.y)
  })

  return doc.output("arraybuffer")
}

/**
 * Generate a label at a specific position on A4 page
 */
function generateA4Label(
  doc: jsPDF,
  parcel: InternalParcelData,
  warehouse: WarehouseInfo,
  _blReference: string,
  startX: number,
  startY: number
): void {
  const width = 95 // Slightly smaller to fit 2x2 on A4
  const height = 95

  // ========== DECORATIVE CORNERS ==========
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.triangle(startX, startY, startX + 6, startY, startX, startY + 6, "F")
  doc.triangle(
    startX + width,
    startY,
    startX + width - 6,
    startY,
    startX + width,
    startY + 6,
    "F"
  )

  // ========== HEADER BANNER ==========
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(startX + 6, startY + 2, width - 12, 12, "F")

  if (BRAND_LOGO_DATA_URL) {
    doc.addImage(BRAND_LOGO_DATA_URL, "PNG", startX + 8, startY + 3, 32, 10)
  } else {
    doc.setFontSize(11)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
    doc.text("MAROC", startX + 9, startY + 9)
    doc.setTextColor(255, 200, 200)
    doc.text("AFFILIATE", startX + 28, startY + 9)
  }

  doc.setFontSize(5)
  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.text("Livraison Interne", startX + width - 9, startY + 9, {
    align: "right",
  })

  // ========== ZONE BOXES ==========
  const zoneY = startY + 16

  // Zone code
  doc.setFillColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.setLineWidth(0.5)
  doc.rect(startX + 3, zoneY, 18, 9)

  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text("INT-" + warehouse.id, startX + 12, zoneY + 6, { align: "center" })

  // City box
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b)
  doc.setDrawColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(startX + 23, zoneY, 30, 9, "F")
  doc.rect(startX + 23, zoneY, 30, 9)

  doc.setFontSize(8)
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text(
    truncateText(parcel.recipientCity.toUpperCase(), 10),
    startX + 38,
    zoneY + 6,
    { align: "center" }
  )

  // QR Code
  const qrDataUrl = generateQRCode(parcel.deliveryNumber, 2)
  doc.addImage(qrDataUrl, "PNG", startX + width - 23, zoneY - 2, 20, 20)

  // ========== SENDER INFO ==========
  const senderY = zoneY + 11

  doc.setFillColor(COLORS.lightGray.r, COLORS.lightGray.g, COLORS.lightGray.b)
  doc.rect(startX + 3, senderY, 50, 10, "F")

  doc.setFontSize(6)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text("Exp:", startX + 5, senderY + 4)

  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(
    truncateText(parcel.sellerName || "Maroc Affiliate", 20),
    startX + 12,
    senderY + 4
  )
  doc.setFont("helvetica", "normal")
  doc.setFontSize(5)
  doc.text(
    "Tel: " + (parcel.sellerPhone || BRAND.phone),
    startX + 5,
    senderY + 8
  )

  // ========== RECIPIENT INFO ==========
  const recipientY = senderY + 12

  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(startX + 3, recipientY, 50, 16)

  doc.setFontSize(6)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.text("Dest:", startX + 5, recipientY + 4)

  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.text(truncateText(parcel.recipientName, 18), startX + 14, recipientY + 4)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(5)
  doc.text("Tel: " + parcel.recipientPhone, startX + 5, recipientY + 8)
  doc.text("Ville: " + parcel.recipientCity, startX + 5, recipientY + 11)
  doc.text(
    "Adr: " + truncateText(parcel.recipientAddress, 35),
    startX + 5,
    recipientY + 14
  )

  // ========== COD AMOUNT BOX ==========
  const codBoxX = startX + 56
  const codBoxY = senderY

  doc.setFillColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(codBoxX, codBoxY, 22, 14, "F")

  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setFontSize(5)
  doc.text("CRBT", codBoxX + 11, codBoxY + 4, { align: "center" })
  doc.setFontSize(9)
  doc.setFont("helvetica", "bold")
  doc.text(formatDocumentPrice(parcel.codAmount), codBoxX + 11, codBoxY + 11, {
    align: "center",
  })

  // "A domicile" label
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b)
  doc.rect(codBoxX, codBoxY + 16, 22, 8, "F")
  doc.setDrawColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.rect(codBoxX, codBoxY + 16, 22, 8)

  doc.setFontSize(6)
  doc.setTextColor(COLORS.accent.r, COLORS.accent.g, COLORS.accent.b)
  doc.text("A domicile", codBoxX + 11, codBoxY + 21.5, { align: "center" })

  // ========== BARCODE & TRACKING ==========
  const barcodeY = startY + height - 18

  // Draw barcode directly on PDF
  drawBarcode(doc, parcel.deliveryNumber, startX + 8, barcodeY, width - 16, 8)

  // Tracking number
  doc.setTextColor(COLORS.black.r, COLORS.black.g, COLORS.black.b)
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text(parcel.deliveryNumber, startX + width / 2, barcodeY + 11, {
    align: "center",
  })

  // ========== FOOTER ==========
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b)
  doc.rect(startX, startY + height - 5, width, 5, "F")

  doc.setTextColor(COLORS.white.r, COLORS.white.g, COLORS.white.b)
  doc.setFontSize(5)
  doc.text(
    "MAROC AFFILIATE - " + BRAND.slogan,
    startX + width / 2,
    startY + height - 1.5,
    { align: "center" }
  )
}
