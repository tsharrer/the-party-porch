# Changelog — The Party Porch

All notable changes to the website, tracker, and booking backend are logged here.
Newest entries first. Dates in America/Chicago.

## 2026-12-30 (later)

### Changed - After-party email offers $10 off and $10 per referral
- The automatic after-party email now gives code **PARTY10** ($10 off rentals, no end date) instead of
  NERFTHANKS10, and explains the $10 referral reward. Backend readiness version is now `promo-codes-v4`;
  PARTY10 and the new email turn on once the Apps Script files are updated and deployed.

## 2026-12-30

### Added - $10 referral program
- Past customers get $10 for every new friend who books and has their party (replaces the old
  "$30 off each" idea in the docs). No public page and no texts to past customers yet (owner's call).
- Booking form asks "Who sent you?" when "Friend or family referral" is picked. The name goes into the
  booking notes, so no Apps Script update is needed. Links with `?ref=Name` fill it in automatically.

## 2026-12-21 (later)

### Changed - NERF20 is now $30 off rentals
- NERF20 takes a flat $30 off rental charges (a 12-player Nerf rental goes from $180 to $150),
  instead of 20%. Codes can now be a percentage (`rate`) or a flat amount (`amountCents`).
  Backend readiness version is now `promo-codes-v3`.

## 2026-12-21

### Added - NERF20 discount code (20% off rentals)
- Customers can enter **NERF20** in the booking form for 20% off rental charges. Same rules
  as NERFTHANKS10 (rentals only; referees, setup, supply packs, delivery and taxes are not
  discounted; 25+ players and custom packages still need a manual quote). No end date.
- Codes now live in one table in `booking-pricing.js`, so adding a code is a one-line change.
  The backend readiness version is now `promo-codes-v2`. NERFTHANKS10 keeps working while the
  old backend is still deployed; NERF20 turns on once the Apps Script update is deployed.

## 2026-12-10

### Fixed - Booking form now says "Date not available"
- Picking a date that's too soon for the selected experience (for example the White Bounce
  House inside its 42-day lead time) used to clear the date silently, because the warning
  was hidden again a moment later. The date now stays in the field with a red
  "Date not available" message naming the experience, and the form won't submit until a
  later date is picked. The quick availability checker also warns when the booking form's
  experience can't be ready on the checked date.

## 2026-11-22 (later)

### Added - City pages for the rest of the service area
- Landing pages in `areas/` for Houston, Katy, Sugar Land, The Woodlands, Pearland,
  Cypress, Spring, Humble, Kingwood, Tomball, Friendswood, League City, Missouri City,
  Richmond and Fulshear. Every homepage service-area chip now links to its page, and all
  are in the sitemap.
- Pages for areas outside the free 12-mile zone around ZIP 77018 say delivery is $2 per
  mile past the first 12, with a worked example, and show "Delivering to" instead of a
  free-delivery badge.
- Area-page structured data now states the $2/mile fee beyond 12 miles.

## 2026-11-22

### Added - Booking source, mobile quick actions and neighborhood pages
- Optional "How did you hear about us?" dropdown on the booking form. The choice is
  added to the start of the booking notes ("Heard about us: ..."), so it appears on the
  calendar event and owner notification with no Apps Script redeploy. It is also sent as
  a separate `source` field for future reporting.
- Mobile-only bar fixed to the bottom of the homepage with "Book a party" and "Text us"
  (SMS to the business number); the cart button moves up to clear it.
- Neighborhood landing pages (`areas/`) for Oak Forest, Garden Oaks, the Houston Heights,
  Spring Branch, Memorial, River Oaks, West University Place, Tanglewood and Jersey Village,
  linked from the homepage service-area list and added to the sitemap. Memorial and Jersey
  Village pages note that addresses past 12 miles of 77018 pay the $2/mile delivery fee.

### Fixed - Consistent delivery radius and cleaner share previews
- State free delivery as 12 miles of ZIP 77018 everywhere. The add-ons note on the
  homepage said 15 miles; the rest of the site, terms, structured data and the
  confirmation email already said 12. Pricing and business-plan docs now match.
- Use clean absolute share-image URLs on experience pages (drop `/experiences/../`)
  so Facebook, iMessage and other link previews load the photo reliably.

## 2026-11-18

### Added - Searchable signed-waiver PDF filenames
- Name new PDFs with the party date, Nerf service type, participant/host name,
  role and unique receipt ID; keep JSON receipt filenames stable.
