/**
 * Authenticated customer routes. EVERY query is scoped to req.user.id.
 * A customer can never read or mutate another customer's resources.
 */
import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { asyncWrapper, requireAuth } from '../middleware/auth.js'
import { fail, now, parseJson, publicUser, zodFields, money, minorUnits, convertUsd, normalizeCurrency, newId } from '../utils.js'
import { createRenewalSession } from '../services/renewals.js'
import { stripeConfigured } from '../services/stripe.js'
import { isConfigured as whmConfigured, createUserSession } from '../services/whm.js'
import { isConfigured as registrarConfigured } from '../services/registrar.js'
import { mailerConfigured } from '../services/mailer.js'

const router = Router()
router.use(requireAuth)
router.get('/me/overview', (req, res) => {
  const uid = req.user.id
  const servicesCount = db.prepare('SELECT COUNT(*) AS c FROM hosting_services WHERE customerId = ?').get(uid).c
  const activeHosting = db.prepare("SELECT COUNT(*) AS c FROM hosting_services WHERE customerId = ? AND status = 'active'").get(uid).c
  const activeDomains = db.prepare("SELECT COUNT(*) AS c FROM domain_registrations WHERE customerId = ? AND status = 'active'").get(uid).c
  const pendingOrders = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE customerId = ? AND status = 'pending'").get(uid).c
  const soon = new Date(Date.now() + 30 * 86400000).toISOString()
  const renewals = db.prepare(
    "SELECT COUNT(*) AS c FROM hosting_services WHERE customerId = ? AND expiryDate IS NOT NULL AND expiryDate <= ? AND status != 'cancelled'",
  ).get(uid, soon).c + db.prepare(
    "SELECT COUNT(*) AS c FROM domain_registrations WHERE customerId = ? AND expiryDate IS NOT NULL AND expiryDate <= ? AND status != 'cancelled'",
  ).get(uid, soon).c

  const recentTransactions = db.prepare(`
    SELECT id, createdAt AS date, total, status
    FROM orders WHERE customerId = ? ORDER BY createdAt DESC LIMIT 10
  `).all(uid)

  const upcomingRenewals = [
    ...db.prepare(`
      SELECT id, plan AS name, expiryDate, renewalDate, 'hosting' AS type
      FROM hosting_services WHERE customerId = ? AND expiryDate IS NOT NULL AND status != 'cancelled' ORDER BY expiryDate ASC LIMIT 10
    `).all(uid),
    ...db.prepare(`
      SELECT id, domainName AS name, expiryDate, renewalDate, 'domain' AS type
      FROM domain_registrations WHERE customerId = ? AND expiryDate IS NOT NULL AND status != 'cancelled' ORDER BY expiryDate ASC LIMIT 10
    `).all(uid),
  ].sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate)).slice(0, 10)

  return res.json({
    stats: { services: servicesCount, activeHosting, activeDomains, pendingOrders, renewals },
    recentTransactions,
    upcomingRenewals,
  })
})

router.get('/me/hosting', (req, res) => {
  const items = db.prepare('SELECT * FROM hosting_services WHERE customerId = ? ORDER BY createdAt DESC').all(req.user.id)
    .map((row) => ({
      id: row.id,
      plan: row.plan,
      domain: row.domain,
      username: row.username,
      cpanelUsername: row.cpanelUsername || row.username,
      packageName: row.packageName || row.planId || row.plan,
      server: row.server,
      ip: row.ip,
      serverIp: row.serverIp || row.ip,
      diskUsedGb: row.diskUsedGb,
      diskLimitGb: row.diskLimitGb,
      bandwidthUsedGb: row.bandwidthUsedGb,
      bandwidthLimitGb: row.bandwidthLimitGb,
      purchaseDate: row.purchaseDate,
      expiryDate: row.expiryDate,
      renewalDate: row.renewalDate,
      status: row.status,
      provisioningState: row.provisioningState,
      canOpenPanel: Boolean(row.username && row.status === 'active'),
    }))
  return res.json({ items })
})

router.get('/me/domains', (req, res) => {
  const items = db.prepare('SELECT * FROM domain_registrations WHERE customerId = ? ORDER BY createdAt DESC').all(req.user.id)
    .map((row) => ({
      id: row.id,
      domainName: row.domainName,
      tld: row.tld,
      registrationDate: row.registrationDate,
      expiryDate: row.expiryDate,
      renewalDate: row.renewalDate,
      registrar: row.registrar,
      status: row.status,
      autoRenew: Boolean(row.autoRenew),
      provisioningState: row.provisioningState,
    }))
  return res.json({ items })
})

