# TLC INFRATECH

Direct-to-site construction materials storefront. Pure black editorial front end, iOS liquid-glass
interfaces, Supabase-backed orders with realtime delivery tracking, UPI payment checks, a staff
console, an owner analytics console, and a free Nodemailer email layer.

Owned and operated by Tanishq Lamba · Panipat, Haryana.

---

## Run it

```bash
npm install
cp .env.example .env      # optional: add Supabase + SMTP keys
npm run dev               # http://127.0.0.1:5173
```

With no keys the app runs in **preview mode**: accounts, cart, checkout, orders, owner console and live
tracker all work and persist in `localStorage` for that browser. No errors, no external calls needed.

Production:

```bash
npm run build
npm start
```

---

## Accounts and roles

There are three roles: **owner**, **staff** and **customer**. There are no demo accounts.

| Role | Can do |
| --- | --- |
| Customer | Own account, cart, checkout, own orders, own payment status, own change history |
| Staff | Dispatch stages, payment checks, cancel orders, materials, edit and delete customers |
| Owner | Everything, plus add/remove staff and customers, sales analytics, settings |

The owner account is `tanishqlamba16@gmail.com`. The password is set with `OWNER_PASSWORD_HASH`
in `.env` (server only) or in Supabase Auth for live mode. It never goes into the browser bundle.
In live mode the owner is the Supabase Auth user whose `profiles.role` is `owner`.

Staff and customer accounts are created and deleted on the server through `/api/admin/team` with
the service role key. Only the owner can call it.

### Google sign in

The account sheet has **Continue with Google** for customers and staff. To turn it on:

1. In Google Cloud, create an OAuth client of type **Web application**.
2. Add `https://<project-ref>.supabase.co/auth/v1/callback` as the redirect URI.
3. In Supabase open **Authentication → Sign In / Providers → Google**, paste the client ID and the
   client secret, and enable it.
4. Add `https://your-site.onrender.com` to **Authentication → URL Configuration** as the site URL,
   and the same address plus `/orders` to the redirect list.

Sign-in sessions are stored on the device, so a person stays signed in until they sign out. The same
web build can be wrapped for Android and Apple later (for example with Capacitor); the layout already
uses safe-area padding and a standalone web app manifest.

Customers create their own account, receive a 6-digit code, then place orders and follow the live
tracker. In preview mode the OTP is shown in the account sheet and printed in the server console.

---

## Pages

- `/` — editorial hero, core materials, statement banner, bulk structural, yard and dispatch hub.
- `/shop` — full catalogue with category filters.
- `/track` — live six-stage delivery timeline by order code.
- `/orders` — account order history with inline trackers.
- `/checkout` — server-verified totals, GST and yard delivery.
- `/staff` — staff console: dispatch, payment checks, materials, customer edits. Hidden from the
  public and shows a 404 page unless an owner or staff account is signed in.
- `/owner` — owner console: dispatch, payment approvals, sales and analytics, customers, staff,
  materials and settings. Hidden from the public and shows a 404 page unless the owner is signed in.
- `/reset-password` — email reset link target.

---

## Email (free, no card)

Pick one provider in `.env`:

**Brevo free tier — 300 emails/day**
1. Create an account at brevo.com.
2. Open *SMTP & API → SMTP*.
3. Set `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` (login
   email), `SMTP_PASS` (SMTP key), and `SMTP_FROM`.

