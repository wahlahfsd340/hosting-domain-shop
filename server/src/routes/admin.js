/** Admin-only management routes. Every mutation writes an audit_logs row. */
import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { asyncWrapper, requireAuth, requireAdmin } from '../middleware/auth.js'
import { fail, now, newId, parseJson, zodFields, audit, sendNotification, mask, clientIp, money } from '../utils.js'
import { isConfigured as whmConfigured, suspendAccount, unsuspendAccount, listAccounts, listPackages, terminateAccount } from '../services/whm.js'
import { isConfigured as registrarConfigured } from '../services/registrar.js'
import { stripeConfigured } from '../services/stripe.js'
import { mailerConfigured } from '../services/mailer.js'
import { provisionHosting, provisionDomain } from '../services/provisioning.js'

const router = Router()
router.use(requireAuth, requireAdmin)

const log = (req, action, targetType, targetId, details = {}) =>
  audit(db, { adminId: req.user.id, action, targetType, targetId, ip: clientIp(req), details })

router.get('/overview', (_req, res) => {
  const count = (sql, ...args) => db.prepare(sql).get(...args).c
  const recentOrders = db.prepare(`
    SELECT o.id, o.total, o.status, o.createdAt, c.fullName, c.email
    FROM orders o JOIN customers c ON c.id = o.customerId
    ORDER BY o.createdAt DESC LIMIT 10
  `).all()
  const recentActivity = db.prepare(`
    SELECT a.id, a.action, a.targetType, a.targetId, a.createdAt, c.fullName AS adminName
    FROM audit_logs a LEFT JOIN customers c ON c.id = a.adminId
    ORDER BY a.createdAt DESC LIMIT 10
  `).all()
  return res.json({
    counts: {
      customers: count('SELECT COUNT(*) AS c FROM customers WHERE role = ?', 'customer'),
      orders: count('SELECT COUNT(*) AS c FROM orders'),
      revenue: db.prepare("SELECT COALESCE(SUM(total), 0) AS c FROM orders WHERE status = 'paid'").get().c,
      activeHosting: count("SELECT COUNT(*) AS c FROM hosting_services WHERE status = 'active'"),
      activeDomains: count("SELECT COUNT(*) AS c FROM domain_registrations WHERE status = 'active'"),
      openTickets: count("SELECT COUNT(*) AS c FROM support_tickets WHERE status IN ('open', 'customer-reply')"),
      pendingProvisioning: count("SELECT COUNT(*) AS c FROM hosting_services WHERE provisioningState = 'pending_provisioning'") +
        count("SELECT COUNT(*) AS c FROM domain_registrations WHERE provisioningState = 'pending_provisioning'"),
    },
    recentOrders,
    recentActivity,
  })
})

router.get('/customers', (_req, res) => {
  const items = db.prepare(`
    SELECT c.id, c.fullName, c.email, c.phone, c.company, c.role, c.emailVerified, c.createdAt,
      COALESCE((SELECT SUM(total) FROM orders WHERE customerId = c.id AND status = 'paid'), 0) AS totalSpent,
      (SELECT COUNT(*) FROM orders WHERE customerId = c.id) AS orderCount
    FROM customers c ORDER BY c.createdAt DESC
  `).all().map((row) => ({ ...row, emailVerified: Boolean(row.emailVerified) }))
  return res.json({ items })
})

router.get('/orders', (_req, res) => {
  const items = db.prepare(`
    SELECT o.*, c.fullName AS customerName, c.email AS customerEmail
    FROM orders o JOIN customers c ON c.id = o.customerId
    ORDER BY o.createdAt DESC
  `).all().map((order) => ({
    ...order,
    items: db.prepare('SELECT name, price, qty, cycle FROM order_items WHERE orderId = ?').all(order.id),
  }))
  return res.json({ items })
})

router.get('/payments', (_req, res) => {
  const items = db.prepare(`
    SELECT p.*, c.fullName AS customerName, c.email AS customerEmail
    FROM payments p JOIN customers c ON c.id = p.customerId
    ORDER BY p.createdAt DESC
  `).all()
  return res.json({ items })
})

