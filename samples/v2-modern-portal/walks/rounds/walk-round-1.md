# Walk Round 1 (local)

- **Project:** v2-modern-portal
- **Environment:** local
- **Started:** 2026-12-13T10:40:46-08:00 (America/Los_Angeles)
- **Walks:** W1, W2, W3, W4, W5

## W1 — Executive Dashboard & Drawer (`v2-modern-portal` Tab 1)

- **Persons:** Admin (window A)
- **Needs:** the `v2-modern-portal` dev server is running at the local URL.
- **Leaves:** the dashboard tab is verified and the details drawer is closed.
- **Steps:**
  - [x] `W1.1` — Open the portal — **PASS after fix (`R1-F1`)**
  - [x] `W1.2` — Dismiss the banner alert
  - [x] `W1.3` — Check metrics and progress
  - [x] `W1.4` — Open and close the details drawer

## W2 — Data Table & CSV Export (`v2-modern-portal` Tab 2)

- **Persons:** Admin (window A)
- **Needs:** window A shows the portal from W1.
- **Leaves:** the Portfolio & Pipeline table and CSV export are verified.
- **Steps:**
  - [x] `W2.1` — Open the table tab called '2. Data Table & CSV'
  - [ ] `W2.2` — Sort columns — **FAIL (`R1-F2`)**
  - [x] `W2.3` — Export CSV

## W3 — Dialogs & Forms (`v2-modern-portal` Tab 3)

- **Persons:** Admin (window A)
- **Needs:** window A shows the portal.
- **Leaves:** modals and form controls are verified.
- **Steps:**
  - [x] `W3.1` — Visit the tab '3. Dialogs & Forms'
  - [x] `W3.2` — Open and close the modal 'Open Dark-first Modal'
  - [ ] `W3.3` — Open and close the modal 'Open Confirmation Modal' — **FAIL (`R1-F3`)**
  - [x] `W3.4` — Copy invite link
  - [x] `W3.5` — Edit form controls - text, text area, dropdown, checkbox, toggle - all work

## W4 — Integrations (`v2-modern-portal` Tab 4)

- **Persons:** Admin (window A)
- **Needs:** window A shows the portal.
- **Leaves:** calendar, WhatsApp, and Zoom integration panels are verified.
- **Steps:**
  - [x] `W4.1` — Visit the tab '4. Integrations'
  - [x] `W4.2` — Calendar export and Calendar addition to Google Calendar
  - [x] `W4.3` — Zoom panel works
  - [x] `W4.4` — WhatsApp panel works

## W5 — Turnkey Features & Profile Menu (`v2-modern-portal` Tab 5)

- **Persons:** Admin (window A)
- **Needs:** window A shows the portal.
- **Leaves:** the feature cards and profile logout confirmation are verified.
- **Steps:**
  - [x] `W5.1` — Check access gate and document viewer
  - [ ] `W5.2` — Trigger Sign-out from profile menu — **FAIL (`R1-F4`)**

## Findings

| Id | Step | Expected | Observed |
|---|---|---|---|
| R1-F1 | W1.1 | http://localhost:5473/ loads smoothly | portal failed to load. There were duplicate react loaded because of file:../.. depedency for thuli. fixed it and reloaded |
| R1-F2 | W2.2 | Sort columns work | Missing sort option for the columns |
| R1-F3 | W3.3 | 'Confirm' button shows default highlight | 'Confirm' button shows up flat next to the Cancel button. And they appear similar. |
| R1-F4 | W5.2 | Sign-out trigger shows relevant confirmation | Logout trigger is named Sign-out and it shows generic confirmation dialog. |