**Gmail App Password — free**
1. Turn on 2-Step Verification in your Google Account.
2. Create an *App password*.
3. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER`,
   `SMTP_PASS`, and `SMTP_FROM="TLC INFRATECH <your-gmail-address>"`. Gmail requires the sender
   address to match the signed-in Gmail account.

Supabase Auth email (sign-up code and password reset) uses the same sender. Set it in Supabase:
**Authentication → Emails → SMTP Settings** with host `smtp.gmail.com`, port `587`, the Gmail
address, and the App password. Then edit the Confirmation template to show `{{ .Token }}` and keep
**Email OTP Length** at 6.

Routes that send mail:

| Route | Purpose |
| --- | --- |
| `POST /api/auth/signup` | creates the pending account and emails the OTP |
| `POST /api/auth/verify-otp` | verifies the 6-digit code (max 5 attempts, 10 min) |
| `POST /api/auth/forgot-password` | emails a 15-minute reset link |
| `POST /api/auth/reset-password` | sets the new password from the hashed token |
| `POST /api/orders/notify` | order confirmation and every delivery milestone |
| `POST /api/orders/quote` | canonical server price recalculation |

If SMTP is not configured, mail prints to the server console and the code or reset link is shown in
the app. In `NODE_ENV=production` the code is never returned by the API.

---

## Supabase

1. Create a free project at supabase.com.
2. Run `supabase/schema.sql` in the SQL editor.
3. Copy the project URL and anon key into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Sign up once as `tanishqlamba16@gmail.com`, then run:
   ```sql
   update public.profiles set role = 'owner' where email = 'tanishqlamba16@gmail.com';
   ```
5. Confirm email OTP delivery in Supabase Auth uses the `{{ .Token }}` template if you want the
   in-app code step.

The client switches to Supabase automatically when both variables exist. Realtime is enabled on
`orders`, `delivery_logs`, `payments` and `order_events`. The console also polls while the page is
visible and refreshes when the phone wakes or reconnects, so payment checks appear without a manual
reload.

### Security model

- RLS on `profiles`, `materials`, `orders`, `order_items`, `delivery_logs`.
- Customers read only their own profile and orders. Only `is_owner()` reads all orders and writes
  inventory or delivery stages.
- Clients cannot write `orders.total`, `gst`, `delivery` or `subtotal`: the values are zeroed on
  insert and recomputed from validated line items by a trigger.
- `order_items` prices are overwritten from `materials` in a `BEFORE INSERT` trigger, so a tampered
  browser payload is rejected or corrected at the database.
- `role` is not updateable by clients (column privilege revoked); promote the owner in SQL.
- `payments` and `order_events` are append-only for customers. The actor and role on every order
event come from the session by trigger, not from the browser.
- A `BEFORE UPDATE` trigger blocks `Dispatched`, `On the Way` and `Reached` until the payment is
  marked `verified`. The browser also shows those buttons as locked.
- Server routes validate every payload with Zod, sanitise strings, rate-limit OTP, reset and email
  routes, cap JSON bodies at 64 KB, and set security headers. React escapes output; email HTML is
  escaped separately.

---

## Payments (UPI)

The store collects money by UPI ID `7495014798@fam` and shows a QR code at checkout and in the
order tracker. The customer pays, then sends the UTR reference (12 digits).

```
Payment pending → Payment under check → Payment verified
                                     → Payment rejected (customer sends it again)
```

Owner and staff check the reference in **Payment approvals**, against the bank app. Only then does
the green tick appear for the customer and the dispatch stages open. Gateway payments (Razorpay,
Cashfree) are not connected.

## Data retention

The owner can archive a month in **Sales and analytics**. Archiving hides the month from the live
list and keeps every order, payment and event. Monthly history is kept for 10 years
(`settings.retention_years`). No order is deleted. Custom date ranges are not stored.

## Delivery stages

`Waiting → Loading the Material → Dispatching → Dispatched → On the Way → Reached`

Each owner tap writes a timestamped `delivery_logs` row and a customer email. The customer tracker
updates through Supabase Realtime (or instantly in preview mode, including across browser tabs).

---

## Project map

```
src/
  lib/store.ts          data layer, price engine, Supabase + localStorage dual mode
  lib/StoreProvider.tsx auth, cart, orders, realtime
  components/           header, glass sheets, cart, account, tracker
  components/Payment.tsx UPI QR, UTR form, payment badge
  components/OrderHistory.tsx  who changed what, when
  lib/analytics.ts      month/day series, totals, breakdowns
  pages/                home, shop, checkout, track, orders, staff, owner, reset
server/
  index.ts              Express API + Vite middleware / static production server
  mailer.ts             Nodemailer transport + HTML templates
  admin.ts              owner-only team API (service role key)
  authStore.ts          file-persisted OTP and reset records (scrypt passwords)
  catalog.ts            canonical price catalogue for checkout
supabase/schema.sql     tables, RLS, payment gate, audit triggers, realtime, seed
```

---

## Deploy on Render (free)

1. Push this folder to a GitHub repo.
2. In Render: **New → Blueprint**, pick the repo. `render.yaml` is read automatically.
3. Paste the env values Render asks for: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `OWNER_PASSWORD_HASH` and the SMTP values.
4. Deploy. Health check is `/api/health` (`"mail":"smtp"` means the mail settings are loaded).
   The free plan sleeps after 15 minutes of no traffic and wakes on the next request.

> **Render free tier and email:** Render blocks outbound traffic to SMTP ports 25, 465 and 587 on
> free web services. Supabase Auth email (sign-up code and password reset) still sends because
> Supabase's servers deliver it. Order notification email from the Render server needs either a paid
> Render instance or an HTTPS email API (for example Brevo) instead of SMTP.

`VITE_*` values are read at build time, so change them and rebuild if the Supabase project moves.