router.get('/me/orders', (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE customerId = ? ORDER BY createdAt DESC').all(req.user.id)
  const itemStmt = db.prepare('SELECT name, price, qty, cycle FROM order_items WHERE orderId = ? ORDER BY rowid')
  const items = orders.map((order) => ({
    id: order.id,
    date: order.createdAt,
    total: order.total,
    status: order.status,
    items: itemStmt.all(order.id),
  }))
  return res.json({ items })
})

router.get('/me/invoices', (req, res) => {
  const items = db.prepare('SELECT * FROM invoices WHERE customerId = ? ORDER BY createdAt DESC').all(req.user.id)
    .map((row) => ({
      id: row.id,
      orderId: row.orderId,
      number: row.number,
      date: row.date,
      total: row.total,
      status: row.status,
      pdfUrl: `/api/invoices/${row.id}/pdf`,
    }))
  return res.json({ items })
})

router.get('/me/payments', (req, res) => {
  const items = db.prepare('SELECT * FROM payments WHERE customerId = ? ORDER BY createdAt DESC').all(req.user.id)
    .map((row) => ({
      id: row.id,
      orderId: row.orderId,
      method: row.method,
      amount: row.amount,
      status: row.status,
      createdAt: row.createdAt,
      reference: row.reference,
    }))
  return res.json({ items })
})

router.get('/me/notifications', (req, res) => {
  const items = db.prepare('SELECT * FROM notifications WHERE customerId = ? ORDER BY createdAt DESC LIMIT 100').all(req.user.id)
    .map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      read: Boolean(row.read),
      createdAt: row.createdAt,
    }))
  return res.json({ items })
})

router.post('/me/notifications/:id/read', (req, res) => {
  const row = db.prepare('SELECT customerId FROM notifications WHERE id = ?').get(req.params.id)
  if (!row || row.customerId !== req.user.id) return fail(res, 404, 'Notification not found', 'NOT_FOUND')
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND customerId = ?').run(req.params.id, req.user.id)
  return res.json({ ok: true })
})

