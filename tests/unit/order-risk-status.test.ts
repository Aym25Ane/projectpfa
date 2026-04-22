import { describe, expect, it } from "vitest"

import {
  isSellerEditableOrderStatus,
  resolveOrderStatusFromRisk,
} from "@/lib/order-risk/order-status"

describe("order risk status", () => {
  it("keeps confirmed status unchanged", () => {
    expect(resolveOrderStatusFromRisk("CONFIRMED", "FORCE_CONFIRMED")).toBe(
      "CONFIRMED"
    )
  })

  it("keeps force confirmed status unchanged", () => {
    expect(resolveOrderStatusFromRisk("FORCE_CONFIRMED", "NORMAL")).toBe(
      "FORCE_CONFIRMED"
    )
  })

  it("keeps not confirmed status unchanged", () => {
    expect(resolveOrderStatusFromRisk("NOT_CONFIRMED", "NORMAL")).toBe(
      "NOT_CONFIRMED"
    )
  })

  it("allows seller edit only for editable statuses", () => {
    expect(isSellerEditableOrderStatus("NOT_CONFIRMED")).toBe(true)
    expect(isSellerEditableOrderStatus("FORCE_CONFIRMED")).toBe(true)
    expect(isSellerEditableOrderStatus("CONFIRMED")).toBe(true)
    expect(isSellerEditableOrderStatus("RETURNED")).toBe(false)
    expect(isSellerEditableOrderStatus("IN_DELIVERY")).toBe(false)
  })
})
