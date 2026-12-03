# Remindwell Frontend — Manual QA & Verification Checklist

## 1. Empty States
- [ ] **`/app` (Today)**: When a day has 0 appointments, verify `"No appointments today."` renders with `"Share your booking page →"` copy, working `"Copy booking page"` clipboard button + toast, and `"Open booking page"` navigation.
- [ ] **`/app` Unscheduled Rail / Sheet**: When 0 cancelled/no-show slots exist for the selected day, verify `"No open slots to backfill"` empty copy renders cleanly.
- [ ] **`/app/appointments`**: Apply a narrow date/status/search combination with 0 matches; verify `"No appointments match these filters"` + working `"Reset filters"` button.
- [ ] **`/app/patients`**: Search a non-existent name; verify `"No patients found"` + `"Clear filters"` button. Open a patient with 0 notes or 0 upcoming appointments and verify clean empty placeholders.
- [ ] **`/app/settings` (Time off)**: Delete all time off entries and verify `"No upcoming time off scheduled."` renders cleanly.
- [ ] **`/book/:branchSlug`**: When no active services exist, verify fallback message with branch phone number.
- [ ] **`/book/:branchSlug/:serviceSlug`**: Pick Sunday (clinic closed) in `DateStrip`; verify `"No slots open on this day"` renders cleanly and sticky bottom CTA remains disabled.

## 2. Error States & Optimistic Rollback
- [ ] **`/app` Optimistic Status Rollback**: Set `remindwellApi.simulateNextFailure = true` in devtools, tap `Confirm` or `No-show` on a timeline row; verify instant optimistic pill/bar update followed by automatic revert to previous status and red error toast.
- [ ] **`/app/patients` Add Note Validation**: Submit empty or 1-char note in Patient Drawer; verify inline red alert message without API call.
- [ ] **`/app/settings` Inline Form Validation**: Clear Branch Name or enter invalid slug (`Bad Slug!`) and submit; verify inline Zod errors. Try saving a Service with deposit enabled and `$0` deposit or 0 providers; verify inline error.
- [ ] **`/book/not-found`**: Navigate to `/book/not-found`; verify error card + `"Try again"` button.
- [ ] **`/book/:branchSlug/invalid-service`**: Navigate to invalid service slug; verify error banner + `"Retry"` and `"Back to services"`.
- [ ] **`/book/:branchSlug/confirm` Validation**: Submit blank form or invalid email/phone; verify per-field inline validation messages. Navigate directly to `/book/avondale-main/confirm` after clearing `sessionStorage`; verify `"Your slot selection expired"` recovery card.
- [ ] **`/book/:branchSlug/done?ref=INVALID`**: Verify `"Booking not found"` card with `"Book a new visit"` link.
- [ ] **`/c/invalid-token`**: Navigate to `/c/expired-token-123`; verify `"Link unavailable"` error state with `"Try again"` and `"Book a new appointment"`.

## 3. Mobile 375px Viewport Verification (Per Screen)
- [ ] **`/app` (375px)**: Verify Today/Tomorrow toggle fits without overflow; Timeline rows stay readable with mono time column; swipe left on a row (or tap `Actions`) to reveal all 4 status buttons (`Confirm`, `Move`, `No-show`, `Attended`); tap `Unscheduled (N)` to open mobile bottom sheet; verify 5-tab bottom nav (`Today / Appointments / Patients / Reports / Settings`) stays ≤ 64px high and all targets ≥ 44px.
- [ ] **`/app/appointments` (375px)**: Filters stack cleanly; table scrolls horizontally without breaking viewport; tapping a row opens full bottom-sheet `Drawer`.
- [ ] **`/app/patients` (375px)**: Search + No-show filter stack cleanly; tapping a patient opens bottom-sheet `Drawer` with Add Note form reachable above keyboard.
- [ ] **`/app/reports` (375px)**: KPI cards form 2×2 grid; all 4 Recharts charts resize cleanly without clipping axes; tables scroll horizontally cleanly.
- [ ] **`/app/settings` (375px)**: Section tabs scroll horizontally cleanly; all inputs, toggles, and time pickers maintain ≥ 44px touch targets.
- [ ] **`/book/:branchSlug` & `/:serviceSlug` & `/confirm` & `/done` (375px)**: Zero navigation chrome; centered content; provider chips and 14-day `DateStrip` scroll horizontally; 15-min `SlotGrid` displays 3 columns with ≥ 46px targets; sticky bottom CTA bar never clips last slot row.
- [ ] **`/c/:token` (375px)**: Zero navigation chrome; `"Yes, I'm coming"` and `"I need to reschedule"` stack vertically with ≥ 48px touch height; `"Cancel appointment"` opens centered confirm dialog.

## 4. Slow-3G & Form Preservation
- [ ] Throttle network to Slow 3G in DevTools and navigate through `/app`, `/app/appointments`, `/app/patients`, `/app/reports`, `/book/avondale-main`, `/c/tok_demo_booked`: verify loading skeletons render immediately with matching layout geometry.
- [ ] On `/book/avondale-main/confirm`, fill out Name, Phone, and Email, then reload the page (or click `"Change time"` and return): verify `BookingWizardProvider` (`sessionStorage`) preserves all typed patient details and selected slot without data loss.
- [ ] Submit `/book/avondale-main/confirm` on Slow 3G: verify `"Booking…"` skeleton state renders during `POST /public/book` and prevents duplicate submissions.

## 5. All Three Public Routes End-to-End
- [ ] **Booking (`/book/avondale-main`)**:
  - Pick non-deposit service (`GP Consultation`) → select provider (`Any` or specific) → select date → select 15-min slot → review & submit → lands on `/book/avondale-main/done?ref=RW-...`.
  - Pick deposit service (`Dental Checkup & Clean`) → verify amber `"A deposit of $20 is required to secure this booking"` banner → submit → Paynow deposit checkout step appears → complete payment → lands on `/book/avondale-main/done?ref=RW-...`.
- [ ] **Done (`/book/avondale-main/done?ref=...`)**:
  - Verify big check icon, `"You're booked for {date} at {time}"`, `"We'll send you a reminder 24 hours before"`, `"Need to change? Open the link we just sent you"`.
  - Click `"Add to calendar"` and verify a valid `.ics` file downloads.
  - Confirm the newly created booking appears in `/app` or `/app/appointments`.
- [ ] **Patient Confirm (`/c/:token`)**:
  - Open `/c/tok_demo_booked` (or the link from the Done page):
    1. Click `"Yes, I'm coming"` → verify green check + `"See you on {date}"` + working `"Add to calendar"` download + status updated to `confirmed` in `/app`.
    2. On another token (`/c/tok_tmrw_1`), click `"I need to reschedule"` → verify 3 alternative slots appear → tap a slot → verify amber rescheduled state with new date/time + `"Add to calendar"`.
    3. On another token (`/c/tok_fut_2`), click `"Cancel appointment"` → confirm in dialog → verify neutral `"Cancelled."` state + `"Book again →"` CTA linking to `/book/avondale-main` + slot appears in `/app` Unscheduled rail.
