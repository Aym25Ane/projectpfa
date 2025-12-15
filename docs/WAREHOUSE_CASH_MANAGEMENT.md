# Warehouse Cash Management System

## Overview

A simple cash management system for warehouse POS operations. Track cash in the register, sales by payment method, and cash withdrawals.

## Core Features

### 1. Cash Register State

#### Opening Balance

- Set the initial cash amount at the start of the day/shift
- This is the base amount before any sales

#### Current Balance Calculation

```
Current Cash = Opening Balance
             + Cash Sales
             - Cash Withdrawals
             - Cash Refunds
```

### 2. Sales Tracking (by Payment Method)

Track all completed sales grouped by how customers paid:

| Payment Method    | Description                     | Goes to Cash Register? |
| ----------------- | ------------------------------- | ---------------------- |
| **CASH**          | Physical cash payments          | ✅ Yes                 |
| **CARD**          | Card payments (settled to bank) | ❌ No (to bank)        |
| **BANK_TRANSFER** | Direct bank transfers           | ❌ No (to bank)        |
| **LOAN**          | Credit sales (pay later)        | ❌ No (pending)        |

#### Daily Sales Summary

```
Payment Method    | Sales Count | Amount
------------------|-------------|------------
Cash              |     25      | 5,000 DH
Card              |     12      | 2,500 DH
Bank Transfer     |      3      |   500 DH
Loan (Unpaid)     |      5      | 1,200 DH
Loan (Paid)       |      2      |   800 DH
------------------|-------------|------------
Total             |     47      | 10,000 DH
```

### 3. Cash Withdrawals

#### Recording Withdrawals

When someone takes cash from the register:

- **Amount**: How much was taken
- **Taken By**: Who took it (user)
- **Date/Time**: When it happened
- **Reason** (optional): Why it was taken

#### Withdrawal History

```
Date       | Time  | Amount    | Taken By     | Reason
-----------|-------|-----------|--------------|------------------
2025-12-15 | 18:00 | 5,000 DH  | Admin        | Daily collection
2025-12-14 | 14:30 | 2,000 DH  | Manager      | Bank deposit
2025-12-13 | 10:00 |   500 DH  | Manager      | Supplier payment
```

### 4. Bank Summary (View Only)

Display totals for admin awareness - no operations needed:

- **Card Sales Total**: Sum of all card payments
- **Bank Transfer Total**: Sum of all bank transfers
- **Paid Loans**: Loans that have been settled

_Note: Bank reconciliation is handled by admin externally_

---

## Dashboard View

### Cash Register Card

```
┌─────────────────────────────────────┐
│ 💰 Cash Register                    │
├─────────────────────────────────────┤
│ Opening Balance:        2,000 DH    │
│ + Cash Sales:          +5,000 DH    │
│ - Withdrawals:         -3,000 DH    │
│ - Cash Refunds:          -200 DH    │
├─────────────────────────────────────┤
│ Current Cash:           3,800 DH    │
└─────────────────────────────────────┘
```

### Sales by Payment Method Card

```
┌─────────────────────────────────────┐
│ 📊 Today's Sales                    │
├─────────────────────────────────────┤
│ Cash          25 sales    5,000 DH  │
│ Card          12 sales    2,500 DH  │
│ Bank Transfer  3 sales      500 DH  │
│ Loan           7 sales    2,000 DH  │
│   └─ Paid (2)               800 DH  │
│   └─ Unpaid (5)           1,200 DH  │
├─────────────────────────────────────┤
│ Total         47 sales   10,000 DH  │
└─────────────────────────────────────┘
```

### Withdrawals Card

```
┌─────────────────────────────────────┐
│ 💸 Withdrawals Today                │
├─────────────────────────────────────┤
│ 18:00  Admin      -3,000 DH         │
│        "Daily collection"           │
├─────────────────────────────────────┤
│ Total Withdrawn:    3,000 DH        │
└─────────────────────────────────────┘
```

### Bank Summary Card (View Only)

```
┌─────────────────────────────────────┐
│ 🏦 To Bank (View Only)              │
├─────────────────────────────────────┤
│ Card Payments:          2,500 DH    │
│ Bank Transfers:           500 DH    │
├─────────────────────────────────────┤
│ Total to Bank:          3,000 DH    │
└─────────────────────────────────────┘
```

---

## Database Schema

### CashRegisterSession

```prisma
model CashRegisterSession {
  id              Int       @id @default(autoincrement())
  warehouseId     Int
  warehouse       Warehouse @relation(fields: [warehouseId], references: [id])

  date            DateTime  @db.Date @default(now())
  openingBalance  Decimal   @db.Decimal(10, 2)

  openedById      String
  openedBy        User      @relation(fields: [openedById], references: [id])
  openedAt        DateTime  @default(now())

  notes           String?

  withdrawals     CashWithdrawal[]

  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  @@unique([warehouseId, date])
}
```

### CashWithdrawal

```prisma
model CashWithdrawal {
  id              Int       @id @default(autoincrement())
  sessionId       Int
  session         CashRegisterSession @relation(fields: [sessionId], references: [id])

  amount          Decimal   @db.Decimal(10, 2)
  reason          String?

  withdrawnAt     DateTime  @default(now())
  withdrawnById   String
  withdrawnBy     User      @relation(fields: [withdrawnById], references: [id])

  createdAt       DateTime  @default(now())
}
```

---

## UI Pages

### 1. Cash Management Page (`/warehouse/cash`)

**Components:**

- Cash Register summary card
- Sales by payment method card
- Recent withdrawals list
- Bank summary card (view only)

**Actions:**

- Set/update opening balance (once per day)
- Record withdrawal (button → modal)
- View withdrawal history

### 2. Withdrawal Modal

Fields:

- Amount (required)
- Reason (optional)
- Confirm button

Auto-captures:

- Current user
- Timestamp
- Session ID

---

## Permissions

| Action              | Admin | Manager | Cashier |
| ------------------- | ----- | ------- | ------- |
| View cash dashboard | ✓     | ✓       | ✓       |
| Set opening balance | ✓     | ✓       | ✗       |
| Record withdrawal   | ✓     | ✓       | ✗       |
| View all warehouses | ✓     | ✗       | ✗       |

---

## Implementation Steps

### Phase 1: Core Features

- [ ] Create database schema (CashRegisterSession, CashWithdrawal)
- [ ] Cash management page layout
- [ ] Opening balance form
- [ ] Withdrawal recording

### Phase 2: Integration

- [ ] Connect to POS sales data (payment method aggregation)
- [ ] Calculate current cash balance
- [ ] Bank summary display

### Phase 3: History & Reports

- [ ] Withdrawal history page
- [ ] Daily cash report
- [ ] Export functionality

---

## Notes

- All amounts in Moroccan Dirhams (DH)
- One session per warehouse per day
- Cash balance = Opening + Cash Sales - Withdrawals - Cash Refunds
- Bank operations are view-only (managed externally by admin)
- Loan payments update when `paidAt` is set on POSSale
