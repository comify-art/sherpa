# Phase 1 — `v2-modern-portal` Showcase Walks

**Walks:** W1, W2, W3, W4, W5
**Leaves:** all five showcase tabs, dialogs, forms, integrations, and turnkey feature cards verified.

## W1 — Executive Dashboard & Drawer (`v2-modern-portal` Tab 1)

**Persons:** Admin (window A)
**Needs:** the `v2-modern-portal` dev server is running at the local URL.
**Leaves:** the dashboard tab is verified and the details drawer is closed.

1. **Open the portal.**
   1. Open the local portal URL in window A.
   **Expect:** the navbar reads "Thuli 2.0 Portal", and tab "1. Executive Dashboard" is active.
2. **Dismiss the banner alert.**
   1. Read the "Thuli 2.0 Canonical Architecture" info alert.
   2. Dismiss the alert.
   **Expect:** the alert disappears without shifting or breaking the metric strip below it.
3. **Check metrics and progress.**
   1. Read the metric strip and "Quarterly Target Progress".
   **Expect:** Total Volume, Active Programs (3), Completion Rate (84%), and the Target Allocation progress meter render.
4. **Open and close the details drawer.**
   1. Click "Open Details Drawer".
   2. Close the "Program Details" drawer.
   **Expect:** the slide-over drawer opens with "Program Details", then closes cleanly.

**Gate:** each Expect line of steps 1 to 4 holds.

## W2 — Data Table & CSV Export (`v2-modern-portal` Tab 2)

**Persons:** Admin (window A)
**Needs:** window A shows the portal from W1.
**Leaves:** the Portfolio & Pipeline table and CSV export are verified.

1. **Open the table tab.**
   1. Click tab "2. Data Table & CSV".
   **Expect:** "Portfolio & Pipeline" shows Acme Robotics, Nova Dynamics, and Stellar Systems with status badges.
2. **Sort columns.**
   1. Click the "Company" column header to sort.
   2. Click the "Committed" column header to sort.
   **Expect:** rows reorder by company name, then by committed USD amount.
3. **Export CSV.**
   1. Click "Export RFC 4180 CSV".
   **Expect:** the browser downloads `thuli-v2-deals.csv` with the three deal rows.
4. **Export JSON.**
   1. Click "Export JSON".
   **Expect:** the browser downloads a `.json` export file with the table rows.
5. **Email Registrants drawer.**
   1. Click "Email Registrants".
   2. Inspect the `RegistrantEmailDrawer`, then send with the mock handler or close it.
   **Expect:** the drawer opens cleanly, accepts input or mock send, and closes without backend errors.

**Gate:** each Expect line of steps 1 to 5 holds.

## W3 — Dialogs & Forms (`v2-modern-portal` Tab 3)

**Persons:** Admin (window A)
**Needs:** window A shows the portal.
**Leaves:** modals and form controls are verified.

1. **Open Tab 3.**
   1. Click tab "3. Dialogs & Forms".
   **Expect:** the Dialogs & Forms showcase tab renders.
2. **Open and close Dark-First Modal.**
   1. Click "Open Dark-First Modal", then close it.
   **Expect:** "Dark-First Modal" renders and closes without theme inversion.
3. **Open and close Confirmation Modal.**
   1. Click "Open Confirmation Modal".
   2. Check the "Confirm" button styling, then cancel the modal.
   **Expect:** "Confirm Action" renders with a highlighted "Confirm" action and closes cleanly.
4. **Copy invite link.**
   1. Click "Copy Invite Link".
   **Expect:** the button confirms the copy, and the clipboard holds `https://portal.example.com/invite/acme`.
5. **Edit form controls.**
   1. Change "Organization Name" and select "Autonomous Systems" in "Primary Sector".
   2. Type a note in "Review Notes".
   3. Toggle the compliance checkbox and the notifications switch.
   **Expect:** all five controls update their visible state without errors.

**Gate:** each Expect line of steps 1 to 5 holds.

## W4 — Integrations (`v2-modern-portal` Tab 4)

**Persons:** Admin (window A)
**Needs:** window A shows the portal.
**Leaves:** calendar, WhatsApp, and Zoom integration panels are verified.

1. **Open Tab 4.**
   1. Click tab "4. Integrations".
   **Expect:** the Integrations showcase tab renders.
2. **Calendar export and Google Calendar.**
   1. Click "Download .ics File".
   2. Inspect the "Add to Google Calendar" link target.
   **Expect:** `quarterly-review.ics` downloads, and the Google Calendar link opens a valid calendar URL.
3. **Zoom panel.**
   1. Edit the Zoom topic field in the schedule panel.
   2. Trigger the Zoom schedule or sync action.
   **Expect:** the topic updates, and the modal opens on schedule or sync.
4. **WhatsApp panel.**
   1. Inspect the WhatsApp syndicate card and broadcast console.
   **Expect:** both WhatsApp panels render and respond without console errors.

**Gate:** each Expect line of steps 1 to 4 holds.

## W5 — Turnkey Features & Profile Menu (`v2-modern-portal` Tab 5)

**Persons:** Admin (window A)
**Needs:** window A shows the portal.
**Leaves:** the feature cards and profile logout confirmation are verified.

1. **Check access gate and document viewer.**
   1. Click tab "5. Turnkey Features".
   2. Click "Request Access" on "Executive Workspace Access", then close the modal.
   **Expect:** "Member Only" badge, "Request Access" modal, and "Acme Robotics — Technical Overview" viewer render.
2. **Trigger Sign-out from profile menu.**
   1. Open the "Alex Rivera" profile menu in the navbar.
   2. Click "Sign-out", then cancel "Confirm Action".
   **Expect:** a Sign-out confirmation modal opens and closes cleanly.
3. **Events & Recap Linkage panel.**
   1. Inspect the "Events & Recap Linkage" panel on tab 5.
   2. Click "Email Registrants", then close the drawer.
   **Expect:** reverse-chronological events with recap links render, and `RegistrantEmailDrawer` opens and closes cleanly.

**Gate:** each Expect line of steps 1 to 3 holds.