- Add owner-only `renameWaiverPdfs` to rename existing PDFs in batches of 25,
  preserving bytes, Drive links, accepted records and delivery state.
- Journal pending renames so retries, Contacts import and post-party matching
  remain safe after interrupted writes, without duplicate PDFs or emails.
- Include stored PDF filenames in owner waiver-review alerts. Requires updated
  Waivers.gs and PostPartyAutomation.gs deployment before historical renaming.

### Improved - Actionable post-party owner review emails
- Include affected adult signer email addresses, party dates, reasons and private
  receipt/journal identifiers instead of only aggregate counts.
- Distinguish records held before sending, uncertain previous deliveries and
  quota/runtime deferrals without repeating sent or uncertain emails.
- Keep recipient details private; this update requires saving the latest
  PostPartyAutomation.gs in the existing project.

### Changed - Booking hold checks every eight hours
- Change the hold-trigger installer from every five minutes to every eight hours,
  matching the owner's manually selected interval instead of the initial 12-hour proposal.
  Running it replaces existing hold-check timers, leaving other automations alone.
- Preserve payment checks, void-before-release safety and paid reservations.
  Cleanup and paid-deposit participant-waiver links can now wait about eight hours,
  longer after failures. Availability requests still check expired holds.
- Requires saving the updated installer and running `installBookingHoldTrigger`
  in the existing booking project; publishing source alone does not change timers.
- Reduced frequency is not a confirmed fix for intermittent Google server errors.

## 2026-11-16

### Added - Disabled-by-default automatic post-party follow-up
- Prepare daily follow-up around 9 AM Houston, two days after uncancelled
  calendar parties, to uniquely matched adult waiver signers only.
- Deduplicate guardians, exclude cancelled/closed/test/quote/pickup and unpaid
  tracked events, hold ambiguous matches, and never retry uncertain mail.
- Add private permanent promotional suppression and tokenized unsubscribe
  confirmation, plus owner-only preview, test, install, pause and reply-opt-out actions.
- Retain colorful Nerf/neutral copy, remove the offer after expiry, and require
  a full postal address and owner test before enabling. No attendee emails sent.

### Added - Rental thank-you discount code
- Implemented NERFTHANKS10 for 10% off rental charges on bookings submitted by
  December 31, 2026, Houston time, independent of the optional Google review.
- Excluded staff/setup, consumable packs, delivery and taxes; derive the deposit
  from the discounted estimated total using existing rounding/limits.
- Share promotion pricing between the form and backend, recheck selections
  server-side, record savings on confirmations/invoices, and gate code redemption
  until the matching Apps Script deployment is ready.
- Manual activation requires updated Code.gs plus Pricing.gs in the existing
  booking project. No Stripe coupon or private-inbox change is required.

## 2026-11-13

### Added - Adult waiver signer contacts
- Save adult host, participant and guardian names/emails in private business Google
  Contacts after completed PDF storage, reusing existing email-based matching.
- Keep children, birth dates, emergency contacts and waiver phone numbers out of
  this contact import. Preserve existing names/phones and avoid duplicate writes.
- Record contact outcomes privately; failures alert the owner without undoing
  signing or automatically repeating uncertain contact creation.
- Document manual Apps Script deployment. Post-party email remains a draft, with
  no automatic mailing or promotional subscription enabled.
- Added an owner-only, batch-limited import of existing completed waiver signers
  without attendee emails, new form submissions or repeated uncertain writes.
- Kept the waiver display unchanged. Updated the email draft for the owner's
  opt-out approach with a request button and required pre-send disclosures.

### Added - Private mobile text inbox
- Added a separate owner-only Apps Script inbox for Twilio business numbers,
  recent/paged conversations, message statuses, compose/reply and waiver-link buttons.
- Kept credentials server-side and sends protected by expiring tokens and private
  receipts; uncertain sends are not automatically repeated.
- Documented private deployment and phone Home Screen setup without changing the
  public booking app or existing Twilio webhooks.

### Added - Automatic customer waiver requests
- Included the host agreement in Nerf booking confirmation emails and consented
  deposit texts. Participant/guardian links go to the host after the tracked
  deposit invoice is verified paid on the next five-minute check.
- Added one reminder around 9 AM Houston time four days before the party, with
  catch-up for short-notice and existing/manual events. Immediate paid messages
  inside that window also serve as the reminder.
