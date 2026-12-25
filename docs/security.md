# Security setup and checks

Last reviewed December 14, 2026. This page lists what the code protects and the
few steps that only the owner can do in account settings.

## What the code protects

| Risk | Protection |
| --- | --- |
| Bots or pranksters filling the calendar with fake holds | Hidden spam-trap field on the booking form; the booking script quietly ignores anything that fills it. Formspree drops the same submissions (`_gotcha`). |
| Someone flooding the booking address | At most 3 bookings an hour from one email or phone, and 25 an hour in total. Retries of the same booking don't count. Change the limits at the bottom of `google-calendar.gs`. |
| Very large or junk submissions | Bookings over 20 KB, or any answer over 3,000 characters, are refused before anything is held or sent. |
| Fake "texts" or "failed text" alerts emailed to the business inbox (a phishing route) | Twilio webhooks must carry a private key (`TWILIO_WEBHOOK_KEY`) once it's set up. |
| The availability address being used to serve other people's JavaScript | Replies only wrap a plain function name. |
| Internal notes, plans and backend code showing on yourpartyporch.com | `_config.yml` keeps `docs/`, `tests/`, `.gs` files and notes off the website. They're still visible in the public GitHub repository. |
| Secret keys in the code | Stripe, Twilio and signing secrets live only in Apps Script Script Properties, never in this repository. A full-history scan on December 14, 2026 found no real keys (only fake test values, listed in `.gitleaksignore`). The Secret scan workflow checks every pull request. |
| Plug-ins or a planted `<base>` tag hijacking pages | Every public page sends `object-src 'none'; base-uri 'self'; upgrade-insecure-requests` in a Content-Security-Policy tag. |
| Staff tools opened by the wrong person | The text inbox, waivers and calendar admin functions check the signed-in Google account against the owner address. |
| Customer text inserted into emails or the inbox page | Booking emails escape every field; the text inbox builds the page with `textContent`, never raw HTML. |

Rate-limit counters use Apps Script's cache and store a one-way fingerprint of
the email address, not the address itself. They expire after about an hour.

## One-time setup after this update

1. Paste the new `google-calendar.gs` into the Apps Script project and save.
2. In the editor, choose `setupTwilioWebhookKey` and click Run. Open the
   Execution log and copy the URL it prints.
3. In the Twilio console, open Phone Numbers, then your Party Porch number. Under
   Messaging, paste that URL into "A message comes in" and save.
4. Deploy, then Manage deployments, then edit the web app, pick New version, and
   Deploy. The website address doesn't change.
5. Text your Twilio number from your phone and check the email still arrives.

Failed-text alerts pick up the key automatically.

## Encryption

- The website, booking script, Formspree, Stripe and Twilio all use HTTPS
  (TLS). The site redirects plain `http://` to `https://`.
- Customer records sit in Google (Calendar, Drive, Script Properties), Stripe and
  Twilio, which encrypt stored data. Protecting those accounts with strong sign-in
  is what matters most.
- The site has no HSTS header and no custom security headers, because GitHub
  Pages can't send them. Putting the domain behind Cloudflare's free proxy
  would add both.

## Still open for the owner (December 14, 2026)

1. This repository is public, so `docs/` (business plan, financial projections,
   session logs) can be read by anyone on GitHub even though the website hides
   them. Either make the repository private (GitHub Pages on a private
   repository needs GitHub Pro) or move those notes to a private repository.
2. Turn on Secret scanning and Push protection: Settings, then Advanced
   Security (free for public repositories).
3. Confirm Settings, then Pages, then "Enforce HTTPS" is ticked.
