# Next Innovations — Hosting & Domain Platform

A React 18 + Vite 5 hosting/domain storefront **plus a real server-backed client portal**.
The public website design, Three.js visuals, GSAP animations and all existing pages are preserved.
Accounts, orders, payments, hosting services, domains, invoices and support tickets are now stored in a relational database — not LocalStorage.

---

## 1. Architecture

```
┌──────────────────────────────┐        ┌──────────────────────────────────┐
│ React 18 + Vite 5 (port 5173)│  HTTP  │ Express REST API (port 4000)     │
│ - public pages (unchanged)   │ ─────▶ │ - bcrypt + JWT httpOnly cookie   │
│ - AuthContext / api.js       │        │ - SQLite relational DB           │
│ - Client Portal + Admin      │ ◀───── │ - Stripe / WHM / registrar       │
│ - Three.js + GSAP            │ cookie │ - invoices, tickets, cron        │
└──────────────────────────────┘        └──────────────────────────────────┘
```

- **Frontend:** `src/` — React 18, JavaScript/JSX, Vite 5, CSS, Three.js, GSAP, Context API.
- **Backend:** `server/` — Node.js, Express, SQLite (`better-sqlite3`), REST.
- **Hash routes:** `#/home`, `#/domains`, `#/hosting`, … plus new `#/login`, `#/register`, `#/dashboard`, `#/my-hosting`, `#/my-domains`, `#/invoices`, `#/payments`, `#/support`, `#/profile`, `#/admin`.
- **LocalStorage** is now used only for the shopping cart, watchlist and saved notes/UI preferences. It is **never** the source of truth for accounts, purchases or payments.

The API contract is documented in [`INTEGRATION_CONTRACT.md`](./INTEGRATION_CONTRACT.md).

---

## 2. Quick start

### Prerequisites
- Node.js 20+ (Node 24 tested)
- npm 10+

### Install

```bash
# Frontend dependencies
npm install

# Backend dependencies
npm --prefix server install
```

### Configure

```bash
# Frontend
copy .env.example .env

# Backend
copy server\.env.example server\.env
```

Edit both files. At minimum set `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `FRONTEND_URL` and `VITE_API_URL`.
See the environment table below.

### Run (two terminals)

```bash
# Terminal 1 — backend (http://localhost:4000)
npm run dev:server

# Terminal 2 — frontend (http://localhost:5173)
npm run dev
```

Open `http://localhost:5173`. The public site works even if the backend is offline; checkout shows a clear setup notice instead of fake success.

### Production build

```bash
npm run build          # outputs dist/
npm run server         # starts API with env from server/.env
```

Serve `dist/` behind Nginx/Cloudflare with a proxy for `/api` (or set `VITE_API_URL` to your API domain and enable CORS `FRONTEND_URL`).

### Deploy the frontend to Vercel

Import this repository in Vercel with the project root as the **Root Directory**. Vercel can use the Vite defaults (`npm run build`, output directory `dist`). Add `VITE_API_URL` in the Vercel project environment variables, pointing to the deployed API base URL (for example, `https://api.example.com/api`), then redeploy.

The Express API is a separate service and is not deployed by the static Vite build. It currently stores data in SQLite on local disk, so deploy it on a Node.js host with persistent storage and set its production environment variables, including `FRONTEND_URL` to the Vercel site URL. Do not point the live frontend at `localhost`; for serverless hosting, migrate the API database to a managed persistent database first.

---

## 3. Environment variables

### Frontend (`.env`)