- Kept customer SMS consent separate from owner texts; email is also sent where
  available. Delivery attempts are deduplicated and failures notify the business.
- Documented manual-event contact labels, untracked-payment limitations and
  the owner-only trigger installer/manual Apps Script deployment.

### Added - Online host and participant waivers
- Added separate host and participant/guardian electronic-signature forms covering
  staffed and unrefereed parties, using the supplied Sharrer Investments LLC wording.
- Added private Google Drive PDF/submission records, owner email attachments, signer
  downloads, versioned consent and server timestamps. Retries reuse a receipt and do
  not automatically repeat an email with an uncertain send outcome.
- Added an unlisted customer link that enables signing only after Apps Script setup,
  and documented the required Drive authorization and manual deployment.
- Gave the editor's setup function the selectable name `installWaiverStorage`,
  retaining its owner-account check and documenting the email-identity scope.
- Required a child's full date of birth instead of manually entered age; calculate
  age on the event date and include both in private waiver records and PDFs.
- Added an explicit host loss/damage fee based on documented repair or equivalent
  replacement costs, with normal wear/pre-existing/staff-caused damage exclusions,
  itemized invoicing and no automatic saved-card charges. Matched the rental terms.

### Added - Referee training manual
- Added an unlisted, print-friendly staff manual for two-hour hosted Nerf sessions,
  with arrival 60 minutes early, host-supplied hose/water and outlet, referee
  eligibility and waiver requirements, setup, safety, games, incidents and closeout.
- Included shared-valve instructions and referee teardown, bin packing and removal
  after games. Overnight porch pickup applies to rental-only bookings.
- Clarified referee responsibilities on the website, customer guide and booking
  emails. Hosts provide the hose/water and outlet, not referee setup/teardown labor.

## 2026-11-12

### Added - Owner notifications and customer contacts
- Added SMS alerts to multiple privately configured owner/team mobile numbers for
  new booking and quote requests, independent of customer texting consent.
- Added reminders around 9 AM Houston time seven days before, one day before,
  and on the event day, including existing/manual business-calendar bookings.
- Added Google Contacts creation and email-based matching without overwriting
  existing names or phone numbers. Automation failures email the owner without
  invalidating the booking.
- Documented the private owner number, People API permission, reminder installer,
  and Apps Script redeployment steps.

### Changed - Removed standalone availability checker
- Removed the separate "Check my date" section because it did not list available
  experiences. Kept the booking form and its date rules unchanged.

### Changed - Seven-day deposit invoices and inventory holds
- Replaced duplicate 24-hour Checkout sessions with one hosted deposit invoice per
  booking and a read-only payment-link lookup.
- Set the deposit deadline to seven days or the event start, whichever is sooner.
- Hold inventory pending payment; preserve paid reservations and void unpaid invoices
  before releasing expired holds. Existing calendar entries remain unchanged.
- Added deployment instructions for Stripe permissions, the Apps Script reconciliation
  trigger, and the coordinated website/backend rollout.

## 2026-09-10

### Changed - Added optional Snack Bar supply packs
- Clarified that Snack Bar prices cover machine rental; consumables are optional.
- Added $20 packs for up to 45 servings: popcorn corn and oil, cotton candy sugar and
  paper tubes, or shaved ice syrups. Ice is not included.
- Added all three supply packs to the booking form and live estimate.

### Changed - Nerf rentals are now overnight
- Updated the website and customer guide to describe overnight Nerf rentals with
  next-day pickup.
- Availability now blocks Nerf on both the booking date and the following day for
  pickup, cleaning and reset; other inventory remains independently bookable.
- Renamed the extra-hour add-on to "Extra referee hour" to match the overnight rental.
- Tuned both photo carousels for desktop, tablet, phone and narrow-phone layouts with
  protected text space, dedicated mobile controls and 44px touch targets.

### Added - Confirmed-customer Nerf party guide
- Added an unlinked, noindex setup and game guide to share after booking.
- Included one-gallon water anchoring and pump instructions for every inflatable,
  safety rules, six game formats, and a clean/dry/empty return checklist.
- Added the guide to confirmation emails only when the booking includes Nerf.

### Changed - Positioned the service as Nerf parties
- Removed "mobile" from customer-facing business copy to avoid suggesting a game truck.
- Updated homepage, SEO metadata, Nerf page and site footers to lead with "Nerf parties."

