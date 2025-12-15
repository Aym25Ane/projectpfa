/**
 * Stock Export Types
 *
 * Shared type definitions for warehouse stock export/print functionality.
 * Used by both admin and warehouse dashboards.
 */

/** Single stock item row for export (aggregated by product) */
export interface StockExportRow {
  productName: string
  /** Total quantity in stock across all variants */
  qte: number
  /** Prix d'achat (warehouse price) */
  pa: number
  /** Prix gros (bulk/seller price) */
  pg: number
  /** Prix de vente (customer/POS price) */
  pv: number
  /** Valeur = PA × Qte */
  valeur: number
}

/** Summary totals at bottom of export */
export interface StockExportTotals {
  /** Total quantity across all items */
  totalQte: number
  /** Total valeur (somme) */
  totalValeur: number
}

/** Complete export data payload */
export interface StockExportData {
  warehouseId: number
  warehouseName: string
  generatedAt: Date
  rows: StockExportRow[]
  totals: StockExportTotals
}

/** Result from export server action */
export interface StockExportResult {
  success: boolean
  data?: StockExportData
  error?: string
}

/** Export format options */
export type StockExportFormat = "csv" | "print"