| Variable | Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000/api` | Backend base URL. |

### Backend (`server/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port. |
| `FRONTEND_URL` | `http://localhost:5173` | CORS origin + payment return URL. |
| `JWT_SECRET` | long random string | Signs session cookies. **Change in production.** |
| `ADMIN_EMAIL` | `admin@nextinnovations.local` | Seeded admin login. |
| `ADMIN_PASSWORD` | strong password | Seeded admin password (bcrypt hashed in DB). |
| `DATABASE_PATH` | `./data/next-innovations.db` | SQLite file. |
| `STRIPE_SECRET_KEY` | `sk_test_...` | Enables real Checkout sessions. Without it, checkout returns `PAYMENTS_NOT_CONFIGURED`. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | Verifies webhook signatures. Mandatory for production. |
| `WHM_HOST` | `https://whm.example.com:2087` | WHM API 1 host (port `2087` added automatically). |
| `WHM_USERNAME` | `root` | WHM API token owner. |
| `WHM_API_TOKEN` | `...` | WHM token (server-only; never sent to browser). |
| `WHM_ALLOW_SELF_SIGNED` | `false` | Set `true` only on a trusted private network with a self-signed cert. |
| `REGISTRAR_BASE_URL` | `https://api.namecheap.com/xml.response` | Registrar XML endpoint. |
| `REGISTRAR_API_KEY` / `REGISTRAR_API_SECRET` | `...` | Registrar credentials. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | mail account | Verification / reset emails. Without SMTP, links are logged to console in dev mode. |
| `DEV_MODE` | `true` / `false` | Dev-only reset token in the forgot-password response. Set `false` in production. |
| `TAX_RATE` | `0` | Optional tax multiplier used by the server when calculating totals. |

> **No credentials = no fake data.** Missing Stripe → checkout blocked. Missing WHM/registrar → services show **Pending Provisioning** until an admin provisions them after configuring the integration.

---

## 4. Database

SQLite is used as the zero-config relational database. Tables:

`customers`, `hosting_plans`, `domain_pricing`, `products`, `orders`, `order_items`, `payments`, `hosting_services`, `domain_registrations`, `invoices`, `support_tickets`, `ticket_messages`, `notifications`, `audit_logs`.

The schema uses foreign keys, indexes and WAL. Hosting plans, TLD pricing and products are seeded from the existing `src/data/siteData.js` values. An admin account is seeded from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

To move to PostgreSQL later, port `server/src/db.js` to `pg` and keep the same table/column names; all queries are plain SQL with `?` placeholders.

---

## 5. Payment integration (Stripe)

1. Create a Stripe account and get test keys from <https://dashboard.stripe.com/apikeys>.
2. Put `sk_test_...` in `server/.env` → `STRIPE_SECRET_KEY`.
3. In Stripe Dashboard → Developers → Webhooks → Add endpoint:
   `http://localhost:4000/api/payments/webhook` (use your public API URL in production).
   Select events:
   - `checkout.session.completed`
   - `payment_intent.payment_failed`
   - `charge.refunded`
4. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
5. For local webhook testing use `stripe listen --forward-to localhost:4000/api/payments/webhook`.
6. Test with Stripe card `4242 4242 4242 4242`, any future expiry, any CVC.

**Flow:** cart → login/register → `POST /checkout/session` → Stripe-hosted payment page → Stripe redirects to `#/payment-return?session_id=...` → `POST /payments/verify-session` re-fetches the session from Stripe → only then order + payment + invoice are written and provisioning is queued. The webhook is the authoritative source for paid/failed/refunded states and verifies the signature with `STRIPE_WEBHOOK_SECRET`.

Supported payment states: `pending`, `successful` (paid), `failed`, `refunded`.

---

## 6. WHM / cPanel provisioning

- Set `WHM_HOST`, `WHM_USERNAME` and `WHM_API_TOKEN` in `server/.env` (`WHM_BASE_URL` still works as a legacy fallback).
- Create the token in WHM → Home → API Tokens with privileges for `createacct`, `suspendacct`, `unsuspendacct`, `removeacct`, `listaccts`, `listpkgs` and `create_user_session`.
- After confirmed payment, `server/src/services/provisioning.js` calls WHM `createacct`. Real cPanel username, package, server hostname and IP returned by WHM are stored and shown in **My Hosting**.
- **Login to cPanel** uses WHM `create_user_session` to create a short-lived, single-use cPanel login URL. WHM credentials/tokens are never exposed to React.
- Without credentials: status is `pending_provisioning` and the portal shows an explicit banner — no fake usernames, IPs or panel links.