router.get('/me/tickets', (req, res) => {
  const tickets = db.prepare('SELECT * FROM support_tickets WHERE customerId = ? ORDER BY updatedAt DESC').all(req.user.id)
  const msgStmt = db.prepare('SELECT id, author, body, createdAt FROM ticket_messages WHERE ticketId = ? ORDER BY createdAt ASC')
  const lastStmt = db.prepare('SELECT body FROM ticket_messages WHERE ticketId = ? ORDER BY createdAt DESC LIMIT 1')
  const items = tickets.map((ticket) => {
    const messages = msgStmt.all(ticket.id)
    const last = lastStmt.get(ticket.id)
    return {
      id: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      createdAt: ticket.createdAt,
      lastMessage: last?.body || '',
      messages,
    }
  })
  return res.json({ items })
})

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(3).max(5000),
})
router.post('/me/tickets', (req, res) => {
  const parsed = ticketSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Please check the ticket fields.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const { subject, message } = parsed.data
  const ticketId = newId('tkt')
  const msgId = newId('msg')
  const createdAt = now()
  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO support_tickets (id, customerId, subject, status, createdAt, updatedAt)
      VALUES (?, ?, ?, 'open', ?, ?)
    `).run(ticketId, req.user.id, subject, createdAt, createdAt)
    db.prepare(`
      INSERT INTO ticket_messages (id, ticketId, authorId, author, role, body, createdAt)
      VALUES (?, ?, ?, ?, 'customer', ?, ?)
    `).run(msgId, ticketId, req.user.id, req.user.fullName || 'Customer', message, createdAt)
  })
  tx()
  return res.status(201).json({
    item: { id: ticketId, subject, status: 'open', createdAt, lastMessage: message,
      messages: [{ id: msgId, author: req.user.fullName || 'Customer', body: message, createdAt }] },
  })
})

const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) })
router.post('/me/tickets/:id/messages', (req, res) => {
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ? AND customerId = ?').get(req.params.id, req.user.id)
  if (!ticket) return fail(res, 404, 'Ticket not found', 'NOT_FOUND')
  const parsed = messageSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Message is required.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const message = parsed.data.message
  const msgId = newId('msg')
  const createdAt = now()
  db.prepare(`
    INSERT INTO ticket_messages (id, ticketId, authorId, author, role, body, createdAt)
    VALUES (?, ?, ?, ?, 'customer', ?, ?)
  `).run(msgId, ticket.id, req.user.id, req.user.fullName || 'Customer', message, createdAt)
  db.prepare("UPDATE support_tickets SET status = CASE WHEN status = 'closed' THEN 'open' ELSE status END, updatedAt = ? WHERE id = ?")
    .run(createdAt, ticket.id)
  const messages = db.prepare('SELECT id, author, body, createdAt FROM ticket_messages WHERE ticketId = ? ORDER BY createdAt ASC').all(ticket.id)
  return res.json({ item: { id: ticket.id, subject: ticket.subject, status: ticket.status === 'closed' ? 'open' : ticket.status, createdAt: ticket.createdAt, lastMessage: message, messages } })
})

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(120).optional(),
})
router.patch('/me/profile', (req, res) => {
  const parsed = profileSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Please check your profile fields.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const current = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.user.id)
  const fullName = parsed.data.fullName ?? current.fullName
  const phone = parsed.data.phone ?? current.phone
  const company = parsed.data.company ?? current.company
  db.prepare('UPDATE customers SET fullName = ?, phone = ?, company = ?, updatedAt = ? WHERE id = ?')
    .run(fullName, phone, company, now(), req.user.id)
  const user = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.user.id)
  return res.json({ user: publicUser(user) })
})

router.get('/integrations/status', (_req, res) => {
  return res.json({
    stripe: stripeConfigured(),
    whm: whmConfigured(),
    registrar: registrarConfigured(),
    smtp: mailerConfigured(),
  })
})

const renewSchema = z.object({ type: z.enum(['hosting', 'domain']), id: z.string().min(1) })
router.post('/renew/session', asyncWrapper(async (req, res) => {
  const parsed = renewSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid renewal request.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const result = await createRenewalSession({
    type: parsed.data.type,
    id: parsed.data.id,
    customer: req.user,
    currency: normalizeCurrency(req.body?.currency),
  })
  if (result.error === 'NOT_FOUND') return fail(res, 404, 'Service not found', 'NOT_FOUND')
  if (result.error === 'INVALID_TYPE') return fail(res, 400, 'Invalid renewal type', 'VALIDATION_ERROR')
  if (result.error === 'PRICE_UNAVAILABLE') return fail(res, 409, 'Renewal price is not configured for this service.', 'PRICE_UNAVAILABLE')
  if (!result.configured) return fail(res, 503, 'Stripe is not configured. Add STRIPE_SECRET_KEY to the server .env.', 'PAYMENTS_NOT_CONFIGURED')
  return res.json({ url: result.url, sessionId: result.sessionId })
}))

/** One-time cPanel SSO (server-side WHM API token only). */
router.post('/me/hosting/:id/cpanel-session', asyncWrapper(async (req, res) => {
  const row = db.prepare('SELECT * FROM hosting_services WHERE id = ? AND customerId = ?').get(req.params.id, req.user.id)
  if (!row) return fail(res, 404, 'Hosting service not found', 'NOT_FOUND')
  if (!row.username || row.status !== 'active') {
    return fail(res, 409, 'cPanel access is not available until this service is active and provisioned.', 'NOT_READY')
  }
  if (!whmConfigured()) {
    return fail(res, 503, 'WHM is not configured. Ask an administrator to configure WHM credentials.', 'WHM_NOT_CONFIGURED')
  }
  const result = await createUserSession({ username: row.username, service: 'cpaneld' })
  if (!result.configured) return fail(res, 503, 'WHM is not configured.', 'WHM_NOT_CONFIGURED')
  if (!result.ok || !result.url) {
    console.error('[me.cpanel-session] WHM session failed', { serviceId: row.id, reason: result.error || 'no url' })
    return fail(res, 502, result.error || 'Could not create a cPanel session.', 'WHM_ERROR')
  }
  return res.json({ url: result.url, expiresInSeconds: result.expiresInSeconds || null })
}))

/** Allow customers to toggle auto-renew for their own domain (ownership-checked). */
router.patch('/me/domains/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM domain_registrations WHERE id = ? AND customerId = ?').get(req.params.id, req.user.id)
  if (!row) return fail(res, 404, 'Domain not found', 'NOT_FOUND')
  const autoRenew = req.body?.autoRenew
  if (typeof autoRenew !== 'boolean') return fail(res, 400, 'autoRenew (boolean) is required.', 'VALIDATION_ERROR')
  db.prepare('UPDATE domain_registrations SET autoRenew = ?, updatedAt = ? WHERE id = ?').run(autoRenew ? 1 : 0, now(), row.id)
  return res.json({ ok: true, item: { ...row, autoRenew } })
})

export default router