router.get('/invoices', (_req, res) => {
  const items = db.prepare(`
    SELECT i.*, c.fullName AS customerName, c.email AS customerEmail
    FROM invoices i JOIN customers c ON c.id = i.customerId
    ORDER BY i.createdAt DESC
  `).all().map((row) => ({ ...row, pdfUrl: `/api/invoices/${row.id}/pdf` }))
  return res.json({ items })
})

router.get('/hosting', (_req, res) => {
  const items = db.prepare(`
    SELECT h.*, c.fullName AS customerName, c.email AS customerEmail
    FROM hosting_services h JOIN customers c ON c.id = h.customerId
    ORDER BY h.createdAt DESC
  `).all()
  return res.json({ items })
})

router.get('/domains', (_req, res) => {
  const items = db.prepare(`
    SELECT d.*, c.fullName AS customerName, c.email AS customerEmail
    FROM domain_registrations d JOIN customers c ON c.id = d.customerId
    ORDER BY d.createdAt DESC
  `).all().map((row) => ({ ...row, autoRenew: Boolean(row.autoRenew) }))
  return res.json({ items })
})

router.get('/tickets', (_req, res) => {
  const items = db.prepare(`
    SELECT t.*, c.fullName AS customerName, c.email AS customerEmail
    FROM support_tickets t JOIN customers c ON c.id = t.customerId
    ORDER BY t.updatedAt DESC
  `).all().map((ticket) => ({
    ...ticket,
    messages: db.prepare('SELECT id, author, role, body, createdAt FROM ticket_messages WHERE ticketId = ? ORDER BY createdAt ASC').all(ticket.id),
  }))
  return res.json({ items })
})

router.get('/audit-logs', (_req, res) => {
  const items = db.prepare(`
    SELECT a.*, c.fullName AS adminName, c.email AS adminEmail
    FROM audit_logs a LEFT JOIN customers c ON c.id = a.adminId
    ORDER BY a.createdAt DESC LIMIT 200
  `).all().map((row) => ({ ...row, details: parseJson(row.details, {}) }))
  return res.json({ items })
})

router.get('/plans', (_req, res) => {
  const hostingPlans = db.prepare('SELECT * FROM hosting_plans ORDER BY rowid').all().map((plan) => ({
    ...plan,
    features: parseJson(plan.features, []),
    buildWith: parseJson(plan.buildWith, []),
    alsoIncluded: parseJson(plan.alsoIncluded, []),
    popular: Boolean(plan.popular),
  }))
  const domainPricing = db.prepare('SELECT * FROM domain_pricing ORDER BY rowid').all()
  return res.json({ hostingPlans, domainPricing })
})

const orderStatusSchema = z.object({ status: z.enum(['pending', 'paid', 'failed', 'refunded', 'cancelled']) })
router.patch('/orders/:id', (req, res) => {
  const parsed = orderStatusSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid status.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)
  if (!order) return fail(res, 404, 'Order not found', 'NOT_FOUND')
  // Paid orders can only move to refunded/cancelled through explicit admin action.
  if (order.status === 'paid' && !['paid', 'refunded', 'cancelled'].includes(parsed.data.status)) {
    return fail(res, 409, 'A paid order cannot be moved back to pending/failed.', 'INVALID_TRANSITION')
  }
  db.prepare('UPDATE orders SET status = ?, updatedAt = ? WHERE id = ?').run(parsed.data.status, now(), order.id)
  log(req, 'order.status_changed', 'order', order.id, { from: order.status, to: parsed.data.status })
  return res.json({ item: db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) })
})

const paymentStatusSchema = z.object({ status: z.enum(['pending', 'paid', 'failed', 'refunded']) })
router.patch('/payments/:id', (req, res) => {
  const parsed = paymentStatusSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid status.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id)
  if (!payment) return fail(res, 404, 'Payment not found', 'NOT_FOUND')
  db.prepare('UPDATE payments SET status = ?, updatedAt = ? WHERE id = ?').run(parsed.data.status, now(), payment.id)
  log(req, 'payment.status_changed', 'payment', payment.id, { from: payment.status, to: parsed.data.status })
  return res.json({ item: db.prepare('SELECT * FROM payments WHERE id = ?').get(payment.id) })
})