### Changed - Added real Nerf battle gallery photos
- Replaced the four template images on the Nerf Battles page with optimized photos from
  a real setup and party.
- Removed the placeholder labels and added descriptive alternative text and lazy loading.
- Replaced the static homepage and Nerf page banner backgrounds with rotating carousels
  of the new photos, including arrows, position controls, mobile swipe navigation,
  touch-friendly controls and reduced-motion support.

## 2026-07-16

### Changed - Hero tagline + removed em dashes site-wide
- Hero tagline now notes the business is **based in Oak Forest** ("Greater Houston's
  mobile party company, based in Oak Forest.").
- Replaced every em dash (—) with a spaced hyphen (-) across all site pages:
  `index.html`, `privacy.html`, `terms.html`, `experiences/*.html`, and
  `docs/index-wordpress.html`.

## 2026-07-13

### Added — Hidden per-item sourcing lead times (rolling availability)
- Every catalog item now carries a `lead` (days) = how long we need to source/test it
  before an event. An item simply appears **unavailable** for any date sooner than
  `today + its lead` — to customers it reads like it's sold out for that date. There is
  **no lead-time text shown** anywhere on the site.
- Earliest bookable date for an order = today + the **longest** lead among selected items
  (Nerf 5, snack machines 5, Movie Night 7, Yard Games 10, Water Battles 14, Photo Booth /
  Flower Backdrop / Soft Play / Bounce House 42). Rolls forward automatically each day —
  no manual updates.
- Enforced in the booking form: the date field's `min` is set from the current selection,
  a too-soon date is cleared with a generic "not available" message, and `submitBooking`
  guards against bypass. Past dates are blocked (`min = today`).

### Changed — "Coming soon" items are now normal bookable products
- Removed all "coming soon" / "launching soon" / "join the waitlist" language from the
  booking form, experience cards, add-on list, FAQ, JSON-LD, and the six experience
  subpages (Photo Booth, Flower Backdrop, Water Battles, Yard Games, Soft Play, White
  Bounce Houses). They now show "Available now" and "Book this experience", gated only by
  the hidden sold-out-by-date logic above. Gave each a base price so estimates compute.

### Fixed — A2P 10DLC campaign rejection (Error 30923: forced/mandatory consent)
- Twilio rejected the STARTER campaign (SID `CMc19bb419a049fe69c9370518b43adb51`) because
  the booking form's SMS consent checkbox was **`required`**, making texting consent a
  mandatory condition of submitting a booking (forced consent).
- **Made SMS opt-in entirely optional**: removed the `required` attribute from the
  `#f_consent` checkbox, reworded it as an explicit optional opt-in ("Optional — text me
  updates"), and clarified that leaving it unchecked still lets customers book (we contact
  them by email or phone call instead).
- **Decoupled the Terms/Privacy agreement from SMS consent**: agreeing to the Privacy Policy
  and Terms is now handled by a submit-implied note, so it no longer rides on the SMS checkbox.
- Updated **`privacy.html`** SMS section to state opt-in is voluntary, unchecked by default,
  and that customers can decline and still use our services.
- Next step: resubmit the campaign in the Twilio Console for carrier review.

## 2026-07-07

## 2026-07-07

### Added — Privacy Policy, Terms & Conditions, and SMS/email consent (Twilio compliance)
- New **`privacy.html`** and **`terms.html`** pages, linked in the site footer. The
  Privacy Policy includes the carrier-required messaging language: transactional SMS
  consent, message frequency, "message & data rates may apply," STOP/HELP opt-out, and
  the explicit **"No mobile information will be shared with third parties or affiliates
  for marketing/promotional purposes"** clause that A2P 10DLC vetting looks for.
- Added a **required consent checkbox** to the booking form: the customer must agree to
  receive booking-related **texts and emails** (with STOP opt-out) and acknowledge the
  Privacy Policy + Terms before submitting. Consent is captured in `bookingSummary()`
  (`consent: Yes/No`) and recorded on the Google Calendar event as an opt-in record.
- Privacy Policy URL for Twilio: `https://yourpartyporch.com/privacy.html`

### Changed — Texting now uses Twilio (was free carrier gateways)
- Carriers have been shutting down free email-to-SMS gateways (Verizon disabled
  inbound email-to-text in 2024; AT&T/T-Mobile filter it as spam), so delivery was
  unreliable/nil. Switched the deposit-link text to **Twilio's SMS API** via
  `UrlFetchApp`. Credentials (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
  `TWILIO_FROM`) are read from Script Properties — never stored in the repo.
- `sendDepositText()` rewritten for Twilio; removed the `SMS_GATEWAYS` list.

### Added — Text (SMS) the deposit link to the customer
- On each booking, the backend now also **texts** the customer their Stripe deposit
  link using the free carrier email-to-SMS gateways (Verizon, AT&T, T-Mobile, US
  Cellular). We don't collect the carrier, so the text is sent to all four gateways
  at once — only the customer's real carrier delivers it. MMS gateways are used so
  the long Stripe checkout link isn't truncated.
- New `google-calendar.gs` config: `SEND_SMS` (on/off) + `SMS_GATEWAYS` list; new
  helpers `sendDepositText()` and `tenDigits()` (phone normalization). Wired into
  `doPost` alongside the confirmation email. Best-effort: SMS failures never block a
  booking. Non-matching carriers may bounce a harmless "delivery failed" to the inbox.

## 2026-07-06

### Added — "Payment received" thank-you banner
- After a successful Stripe deposit, customers land on `yourpartyporch.com/?paid=1` and
  now see a green **"🎉 Payment received — your deposit is in and your date is reserved!"**
  banner at the top of the page (auto-dismisses after 12s, or via the ✕). Matches the
  Stripe `SUCCESS_URL`. No banner shows on normal visits.

### Added — Stripe deposit (50% of estimate, dynamic)
- Bookings now collect a **50% deposit** via Stripe. Because the amount varies per
  order, the **Apps Script backend creates a Stripe Checkout link on the fly** for each
  booking (no separate server/host needed).
- **Both channels wired:** after submitting, the customer is redirected straight to
  secure Stripe checkout (JSONP `?action=checkout` → returns the hosted URL), **and** the
  same link is in the confirmation email's "Pay deposit" button.
- Deposit math: 50% of the estimate, clamped to a **$25 min / $2000 max**; unparseable
  estimates (custom quotes) skip the auto-link and fall back to "we'll send it shortly."
- On-site estimate note now shows the live deposit amount, e.g. *"Estimated total · a 50%
  deposit ($140) reserves your date."* All "$50 deposit" copy updated to "50% deposit."
- 🔒 **Security:** the Stripe **secret key is read from Apps Script Script Properties**
  (`STRIPE_SECRET_KEY`) — never committed to the repo. Use a **restricted** key.
- Backend `google-calendar.gs`: added `createCheckoutSession()`, `depositDollars()`,
  `makeRef()`, `stripeKey()`, a `checkout` action in `doGet`, and deposit creation in
  `doPost`. **Redeploy required** to activate. Graceful pre-deploy: falls back cleanly.

### Added — address autocomplete (free, no API key)
- The **Party address** field now has Google-Maps-style **type-ahead autocomplete**,
  powered by **Photon (OpenStreetMap)** — completely free, no API key or billing.
- Results are biased to the **Houston area**, filtered to **US** addresses, and debounced
  (fires after 4+ chars, 300ms). Keyboard nav (↑/↓/Enter/Esc) + click select supported.
- Selecting a suggestion fills the full address **and auto-populates the ZIP** field.
- Progressive enhancement: if the service is unreachable, the field still works as plain
  text entry. Attribution ("Powered by OpenStreetMap") shown per usage policy.

### Added — party address field
- Added a required **Party address** field to the booking form (street, city, ZIP) so we
  know exactly where to deliver. Previously only a ZIP/area was collected.
- The address flows through everywhere: Formspree/mailto request, the Google Calendar
  event (now used as the event **Location** for navigation), and the confirmation email
  (shown as **Location** in the party summary). Backend `google-calendar.gs` updated
  (redeploy needed to activate on the live Apps Script).

### Changed — cart hidden behind a feature flag
- **Removed the shopping cart from the live site** (kept all code intact) until Stripe is
  set up for direct booking. Added a single `CART_ENABLED = false` flag in `index.html`;
  flip to `true` to bring everything back.
- Hidden while off: header **🛒 Cart** button, cart **drawer/scrim**, floating **cart FAB**,
  the "Build your party" **shop catalog grid**, and the booking-form **order box**.
- **Kept the "Check availability" date checker** (independent of the cart) — reworded that
  section from "add experiences to your cart" to "see if your date is open."
- Removed the **🛒 Add to cart** buttons from all 9 experience pages; the **Book/Request**
  CTAs remain and deep-link the booking form via `?exp=`.
- `?add=` deep-links are ignored while the cart is off; a stale `pp_cart` is cleared on load.

### Changed — hosting / custom domain
- **Restructured for the custom domain.** Moved the public booking site from `website/` to
  the repo **root** so `yourpartyporch.com/` serves the site (its canonical/OG tags already
  expected root). Moved the internal tracker to **`/tracker/`**.
- Added **`CNAME`** (yourpartyporch.com), **`robots.txt`** (disallows `/tracker/`), and
  **`sitemap.xml`** (home + 10 experience pages).
- Moved site docs → `docs/website-setup.md`; legacy WP embed → `docs/index-wordpress.html`.
- GitHub Pages now 301-redirects the `github.io` URL to the custom domain. **Remaining:** point
  GoDaddy DNS (A records) at GitHub Pages, then enable HTTPS. (Decision: stay code-based on a
  free static host; WordPress deemed unnecessary overhead.)

### Added
- **Tracker: much more detailed Gantt.** Rebuilt the Gantt tab into 9 swimlanes
  (Key milestones, Setup & legal, Website & tech, Product launches, Marketing & content,
  Sales/bookings, Team/hiring, Finance/reinvestment, Predicted net/mo) — 51 activity bars,
  6 milestone diamonds, and a revenue ramp across Jul '26 → Mar '28.
- **Tracker: reinvestment & kit-buying schedule.** New card tying each purchase
  (popcorn, Kit #2/#3, Booth+Backdrop, cotton candy, ads, snow cone/soft play/360, Glow
  Zone) to a **cash + demand trigger** ("buy the next kit only when current inventory is
  turning away bookings"; keep a 1-month cushion; reinvest ~30–40% of net).
- **Tracker: custom-domain task.** Added pending task `j7b` — point **yourpartyporch.com**
  to GitHub Pages (custom domain + HTTPS); site is NOT yet live on the domain.

### Added — earlier same day
- **Gantt growth-timeline tab + ROI stress-test tab.** (superseded Gantt now expanded above)

### Added — earlier same day
- **Automated customer confirmation email with deposit link.** When a booking is
  submitted, the Google Apps Script backend (`website/google-calendar.gs`) now emails
  the customer a branded "booking received" confirmation via `MailApp`, including a
  party summary (date, time, guests, add-ons, estimate) and a **$50 refundable deposit**
  call-to-action button.
  - New config vars: `BUSINESS_NAME`, `BUSINESS_EMAIL`, `BUSINESS_PHONE`,
    `DEPOSIT_AMOUNT` (50), `DEPOSIT_LINK` (paste Stripe/PayPal/Venmo/Cash App link),
    `SEND_CONFIRM_EMAIL` (master switch).
  - If `DEPOSIT_LINK` is blank, the email tells the customer a secure link will follow.
  - Helpers added: `sendConfirmationEmail`, `row`, `esc`, `prettyDate`.

### Fixed
- **Availability item parsing.** The `Items:` regex used `\s`, which matched newlines and
  bled the next `Cart:` line into the last item (e.g. `movie\ncart`). Now bounded to the
  same line, returning clean keys like `["nerf","movie"]`.

### Verified
- Live `/exec` endpoint returns valid JSONP + JSON for availability.
- Test bookings (Nerf+Movie on 2026-09-12, Photo Booth on 2026-09-20) created calendar
  events and correctly marked those items booked; a control date stayed empty.

### Backend redeploy required
Changes to `website/google-calendar.gs` only take effect after re-pasting the file into
the Apps Script editor and redeploying: **Deploy → Manage deployments → ✏️ → New version →
Deploy** (keeps the same `/exec` URL).

## Earlier this session
- Live Google Calendar availability backend + JSONP wiring (`GCAL_WEBHOOK_URL`).
- Per-item availability model (one of each item; booked items blocked per date).
- Add-to-cart shopping experience, cart drawer/FAB, "Build your party" catalog.
- Repricing to "most affordable in Houston" (stated once, in the hero).
- Setup not included (+$40 add-on); free delivery within 12 mi of ZIP 77018.
- Movie Night launched (flat $375).
