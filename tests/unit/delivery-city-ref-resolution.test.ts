import { describe, expect, it } from "vitest"

import { getExternalCityRef } from "@/lib/delivery-client"

describe("getExternalCityRef", () => {
  it("uses external city id for Ozone", () => {
    const ref = getExternalCityRef("OZN", {
      externalCityId: "123",
      externalName: "Casablanca",
      cityName: "Casablanca",
    })

    expect(ref).toBe("123")
  })

  it("uses external name then city name for GLOG", () => {
    const fromExternalName = getExternalCityRef("GLOG", {
      externalCityId: null,
      externalName: "Casa",
      cityName: "Casablanca",
    })

    const fromCityName = getExternalCityRef("GLOG", {
      externalCityId: null,
      externalName: null,
      cityName: "Casablanca",
    })

    expect(fromExternalName).toBe("Casa")
    expect(fromCityName).toBe("Casablanca")
  })

  it("returns null when required external id is missing for Ozone", () => {
    const ref = getExternalCityRef("OZONE", {
      externalCityId: null,
      externalName: "Casablanca",
      cityName: "Casablanca",
    })

    expect(ref).toBeNull()
  })
})