const hostingPatchSchema = z.object({ status: z.enum(['active', 'suspended', 'cancelled', 'pending']) })
router.patch('/hosting/:id', asyncWrapper(async (req, res) => {
  const parsed = hostingPatchSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid hosting status.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const service = db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(req.params.id)
  if (!service) return fail(res, 404, 'Hosting service not found', 'NOT_FOUND')
  const nextStatus = parsed.data.status

  // Call the real adapter when possible; never silently fake suspension.
  if (nextStatus === 'suspended' && service.username && whmConfigured()) {
    const result = await suspendAccount({ username: service.username, reason: 'Suspended by administrator' })
    if (!result.ok) return fail(res, 502, `WHM suspend failed: ${result.error || 'unknown error'}`, 'WHM_ERROR')
  }
  if (nextStatus === 'active' && service.status === 'suspended' && service.username && whmConfigured()) {
    const result = await unsuspendAccount({ username: service.username })
    if (!result.ok) return fail(res, 502, `WHM unsuspend failed: ${result.error || 'unknown error'}`, 'WHM_ERROR')
  }

  db.prepare('UPDATE hosting_services SET status = ?, updatedAt = ? WHERE id = ?').run(nextStatus, now(), service.id)
  log(req, 'hosting.status_changed', 'hosting_service', service.id, { from: service.status, to: nextStatus })
  if (nextStatus === 'suspended' || nextStatus === 'active') {
    sendNotification(db, {
      customerId: service.customerId,
      title: nextStatus === 'suspended' ? 'Hosting service suspended' : 'Hosting service activated',
      message: `Your hosting service (${service.plan}) status is now ${nextStatus}.`,
      type: 'service',
      relatedId: service.id,
    })
  }
  return res.json({ item: db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(service.id) })
}))

const domainPatchSchema = z.object({
  status: z.enum(['active', 'pending', 'suspended', 'cancelled', 'expired']).optional(),
  autoRenew: z.boolean().optional(),
})
router.patch('/domains/:id', (req, res) => {
  const parsed = domainPatchSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid domain update.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const domain = db.prepare('SELECT * FROM domain_registrations WHERE id = ?').get(req.params.id)
  if (!domain) return fail(res, 404, 'Domain not found', 'NOT_FOUND')
  const nextStatus = parsed.data.status ?? domain.status
  const autoRenew = parsed.data.autoRenew === undefined ? domain.autoRenew : (parsed.data.autoRenew ? 1 : 0)
  db.prepare('UPDATE domain_registrations SET status = ?, autoRenew = ?, updatedAt = ? WHERE id = ?')
    .run(nextStatus, autoRenew, now(), domain.id)
  log(req, 'domain.updated', 'domain', domain.id, { from: { status: domain.status, autoRenew: Boolean(domain.autoRenew) }, to: { status: nextStatus, autoRenew: Boolean(autoRenew) } })
  return res.json({ item: { ...db.prepare('SELECT * FROM domain_registrations WHERE id = ?').get(domain.id), autoRenew: Boolean(autoRenew) } })
})

router.post('/hosting/:id/provision', asyncWrapper(async (req, res) => {
  const service = db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(req.params.id)
  if (!service) return fail(res, 404, 'Hosting service not found', 'NOT_FOUND')
  const result = await provisionHosting(service.id)
  log(req, 'hosting.provision_attempt', 'hosting_service', service.id, { ok: Boolean(result.ok), configured: result.configured !== false })
  return res.json({ item: db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(service.id), result })
}))

router.post('/domains/:id/register', asyncWrapper(async (req, res) => {
  const domain = db.prepare('SELECT * FROM domain_registrations WHERE id = ?').get(req.params.id)
  if (!domain) return fail(res, 404, 'Domain not found', 'NOT_FOUND')
  const result = await provisionDomain(domain.id)
  log(req, 'domain.register_attempt', 'domain', domain.id, { ok: Boolean(result.ok), configured: result.configured !== false })
  return res.json({ item: db.prepare('SELECT * FROM domain_registrations WHERE id = ?').get(domain.id), result })
}))

