# Next Innovations — Client Portal Integration Contract

This file is the single source of truth for the backend/frontend boundary. All modules must match it exactly.

## Base URL
`import.meta.env.VITE_API_URL || 'http://localhost:4000/api'`

All requests use `credentials: 'include'` (httpOnly cookie `ni_session`). JSON body unless stated.

## Error shape
`{ error: string, code?: string, fields?: Record<string,string> }` with appropriate HTTP status.

## Auth routes (public)
| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{fullName, email, phone, password, confirmPassword}` | `{user}` |
| POST | `/auth/login` | `{email, password}` | `{user}` |
| POST | `/auth/logout` | – | `{ok:true}` |
| GET | `/auth/me` | – | `{user}` (401 if anon) |
| POST | `/auth/forgot-password` | `{email}` | `{ok:true, devToken?:string}` |
| POST | `/auth/reset-password` | `{token, password, confirmPassword}` | `{ok:true}` |
| GET | `/auth/verify-email?token=...` | – | redirect to `${FRONTEND_URL}/#/login?verified=1` |

`user = {id, fullName, email, phone, role, emailVerified, createdAt}`

## Public catalog
`GET /catalog` → `{hostingPlans:[{id,name,price,cycle,features,popular}], domains:[{tld,register,renew,category}], products:[{id,name,price,cycle}]}`

## Customer routes (require `customer` or `admin`)
| Method | Path | Response |
| --- | --- | --- |
| GET | `/me/overview` | `{stats:{services,activeHosting,activeDomains,pendingOrders,renewals}, recentTransactions:[], upcomingRenewals:[]}` |
| GET | `/me/hosting` | `{items:[{id,plan,domain,username,server,ip,diskUsedGb,diskLimitGb,bandwidthUsedGb,bandwidthLimitGb,purchaseDate,expiryDate,renewalDate,status,provisioningState,canOpenPanel}]}` |
| GET | `/me/domains` | `{items:[{id,domainName,tld,registrationDate,expiryDate,renewalDate,registrar,status,autoRenew,provisioningState}]}` |
| GET | `/me/orders` | `{items:[{id,date,total,status,items:[]}]}` |
| GET | `/me/invoices` | `{items:[{id,orderId,number,date,total,status,pdfUrl}]}` |
| GET | `/me/payments` | `{items:[{id,orderId,method,amount,status,createdAt,reference}]}` |
| GET | `/me/notifications` | `{items:[{id,title,message,read,createdAt}]}` |
| GET | `/me/tickets` | `{items:[{id,subject,status,createdAt,lastMessage,messages:[{id,author,body,createdAt}]}]}` |
| POST | `/me/tickets` | `{subject,message}` → `{item}` |
| POST | `/me/tickets/:id/messages` | `{message}` → `{item}` |
| PATCH | `/me/profile` | `{fullName,phone,company}` → `{user}` |
| POST | `/me/notifications/:id/read` | `{ok:true}` |

## Checkout / payments
| Method | Path | Notes |
| --- | --- | --- |
| POST | `/checkout/session` | Body `{items:[{id,name,price,qty,cycle}], promoCode, currency}` → `{url, sessionId, configured:true}`. If Stripe unconfigured → HTTP 503 `{error, code:'PAYMENTS_NOT_CONFIGURED'}`. Creates a `pending` order in DB. |
| POST | `/payments/verify-session` | Body `{sessionId}` → `{order}` after re-fetching session from Stripe and confirming `payment_status==='paid'`. Idempotent. |
| POST | `/payments/webhook` | Raw body, Stripe signature verification. Handles `checkout.session.completed`, `payment_intent.payment_failed`, `charge.refunded`. Creates order/invoice on paid. |
| GET | `/invoices/:id/pdf` | Auth + ownership check → PDF stream. |
| POST | `/renew/session` | Body `{type:'hosting'|'domain', id}` → `{url, sessionId}` via Stripe; creates pending renewal payment. |
| GET | `/integrations/status` | `{stripe, whm, registrar, smtp}` booleans (auth required). |

Customer cannot create a paid order from the frontend. Frontend must redirect to `url` returned by `/checkout/session` and only display success after `/payments/verify-session` succeeds.

