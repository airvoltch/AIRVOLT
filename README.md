# AIRVOLT Funding Website

Swiss Modernist fundraising landing page, CHF 100,000 target, Europe/Zurich gallery unlock at 2026-12-22 10:53 CET.

## Included
- Responsive German-language landing page (no public technical specifications).
- Contribution amount selector, CHF 5–10,000.
- TWINT recipient number is copied to the clipboard by the button; selected amount is shown for manual entry in the TWINT app.
- No external TWINT payment link or automatic payment redirect is used through 12 January 2027.
- Cloudflare Worker backend for Stripe Checkout.
- Stripe webhook signature verification and idempotent confirmed-payment counter in Cloudflare KV.
- Funding total only increases after a verified `checkout.session.completed` event with `payment_status=paid`.
- Countdown and timed gallery unlock.
- Gallery intentionally contains no invented/stock imagery. Add only approved original AIRVOLT images.

## Current TWINT flow (through 12 January 2027)
The page copies the recipient number `+41 76 322 79 81` when the visitor presses the TWINT button. The selected CHF amount is shown in the confirmation message, but is not inserted into the TWINT app; the visitor must enter it manually. No payment is processed or confirmed by the website in this manual flow.

## Before accepting money — required
1. Confirm the legal operator (person/company), legal form, full postal address, contact email/phone, and publish accurate legal notice + privacy policy. `public/legal.html` is an incomplete checklist and must be completed.
2. Create/verify a Stripe Switzerland account in the legal operator's name.
3. In Stripe Dashboard, enable TWINT and wait until its capability is `active`. TWINT may require additional merchant verification; a pending capability is not sufficient. Stripe Checkout supports TWINT in Switzerland when enabled.
4. Create a Cloudflare KV namespace and replace the ID in `wrangler.toml`.
5. Set secrets:
   - `wrangler secret put STRIPE_SECRET_KEY`
   - `wrangler secret put STRIPE_WEBHOOK_SECRET`
6. In Stripe Dashboard create webhook endpoint `https://YOUR-DOMAIN/api/stripe-webhook`, subscribe to `checkout.session.completed`, and set the signing secret as `STRIPE_WEBHOOK_SECRET`.
7. Deploy with `npx wrangler deploy`.
8. Test first in Stripe test mode; switch to live keys only after legal, tax, payment, privacy and refund terms are reviewed.

## Deploy
Install Node.js and Wrangler, then:
```bash
npm install -g wrangler
wrangler login
# Create KV namespace and update wrangler.toml with its id:
wrangler kv namespace create FUNDING_KV
wrangler secret put STRIPE_SECRET_KEY
wrangler secret put STRIPE_WEBHOOK_SECRET
wrangler deploy
```

## Original model images
Put the real, approved AIRVOLT images in `public/assets/airvolt/`. Create `public/assets/airvolt/gallery.json`:
```json
[
  {"src":"./model-front.jpg","alt":"AIRVOLT Originalmodell – Frontansicht"},
  {"src":"./model-side.jpg","alt":"AIRVOLT Originalmodell – Seitenansicht"}
]
```
The gallery unlocks at the stated time, but it only displays images listed in this file. It will show “Originalbilder folgen” if none are provided. Do not use generated, stock, or unrelated model images.

## Important notes
- This is a contribution / donation flow, not an investment offer. Do not promise returns, equity, rewards, delivery, or production.
- The displayed progress is sourced from verified Stripe webhook events, not from a hardcoded total.
- The project must not be publicly advertised as accepting payments until all merchant account, TWINT, legal and privacy requirements are complete.
- The countdown date is fixed at 22 December 2026, 10:53, Europe/Zurich (UTC+1).
