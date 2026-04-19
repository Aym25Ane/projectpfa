import { expect, test } from "@playwright/test"

const sellerEmail = process.env.E2E_SELLER_EMAIL
const sellerPassword = process.env.E2E_SELLER_PASSWORD

test("seller can create routed order from city selection", async ({ page }) => {
  test.skip(
    !sellerEmail || !sellerPassword,
    "Set E2E_SELLER_EMAIL and E2E_SELLER_PASSWORD to run this test"
  )

  await page.goto("/en/sign-in")

  await page.getByLabel("Email").fill(sellerEmail!)
  await page.getByLabel("Password").fill(sellerPassword!)
  await page.getByTestId("sign-in-submit").click()

  await expect(page).toHaveURL(
    /\/en\/(dashboards\/seller|dashboards\/admin|delivery)/
  )

  await page.goto("/en/dashboards/seller/orders/new")
  await expect(page.getByTestId("seller-warehouse-select")).toBeVisible()

  await page.getByLabel("Customer Name").fill("E2E Customer")

  const uniquePhone = `06${Date.now().toString().slice(-8)}`
  await page.getByLabel("Phone Number").fill(uniquePhone)

  await page.getByLabel("Delivery Address").fill("E2E Address")

  await page.getByTestId("city-selector-trigger").click()
  const firstCityOption = page.locator('[data-testid^="city-option-"]').first()
  await expect(firstCityOption).toBeVisible()
  await firstCityOption.click()

  await expect(page.getByText("Route:")).toBeVisible()

  const firstProductView = page
    .locator('[data-testid^="product-view-"]')
    .first()
  await expect(firstProductView).toBeVisible()
  await firstProductView.click()

  const firstVariantAdd = page.locator('[data-testid^="variant-add-"]').first()
  await expect(firstVariantAdd).toBeVisible()
  await firstVariantAdd.click()

  const createButton = page.getByTestId("seller-create-order")
  await expect(createButton).toBeEnabled()
  await createButton.click()

  await expect(page).toHaveURL(/\/en\/dashboards\/seller\/orders\/new-orders/)
})