## Provisioning adapters (server only)
- `WHM_HOST`, `WHM_USERNAME`, `WHM_API_TOKEN` → `createacct`, `create_user_session` (cPanel single sign-on), `suspendacct`, `unsuspendacct`, `removeacct`, `listpkgs`. (`WHM_BASE_URL` is a legacy fallback.)
- `REGISTRAR_API_KEY`, `REGISTRAR_API_SECRET`, `REGISTRAR_BASE_URL` → register/renew domain, DNS records, nameservers. Namecheap-compatible XML API shape.
- Missing creds → set `provisioning_state='pending_provisioning'`, `status='pending'`, create admin notification. Never expose tokens to frontend; never show fake usernames/IPs/DNS.

## Admin routes (require `admin`)
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/overview` | counts + recent activity |
| GET | `/admin/customers` | list with order totals |
| GET | `/admin/orders` | all orders |
| GET | `/admin/payments` | all payments |
| GET | `/admin/invoices` | all invoices |
| GET | `/admin/hosting` | all hosting services |
| GET | `/admin/domains` | all domain registrations |
| GET | `/admin/tickets` | all tickets |
| GET | `/admin/audit-logs` | last 200 actions |
| GET | `/admin/plans` | hosting plans + domain pricing |
| PATCH | `/admin/orders/:id` | `{status}` |
| PATCH | `/admin/payments/:id` | `{status}` |
| PATCH | `/admin/hosting/:id` | `{status}` (active/suspended/cancelled) → calls WHM suspend/unsuspend |
| PATCH | `/admin/domains/:id` | `{status, autoRenew}` |
| POST | `/admin/hosting/:id/provision` | calls WHM adapter |
| POST | `/admin/domains/:id/register` | calls registrar adapter |
| PATCH | `/admin/tickets/:id` | `{status, assignedTo}` |
| POST | `/admin/tickets/:id/messages` | `{message}` |
| POST | `/admin/notifications` | `{customerId, title, message}` |
| POST | `/admin/plans` | `{name,price,cycle,features}` |
| PATCH | `/admin/plans/:id` | `{price,status}` |
| GET | `/admin/integrations` | config booleans + masked values |

Every admin mutation writes an `audit_logs` row with admin id, action, target, timestamp, IP.

## Frontend module interfaces
- `src/services/api.js` exports `api` with `get(path)`, `post(path, body)`, `patch(path, body)`, `del(path)`, and `ApiError`.
- `src/context/AuthContext.jsx` exports `AuthProvider`, `useAuth()` → `{user, loading, backendOnline, isAuthenticated, isAdmin, login, register, logout, refresh, forgotPassword, resetPassword}`.
- `src/pages/AuthPages.jsx` exports named `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`; each accepts `{onNavigate}`.
- `src/pages/PortalPage.jsx` default export `PortalPage({onNavigate, section})`; uses `useAuth()` + `api`; handles all portal sections itself.
- `src/pages/AdminPage.jsx` default export `AdminPage({onNavigate})`; uses `useAuth()` + `api`; admin-only.
- `src/components/PortalOrb.jsx` default export a Three.js animated orb/globe canvas used on portal/auth screens.
- `src/styles/portal.css` holds all new portal/auth/admin styles (orange #ff6a1a, black #050507, white). Reuse existing `.card`, `.btn`, `.input-dark`, `.nav-badge`, `.section-kicker` tokens where possible.

## Hash routes to add (preserve all existing ones)
`#/register`, `#/login`, `#/forgot-password`, `#/reset-password`, `#/dashboard`, `#/my-services`, `#/my-hosting`, `#/my-domains`, `#/orders`, `#/invoices`, `#/payments`, `#/support`, `#/profile`, `#/admin`.
Existing: home, domains, hosting, wordpress, email, marketing, security, transfer, help, account, checkout.

## Rules
- LocalStorage only for cart, UI prefs, theme; never for orders/payments/services as source of truth.
- No fake payment success, no fake hosting credentials, no fake DNS records.
- All customer queries filtered by authenticated customer id.
