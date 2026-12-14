import { expect, test } from "../../../src/runners/playwright/index.js";

const PORTAL_URL = "http://localhost:5473";

test.describe("W1 — Executive Dashboard & Drawer", () => {
  test("@W1.1 Open the portal", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await expect(page.getByRole("link", { name: "Thuli 2.0 Portal" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /1\. Executive Dashboard/ })).toBeVisible();
  });

  test("@W1.2 Dismiss the banner alert", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    const alertText = page.getByText("Thuli 2.0 Canonical Architecture");
    await expect(alertText).toBeVisible();
    await page.getByRole("button", { name: /dismiss|close/i }).first().click();
    await expect(alertText).toBeHidden();
  });

  test("@W1.3 Check metrics and progress", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await expect(page.getByText("Total Volume")).toBeVisible();
    await expect(page.getByText("Active Programs")).toBeVisible();
    await expect(page.getByText("Completion Rate")).toBeVisible();
    await expect(page.getByText("Quarterly Target Progress")).toBeVisible();
  });

  test("@W1.4 Open and close the details drawer", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("button", { name: "Open Details Drawer" }).click();
    await expect(page.getByText("Program Details")).toBeVisible();
    await page.getByRole("button", { name: /close/i }).first().click();
    await expect(page.getByText("Program Details")).toBeHidden();
  });
});

test.describe("W2 — Data Table & CSV Export", () => {
  test("@W2.1 Open the table tab", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /2\. Data Table & CSV/ }).click();
    await expect(page.getByText("Portfolio & Pipeline")).toBeVisible();
    await expect(page.getByText("Acme Robotics")).toBeVisible();
    await expect(page.getByText("Nova Dynamics")).toBeVisible();
    await expect(page.getByText("Stellar Systems")).toBeVisible();
  });

  test("@W2.2 Sort columns", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /2\. Data Table & CSV/ }).click();
    await page.getByRole("columnheader", { name: /Company/i }).click();
    await page.getByRole("columnheader", { name: /Committed/i }).click();
    await expect(page.locator("tbody tr")).toHaveCount(3);
  });

  test("@W2.3 Export CSV", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /2\. Data Table & CSV/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export RFC 4180 CSV/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("thuli-v2-deals.csv");
  });

  test("@W2.4 Export JSON", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /2\. Data Table & CSV/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export JSON/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.json$/i);
  });

  test("@W2.5 Email Registrants drawer", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /2\. Data Table & CSV/ }).click();
    await page
      .getByRole("tabpanel", { name: /2\. Data Table & CSV/ })
      .getByRole("button", { name: /Email Registrants/i })
      .click();
    const dialog = page.getByRole("dialog", { name: "Email Registrants" }).last();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe("W3 — Dialogs & Forms", () => {
  test("@W3.1 Open Tab 3", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /3\. Dialogs & Forms/ }).click();
    await expect(page.getByRole("button", { name: /Open Dark-First Modal/i })).toBeVisible();
  });

  test("@W3.2 Open and close Dark-First Modal", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /3\. Dialogs & Forms/ }).click();
    await page.getByRole("button", { name: /Open Dark-First Modal/i }).click();
    await expect(page.getByRole("heading", { name: "Dark-First Modal" })).toBeVisible();
    await page.getByRole("button", { name: /close/i }).first().click();
  });

  test("@W3.3 Open and close Confirmation Modal", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /3\. Dialogs & Forms/ }).click();
    await page.getByRole("button", { name: /Open Confirmation Modal/i }).click();
    await expect(page.getByRole("button", { name: "Confirm", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  });

  test("@W3.4 Copy invite link", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /3\. Dialogs & Forms/ }).click();
    await page.getByRole("button", { name: /Copy Invite Link/i }).click();
    await expect(page.getByText(/copied/i)).toBeVisible();
  });

  test("@W3.5 Edit form controls", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /3\. Dialogs & Forms/ }).click();
    const orgInput = page.getByRole("textbox").first();
    await orgInput.fill("Acme Labs");
    await page.getByRole("combobox").first().selectOption({ label: "Autonomous Systems" });
    await page.getByPlaceholder("Enter summary notes...").fill("Verified in Playwright");
    await page.getByRole("checkbox").first().click();
    await page.getByRole("switch").first().click();
    await expect(orgInput).toHaveValue("Acme Labs");
  });
});

test.describe("W4 — Integrations", () => {
  test("@W4.1 Open Tab 4", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /4\. Integrations/ }).click();
    await expect(page.getByRole("button", { name: /Download \.ics File/i })).toBeVisible();
  });

  test("@W4.2 Calendar export and Google Calendar", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /4\. Integrations/ }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download \.ics File/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("quarterly-review.ics");
    const gcalLink = page.getByRole("link", { name: /Add to Google Calendar/i });
    await expect(gcalLink).toHaveAttribute("href", /calendar\.google\.com/);
  });

  test("@W4.3 Zoom panel", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /4\. Integrations/ }).click();
    await expect(page.getByText("Zoom Meeting & Scheduling")).toBeVisible();
    await page.getByRole("button", { name: /Update Meeting/i }).click();
  });

  test("@W4.4 WhatsApp panel", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /4\. Integrations/ }).click();
    await expect(page.getByText(/WhatsApp/i).first()).toBeVisible();
  });
});

test.describe("W5 — Turnkey Features & Profile Menu", () => {
  test("@W5.1 Check access gate and document viewer", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /5\. Turnkey Features/ }).click();
    await expect(page.getByText("Member Only")).toBeVisible();
    await expect(page.getByText("Acme Robotics — Technical Overview")).toBeVisible();
    await page.getByRole("button", { name: /Request Access/i }).click();
    await page.getByRole("button", { name: /close|cancel/i }).first().click();
  });

  test("@W5.2 Trigger Sign-out from profile menu", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("button", { name: /Alex Rivera/i }).click();
    await page.getByRole("menuitem", { name: /Sign Out/i }).click();
    await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  });

  test("@W5.3 Events & Recap Linkage panel", async ({ getPersonPage }) => {
    const page = await getPersonPage("Admin");
    await page.goto(PORTAL_URL);
    await page.getByRole("tab", { name: /5\. Turnkey Features/ }).click();
    const panel = page.getByRole("tabpanel", { name: /5\. Turnkey Features/ });
    await expect(panel.getByText(/Events & Recap Linkage/i)).toBeVisible();
    await expect(panel.getByText(/Recap: \/blog\/spacer-labs-dec-10-recap/i)).toBeVisible();
    await panel.getByRole("button", { name: /Email Registrants/i }).click();
    const dialog = page.getByRole("dialog", { name: "Email Registrants" }).last();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
  });
});
