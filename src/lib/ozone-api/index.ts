/**
 * Ozone Express API Integration
 *
 * This module exports all Ozone API client functions and types.
 * @see /docs/OZONE_EXPRESS_API.md for API documentation
 */

export {
  // Types
  type OzoneCredentials,
  type OzoneParcelInput,
  type OzoneParcelResponse,
  type OzoneDeliveryNoteResponse,
  type OzoneTrackingEvent,
  type OzoneApiError,
  type OzoneApiResult,
  // Credential helpers
  parseOzoneCredentials,
  validateCredentials,
  // Parcel operations
  createParcel,
  getParcelInfo,
  getParcelTracking,
  getBulkTracking,
  // Delivery note operations
  createDeliveryNote,
  addParcelsToDeliveryNote,
  saveDeliveryNote,
  getDeliveryNotePdfUrls,
  // Batch operations
  createParcelsWithDeliveryNote,
  // Utility functions
  extractOzoneCityIdFromReference,
} from "./client"
