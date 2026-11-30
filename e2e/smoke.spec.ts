import { expect, test } from "@playwright/test";

test("login page opens", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByLabel("Email address")).toBeVisible();
});