---

## 7. Domain registrar integration

- The adapter in `server/src/services/registrar.js` uses a Namecheap-compatible XML API.
- Set `REGISTRAR_BASE_URL`, `REGISTRAR_API_KEY`, `REGISTRAR_API_SECRET`.
- After confirmed payment, the domain is registered through the registrar API; registration/expiry dates and registrar name come from the provider response.
- DNS records and nameservers are only shown after the registrar confirms them. No fake DNS rows are generated.
- Admin can retry via **Domains → Register Now** once credentials are configured.

---

## 8. Email (verification & password reset)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Verification and reset links are emailed. Without SMTP, links are printed to the backend console in `DEV_MODE`, and forgot-password returns a `devToken` so you can complete the flow locally. Set `DEV_MODE=false` in production.

---

## 9. Default admin

On first boot the backend seeds:

- Email: value of `ADMIN_EMAIL` (default `admin@nextinnovations.local`)
- Password: value of `ADMIN_PASSWORD` (default `admin12345` — **change it immediately**)

Visit `#/admin` after logging in. Every admin mutation is written to `audit_logs` with admin ID, action, target and IP.

---

## 10. Customer workflow

1. Customer selects hosting/domain → cart (LocalStorage cache only).
2. `#/register` or `#/login` — protected routes use the existing hash router.
3. `#/checkout` → backend creates a Stripe Checkout session.
4. Payment happens on Stripe; frontend never marks anything paid.
5. Webhook / session verification on the server → order + invoice + payment rows.
6. Provisioning via WHM/registrar (or `pending_provisioning`).
7. Customer returns to `#/dashboard` and sees real hosting, domains, orders, invoices and payments.
8. Renewals are tracked by a daily cron job with notifications; manual renewal creates a new Stripe session. Recurring charges are never enabled without explicit authorization.

---

## 11. Security notes

- Passwords hashed with bcrypt; JWT in `httpOnly`, `SameSite=Lax` (`Strict` in production) cookie.
- Rate limiting on login, registration and password reset.
- Role-based authorization: `customer` / `admin`.
- Customer data isolation: every `/me/*` query is filtered by the authenticated customer ID.
- Webhook signature verification with Stripe's official SDK.
- Input validation with zod.
- Audit logs for admin actions.
- All provider credentials live only in `server/.env`; never in React code or `VITE_*` variables.

---

## 12. Testing checklist

- [ ] `npm run build` succeeds.
- [ ] Register, verify email (or dev link), login, logout.
- [ ] Protected hash routes redirect anonymous users to `#/login`.
- [ ] Add plan to cart → checkout requires login.
- [ ] Stripe test payment → `#/payment-return` shows **server verified** success.
- [ ] Order, invoice and payment appear in the portal.
- [ ] With WHM configured: hosting account + cPanel session works; otherwise Pending Provisioning.
- [ ] With registrar configured: domain registration appears with real dates; otherwise Pending Provisioning.
- [ ] Download PDF invoice.
- [ ] Admin: customers, orders, payments, tickets, plans, audit log.
- [ ] Responsive layouts at 1280 / 900 / 600 / 375 px.

---

## 13. Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Checkout is offline" | Run `npm run dev:server`; check `VITE_API_URL`. |
| "Payments are not configured" | Add `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` to `server/.env` and restart. |
| Webhook fails locally | Use `stripe listen --forward-to localhost:4000/api/payments/webhook` and set the printed secret. |
| Pending Provisioning forever | Add WHM/registrar credentials, then use admin **Provision Now / Register Now**. |
| Login cookie not sent | Use the same origin scheme (httplocalhost or https/domain) and keep `credentials: 'include'`. |
| Build fails on missing portal CSS | Ensure all new files from the portal/admin workstreams are present, then rerun `npm run build`. |
