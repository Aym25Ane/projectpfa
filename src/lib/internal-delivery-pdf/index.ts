/**
 * Internal Delivery PDF Generation
 *
 * This module generates PDFs for internal delivery:
 * 1. Bon de Livraison (BL) - Delivery note document
 * 2. Parcel Labels (10x10cm) - Individual labels for each parcel
 * 3. Labels A4 - Multiple labels on A4 sheets
 */

export {
  generateInternalBLPdf,
  generateInternalLabelsPdf,
  generateInternalLabelsA4Pdf,
  type InternalBLData,
  type InternalParcelData,
  type WarehouseInfo,
} from "./generator"

export {
  generateQRCode,
  generateBarcode,
  getBarcodePattern,
  processArabicText,
  containsArabic,
} from "./utils"
