# Ozone Express API Documentation

## Overview

Ozone Express is a Moroccan delivery company providing parcel shipping services. This document outlines their API endpoints for integration.

**Base URL**: `https://api.ozonexpress.ma`

**Authentication**: API credentials are passed in the URL path as `/{CUSTOMER_ID}/{API_KEY}/`

---

## Endpoints

### 1. Add New Parcel

Creates a new parcel/shipment in the Ozone system.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/add-parcel`

**Content-Type**: `multipart/form-data`

#### Parameters

| Parameter         | Required | Type    | Description                                                   |
| ----------------- | -------- | ------- | ------------------------------------------------------------- |
| `tracking-number` | No       | string  | Custom tracking number (if not provided, Ozone generates one) |
| `parcel-receiver` | **Yes**  | string  | Full name of the recipient                                    |
| `parcel-phone`    | **Yes**  | string  | Recipient's phone number                                      |
| `parcel-city`     | **Yes**  | integer | City ID (from Ozone's city list)                              |
| `parcel-address`  | **Yes**  | string  | Complete delivery address                                     |
| `parcel-note`     | No       | string  | Special delivery instructions                                 |
| `parcel-price`    | **Yes**  | number  | COD amount in MAD (price to collect from customer)            |
| `parcel-nature`   | No       | string  | Description of parcel contents                                |
| `parcel-stock`    | **Yes**  | integer | `1` = from stock (warehouse), `0` = pickup required           |
| `parcel-open`     | No       | integer | `1` = Can open parcel, `2` = Do not open (default: 1)         |
| `parcel-fragile`  | No       | integer | `1` = Fragile, `0` = Normal (default: 0)                      |
| `parcel-replace`  | No       | integer | `1` = Allow replacement, `0` = No replacement (default: 0)    |
| `products`        | No       | JSON    | Product list: `[{"ref": "PROD001", "qnty": 2}]`               |

#### Example Request

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/add-parcel" \
  -F "parcel-receiver=Mohammed Alami" \
  -F "parcel-phone=0612345678" \
  -F "parcel-city=1" \
  -F "parcel-address=123 Rue Hassan II" \
  -F "parcel-price=250" \
  -F "parcel-stock=1"
```

#### Success Response

```json
{
  "TRACKING-NUMBER": "OZE123456789",
  "RECEIVER": "Mohammed Alami",
  "PHONE": "0612345678",
  "CITY_ID": "1",
  "CITY_NAME": "Casablanca",
  "ADDRESS": "123 Rue Hassan II",
  "PRICE": "250",
  "DELIVERED-PRICE": "25",
  "RETURNED-PRICE": "15",
  "REFUSED-PRICE": "15"
}
```

#### Response Fields

| Field             | Description                          |
| ----------------- | ------------------------------------ |
| `TRACKING-NUMBER` | Ozone tracking number for the parcel |
| `RECEIVER`        | Recipient name                       |
| `PHONE`           | Recipient phone                      |
| `CITY_ID`         | City ID                              |
| `CITY_NAME`       | City name                            |
| `ADDRESS`         | Delivery address                     |
| `PRICE`           | COD amount                           |
| `DELIVERED-PRICE` | Delivery fee (if delivered)          |
| `RETURNED-PRICE`  | Return fee (if returned to sender)   |
| `REFUSED-PRICE`   | Fee if customer refuses              |

---

### 2. Get Parcel Info

Retrieves information about an existing parcel.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/parcel-info`

**Content-Type**: `multipart/form-data`

#### Parameters

| Parameter         | Required | Type   | Description           |
| ----------------- | -------- | ------ | --------------------- |
| `tracking-number` | **Yes**  | string | Ozone tracking number |

#### Example Request

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/parcel-info" \
  -F "tracking-number=OZE123456789"
```

#### Response

Same format as the add-parcel response.

---

### 3. Track Parcel

Gets the tracking status and history of a parcel.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/tracking`

**Content-Type**: `multipart/form-data` (single) or `application/json` (bulk)

#### Single Parcel Tracking

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/tracking" \
  -F "tracking-number=OZE123456789"
```

