/** Daily renewal reminders (30/14/7 days) and manual Stripe renewal sessions. */
import cron from 'node-cron'
import { db } from '../db.js'
import {
  newId, now, money, minorUnits, parseJson, convertUsd, sendNotification,
} from '../utils.js'
import * as stripe from './stripe.js'

let task = null
const WINDOWS = [30, 14, 7]
const tables = {
  hosting: 'hosting_services',
  domain: 'domain_registrations',
}

function addYear(isoDate) {
  const date = new Date(isoDate || Date.now())
  if (date.getTime() < Date.now()) date.setTime(Date.now())
  date.setUTCFullYear(date.getUTCFullYear() + 1)
  return date.toISOString()
}

function scanTable(table, label) {
  const rows = db.prepare(
    `SELECT * FROM ${table} WHERE expiryDate IS NOT NULL AND status IN ('active', 'pending')`,
  ).all()
  for (const row of rows) {
    const expiryDay = new Date(row.expiryDate).toISOString().slice(0, 10)
    const already = new Set(String(row.renewalReminder || '').split(',').filter(Boolean))
    for (const days of WINDOWS) {
      const targetDay = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
      if (expiryDay !== targetDay || already.has(String(days))) continue
      sendNotification(db, {
        customerId: row.customerId,
        title: `${label} renewal in ${days} days`,
        message: `Your ${label} ${label === 'Domain' ? row.domainName : row.plan} expires on ${expiryDay}. Renew now to avoid interruption.`,
        type: 'renewal_reminder',
        relatedId: row.id,
      })
      already.add(String(days))
      db.prepare(`UPDATE ${table} SET renewalReminder = ?, updatedAt = ? WHERE id = ?`)
        .run([...already].join(','), now(), row.id)
    }
  }
}

export function scanRenewals() {
  scanTable(tables.hosting, 'Hosting')
  scanTable(tables.domain, 'Domain')
}

export function startRenewalJob() {
  if (task) return task
  task = cron.schedule('0 3 * * *', () => {
    try {
      scanRenewals()
    } catch (error) {
      console.error('[renewals] scheduled scan failed:', error?.message)
    }
  })
  return task
}

export function stopRenewalJob() {
  if (task) task.stop()
  task = null
}

function renewalPriceUsd(type, row) {
  if (type === 'domain') {
    const pricing = db.prepare('SELECT renew FROM domain_pricing WHERE tld = ? AND status = ?')
      .get(row.tld, 'active')
    return pricing?.renew ? money(pricing.renew) : null
  }
  const plan = db.prepare('SELECT price FROM hosting_plans WHERE id = ? OR lower(name) = lower(?)')
    .get(row.planId || '', row.plan || '')
  if (plan?.price) return money(plan.price)
  const product = db.prepare('SELECT price FROM products WHERE id = ? OR lower(name) = lower(?)')
    .get(`host-${row.plan || ''}`, row.plan || '')
  return product?.price ? money(product.price) : null
}

/** Creates a pending payment and a Stripe session for a renewal. */
export async function createRenewalSession({ type, id, customer, currency = 'USD' }) {
  if (!stripe.stripeConfigured()) return { configured: false, pending: true }
  const table = tables[type]
  if (!table) return { error: 'INVALID_TYPE' }
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND customerId = ?`).get(id, customer.id)
  if (!row) return { error: 'NOT_FOUND' }

  const priceUsd = renewalPriceUsd(type, row)
  if (!priceUsd) return { error: 'PRICE_UNAVAILABLE' }

  const code = String(currency || 'USD').toUpperCase()
  const amount = convertUsd(priceUsd, code)
  const paymentId = newId('pay')
  const createdAt = now()
  db.prepare(`
    INSERT INTO payments
      (id, orderId, customerId, method, amount, currency, status, reference, kind, meta, createdAt, updatedAt)
    VALUES (?, NULL, ?, 'stripe', ?, ?, 'pending', NULL, 'renewal', ?, ?, ?)
  `).run(paymentId, customer.id, amount, code,
    JSON.stringify({ type, serviceId: id }), createdAt, createdAt)

  const label = type === 'domain' ? row.domainName : `${row.plan} hosting`
  const session = await stripe.createCheckoutSession(
    [{ id: `${type}-${id}`, name: `Renewal: ${label}`, amountMinor: minorUnits(amount), qty: 1 }],
    customer,
    { kind: 'renewal', type, serviceId: id, customerId: customer.id, paymentId },
    { currency: code },
  )
  if (!session.configured) {
    db.prepare('DELETE FROM payments WHERE id = ?').run(paymentId)
    return { configured: false, pending: true }
  }
  db.prepare('UPDATE payments SET reference = ?, updatedAt = ? WHERE id = ?')
    .run(session.id, now(), paymentId)
  return { configured: true, url: session.url, sessionId: session.id }
}

/** Idempotently finalise a renewal after Stripe confirms payment. */
export function finalizeRenewal(paymentId, session = {}) {
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId)
  if (!payment) return { ok: false, error: 'NOT_FOUND' }
  if (payment.status === 'paid') return { ok: true, already: true, payment }

  const meta = parseJson(payment.meta, {})
  const table = tables[meta.type]
  if (!table) return { ok: false, error: 'INVALID_TYPE' }
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND customerId = ?`)
    .get(meta.serviceId, payment.customerId)
  if (!row) return { ok: false, error: 'NOT_FOUND' }

  const transaction = db.transaction(() => {
    const expiryDate = addYear(row.expiryDate)
    const renewalDate = new Date(new Date(expiryDate).getTime() - 30 * 86400000).toISOString()
    db.prepare(`UPDATE ${table} SET status = 'active', expiryDate = ?, renewalDate = ?, renewalReminder = '', updatedAt = ? WHERE id = ?`)
      .run(expiryDate, renewalDate, now(), row.id)
    db.prepare(`UPDATE payments SET status = 'paid', reference = COALESCE(?, reference), updatedAt = ? WHERE id = ?`)
      .run(session.id || null, now(), payment.id)
    sendNotification(db, {
      customerId: payment.customerId,
      title: 'Renewal confirmed',
      message: `Your renewal for ${meta.type} ${row.domainName || row.plan} is confirmed.`,
      type: 'renewal',
      relatedId: row.id,
    })
  })
  transaction()
  return { ok: true, already: false, payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId) }
}

export default { startRenewalJob, stopRenewalJob, scanRenewals, createRenewalSession, finalizeRenewal }