const ticketPatchSchema = z.object({ status: z.enum(['open', 'customer-reply', 'answered', 'closed']).optional(), assignedTo: z.string().max(120).nullable().optional() })
router.patch('/tickets/:id', (req, res) => {
  const parsed = ticketPatchSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid ticket update.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(req.params.id)
  if (!ticket) return fail(res, 404, 'Ticket not found', 'NOT_FOUND')
  const status = parsed.data.status ?? ticket.status
  const assignedTo = parsed.data.assignedTo === undefined ? ticket.assignedTo : parsed.data.assignedTo
  db.prepare('UPDATE support_tickets SET status = ?, assignedTo = ?, updatedAt = ? WHERE id = ?')
    .run(status, assignedTo, now(), ticket.id)
  log(req, 'ticket.updated', 'ticket', ticket.id, { from: { status: ticket.status, assignedTo: ticket.assignedTo }, to: { status, assignedTo } })
  return res.json({ item: db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticket.id) })
})

const adminMsgSchema = z.object({ message: z.string().trim().min(1).max(5000) })
router.post('/tickets/:id/messages', (req, res) => {
  const parsed = adminMsgSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Message is required.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(req.params.id)
  if (!ticket) return fail(res, 404, 'Ticket not found', 'NOT_FOUND')
  const msgId = newId('msg')
  const createdAt = now()
  db.prepare(`
    INSERT INTO ticket_messages (id, ticketId, authorId, author, role, body, createdAt)
    VALUES (?, ?, ?, ?, 'admin', ?, ?)
  `).run(msgId, ticket.id, req.user.id, 'Next Innovations Support', parsed.data.message, createdAt)
  db.prepare("UPDATE support_tickets SET status = 'answered', updatedAt = ? WHERE id = ?").run(createdAt, ticket.id)
  log(req, 'ticket.message_added', 'ticket', ticket.id, { messageId: msgId })
  return res.json({
    item: {
      ...db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ticket.id),
      messages: db.prepare('SELECT id, author, role, body, createdAt FROM ticket_messages WHERE ticketId = ? ORDER BY createdAt ASC').all(ticket.id),
    },
  })
})

const notifySchema = z.object({ customerId: z.string().min(1), title: z.string().trim().min(2).max(200), message: z.string().trim().min(2).max(2000) })
router.post('/notifications', (req, res) => {
  const parsed = notifySchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid notification.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const customer = db.prepare("SELECT id FROM customers WHERE id = ? AND role = 'customer'").get(parsed.data.customerId)
  if (!customer) return fail(res, 404, 'Customer not found', 'NOT_FOUND')
  const id = sendNotification(db, { customerId: customer.id, title: parsed.data.title, message: parsed.data.message, type: 'admin' })
  log(req, 'notification.sent', 'customer', customer.id, { notificationId: id, title: parsed.data.title })
  return res.status(201).json({ id, ok: true })
})

const planSchema = z.object({
  name: z.string().trim().min(2).max(120),
  price: z.number().finite().nonnegative(),
  cycle: z.string().trim().max(40).default('Monthly'),
  features: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
})
router.post('/plans', (req, res) => {
  const parsed = planSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid plan.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const id = newId('plan')
  const createdAt = now()
  db.prepare(`
    INSERT INTO hosting_plans (id, name, price, cycle, features, popular, tag, description, buildWith, alsoIncluded, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, 0, '', '', '[]', '[]', 'active', ?, ?)
  `).run(id, parsed.data.name, money(parsed.data.price), parsed.data.cycle, JSON.stringify(parsed.data.features), createdAt, createdAt)
  log(req, 'plan.created', 'hosting_plan', id, { name: parsed.data.name, price: parsed.data.price })
  return res.status(201).json({ item: db.prepare('SELECT * FROM hosting_plans WHERE id = ?').get(id) })
})

