# WHM API 1 integration (Next Innovations)

WHM/cPanel is used **only on the server** to provision and manage real hosting
accounts. The browser never sees the WHM token, and no account is created
before Stripe payment is verified.

## Folder structure

```text
next-innovations/
├─ server/
│  ├─ .env.example                 # WHM_HOST / WHM_USERNAME / WHM_API_TOKEN
│  ├─ src/
│  │  ├─ services/
│  │  │  ├─ whm.js                 # WHM API 1 adapter (auth, createacct, suspend,
│  │  │  │                          #   unsuspend, removeacct, listpkgs,
│  │  │  │                          #   create_user_session)
│  │  │  ├─ provisioning.js        # paid-order -> hosting_services -> WHM createacct
│  │  │  ├─ orders.js              # idempotent payment finalisation
│  │  │  └─ stripe.js              # server-only Stripe verification + webhook
│  │  ├─ routes/
│  │  │  ├─ payments.js            # /api/payments/verify-session + webhook
│  │  │  ├─ me.js                  # /api/me/hosting/:id/cpanel-session
│  │  │  └─ admin.js               # /api/admin/whm/*, suspend, terminate
│  │  └─ db.js                     # hosting_services WHM fields + order link
├─ src/
│  ├─ pages/PortalPage.jsx         # animated "Login to cPanel" button
│  └─ styles/portal.css            # orange/black/white CTA styling
└─ INTEGRATION_CONTRACT.md          # frontend/backend API contract
```

## Environment variables (`server/.env`)

```dotenv
WHM_HOST=https://your-whm-hostname:2087
WHM_USERNAME=root
WHM_API_TOKEN=your_whm_api_token_here
# Only for trusted private networks with a self-signed certificate:
WHM_ALLOW_SELF_SIGNED=false
# Legacy fallback (used only when WHM_HOST is empty):
# WHM_BASE_URL=
```

`whm.js` sends `Authorization: whm <username>:<token>` and defaults the port to
`2087`. Secrets are never logged or returned. WHM responses with
`metadata.result === 0` are logged with a safe reason and returned as errors.

## Provisioning flow

1. Customer completes Stripe Checkout.
2. `/api/payments/verify-session` or the signed Stripe webhook verifies payment
   (`payment_status === 'paid'`, ownership and amount checks).
3. `finalizeOrder()` marks the order paid and calls `provisionOrder()`.
4. `provisionHosting()` calls WHM `createacct` with an auto-generated
   8–16 char lowercase alphanumeric username and a strong password.
5. On success, `hosting_services` stores `cpanelUsername`, `domain`,
   `packageName`, `status`, `serverIp` (`ip`/`server`) and keeps the existing
   `orderId` link. On failure/missing credentials the record stays
   `pending_provisioning` and an admin notification is written — no fake IP
   or active status.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/payments/verify-session` | Server verifies Stripe session, then finalizes order |
| POST | `/api/payments/webhook` | Signed webhook; same verified finalization path |
| POST | `/api/me/hosting/:id/cpanel-session` | Ownership-checked WHM `create_user_session` SSO URL |
| GET | `/api/admin/whm/packages` | WHM `listpkgs` (admin, audit logged) |
| GET | `/api/admin/whm/accounts` | WHM `listaccts` (admin) |
| POST | `/api/admin/hosting/:id/terminate` | WHM `removeacct` + local cancellation |
| PATCH | `/api/admin/hosting/:id` with `{"status":"suspended"\|"active"}` | WHM `suspendacct` / `unsuspendacct` |

Admin mutations write to `audit_logs`. Customer SSO is scoped to
`req.user.id`, and only active, provisioned services with a cPanel username
can request a session.

## Frontend client area

`PortalPage.jsx` renders a **Login to cPanel** button on eligible hosting
cards. It posts to `/api/me/hosting/:id/cpanel-session` and opens the returned
one-time WHM SSO URL in a new tab. The button uses the project's orange accent,
a CSS shine/pulse, Three.js portal ambience (`PortalOrb`) and GSAP hover/press
animations (`useCpanelButtonAnimations`). If WHM is not configured the customer
sees a clear message instead of a fake panel URL.