#### Bulk Tracking (Multiple Parcels)

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/tracking" \
  -H "Content-Type: application/json" \
  -d '{
    "tracking-number": [
      "OZE123456789",
      "OZE987654321",
      "OZE111111111"
    ]
  }'
```

---

### 4. Delivery Note (Bon de Livraison)

A delivery note groups multiple parcels for batch processing. This is a 4-step process:

#### Step 1: Create Delivery Note

Creates an empty delivery note and returns a reference number.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/add-delivery-note`

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/add-delivery-note"
```

**Response**:

```json
{
  "ref": "BL240115001"
}
```

#### Step 2: Add Parcels to Delivery Note

Adds one or more parcels to an existing delivery note.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/add-parcel-to-delivery-note`

| Parameter | Required | Type   | Description               |
| --------- | -------- | ------ | ------------------------- |
| `Ref`     | **Yes**  | string | Delivery note reference   |
| `Codes[]` | **Yes**  | array  | Array of tracking numbers |

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/add-parcel-to-delivery-note" \
  -F "Ref=BL240115001" \
  -F "Codes[0]=OZE123456789" \
  -F "Codes[1]=OZE987654321"
```

#### Step 3: Save/Finalize Delivery Note

Finalizes the delivery note, making it ready for pickup.

**Endpoint**: `POST /customers/{CUSTOMER_ID}/{API_KEY}/save-delivery-note`

| Parameter | Required | Type   | Description             |
| --------- | -------- | ------ | ----------------------- |
| `Ref`     | **Yes**  | string | Delivery note reference |

```bash
curl -X POST "https://api.ozonexpress.ma/customers/12345/your-api-key/save-delivery-note" \
  -F "Ref=BL240115001"
```

#### Step 4: Download PDFs

After saving, download the delivery documents:

| Document Type  | URL                                                                            |
| -------------- | ------------------------------------------------------------------------------ |
| Standard PDF   | `https://client.ozoneexpress.ma/pdf-delivery-note?dn-ref={BL_REF}`             |
| A4 Labels      | `https://client.ozoneexpress.ma/pdf-delivery-note-tickets?dn-ref={BL_REF}`     |
| 10x10cm Labels | `https://client.ozoneexpress.ma/pdf-delivery-note-tickets-4-4?dn-ref={BL_REF}` |

---

## City IDs

Ozone uses numeric city IDs. These must be mapped from our system's city names to Ozone's city IDs. Common cities:

| City       | Ozone ID |
| ---------- | -------- |
| Casablanca | 1        |
| Rabat      | 2        |
| Marrakech  | 3        |
| Fes        | 4        |
| Tangier    | 5        |
| ...        | ...      |

> **Note**: A full city mapping should be maintained in the `DeliveryFee` table which links our cities to Ozone's city IDs.

---

## Error Handling

The API may return errors in various formats. Common error scenarios:

- Invalid API credentials → 401/403 response
- Missing required fields → Error message in response body
- Invalid city ID → Error message specifying invalid city
- Duplicate tracking number → Error if custom tracking number already exists

---

## Integration Notes

### For Our Platform

1. **API Credentials Storage**: Store `customerId` and `apiKey` encrypted in `DeliveryCompany.apiKeyEncrypted` as JSON: `{"customerId": "12345", "apiKey": "xxx"}`

2. **City Mapping**: Use existing `DeliveryFee` records to map cities. Consider adding an `externalCityId` field if not present.

3. **Tracking Number**: Use our order number as the custom tracking number for easy reference.

4. **Stock vs Pickup**: Always use `parcel-stock=1` since we ship from warehouses.

5. **Batch Processing**: When sending multiple orders to delivery, create a delivery note (BL) to group them for efficient pickup.

---

## Rate Limits

No documented rate limits, but recommended:

- Max 100 parcels per delivery note
- Implement retry logic with exponential backoff
- Process bulk tracking in batches of 50

---

## Webhook Support

Ozone supports webhooks for status updates. Configure the webhook URL in your Ozone dashboard to receive real-time status changes.

Webhook endpoint on our side: `POST /api/webhooks/delivery/ozone`