const planPatchSchema = z.object({
  price: z.number().finite().nonnegative().optional(),
  status: z.enum(['active', 'inactive']).optional(),
})
router.patch('/plans/:id', (req, res) => {
  const parsed = planPatchSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid plan update.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const plan = db.prepare('SELECT * FROM hosting_plans WHERE id = ?').get(req.params.id)
  if (!plan) return fail(res, 404, 'Plan not found', 'NOT_FOUND')
  const price = parsed.data.price === undefined ? plan.price : money(parsed.data.price)
  const status = parsed.data.status ?? plan.status
  db.prepare('UPDATE hosting_plans SET price = ?, status = ?, updatedAt = ? WHERE id = ?').run(price, status, now(), plan.id)
  log(req, 'plan.updated', 'hosting_plan', plan.id, { from: { price: plan.price, status: plan.status }, to: { price, status } })
  return res.json({ item: db.prepare('SELECT * FROM hosting_plans WHERE id = ?').get(plan.id) })
})

router.get('/integrations', (_req, res) => {
  // Masked only. Never return raw secrets.
  return res.json({
    stripe: { configured: stripeConfigured(), secretKey: mask(process.env.STRIPE_SECRET_KEY), webhookSecret: mask(process.env.STRIPE_WEBHOOK_SECRET) },
    whm: {
      configured: whmConfigured(),
      host: process.env.WHM_HOST || process.env.WHM_BASE_URL || '',
      token: mask(process.env.WHM_API_TOKEN),
    },
    registrar: { configured: registrarConfigured(), baseUrl: process.env.REGISTRAR_BASE_URL || '', apiKey: mask(process.env.REGISTRAR_API_KEY) },
    smtp: { configured: mailerConfigured(), host: process.env.SMTP_HOST || '', user: process.env.SMTP_USER || '' },
  })
})


router.get('/whm/packages', asyncWrapper(async (_req, res) => {
  const result = await listPackages()
  if (!result.configured) return fail(res, 503, 'WHM is not configured.', 'WHM_NOT_CONFIGURED')
  if (!result.ok) return fail(res, 502, result.error || 'Could not fetch WHM packages.', 'WHM_ERROR')
  return res.json({ items: result.packages || [] })
}))

router.get('/whm/accounts', asyncWrapper(async (_req, res) => {
  const result = await listAccounts()
  if (!result.configured) return fail(res, 503, 'WHM is not configured.', 'WHM_NOT_CONFIGURED')
  if (!result.ok) return fail(res, 502, result.error || 'Could not fetch WHM accounts.', 'WHM_ERROR')
  return res.json({ items: result.accounts || [] })
}))

router.post('/hosting/:id/terminate', asyncWrapper(async (req, res) => {
  const service = db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(req.params.id)
  if (!service) return fail(res, 404, 'Hosting service not found', 'NOT_FOUND')
  if (!service.username) {
    db.prepare("UPDATE hosting_services SET status='cancelled', provisioningState='cancelled', updatedAt=? WHERE id=?").run(now(), service.id)
    log(req, 'hosting.terminated_local', 'hosting_service', service.id, { reason: 'no_whm_username' })
    return res.json({ item: db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(service.id), result: { ok: true, localOnly: true } })
  }
  const result = await terminateAccount({ username: service.username, keepDns: false })
  if (!result.configured) return fail(res, 503, 'WHM is not configured.', 'WHM_NOT_CONFIGURED')
  if (!result.ok) return fail(res, 502, result.error || 'WHM terminate failed.', 'WHM_ERROR')
  db.prepare("UPDATE hosting_services SET status='cancelled', provisioningState='terminated', updatedAt=? WHERE id=?").run(now(), service.id)
  log(req, 'hosting.terminated', 'hosting_service', service.id, { username: service.username })
  sendNotification(db, { customerId: service.customerId, title: 'Hosting service terminated', message: `Your hosting service (${service.plan}) was terminated.`, type: 'service', relatedId: service.id })
  return res.json({ item: db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(service.id), result })
}))

export default router
