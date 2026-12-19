/** Idempotent order finalisation: payment row + invoice + provisioning. */
import { db } from '../db.js'
import { newId, now, parseJson, sendNotification } from '../utils.js'
import { provisionOrder } from './provisioning.js'

export function getOrderWithItems(orderId) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  if (!order) return null
  const items = db.prepare('SELECT * FROM order_items WHERE orderId = ? ORDER BY rowid').all(orderId)
    .map((item) => ({ ...item, meta: parseJson(item.meta, {}) }))
  return { ...order, items }
}

export function findOrderForSession(session = {}) {
  return db.prepare('SELECT * FROM orders WHERE stripeSessionId = ?').get(session.id || '')
    || (session.metadata?.orderId ? db.prepare('SELECT * FROM orders WHERE id = ?').get(session.metadata.orderId) : null)
    || null
}

export function amountMatches(order, session) {
  if (!order?.amountMinor) return true
  const paid = session?.amount_total
  if (paid === undefined || paid === null) return false
  return Math.abs(Number(paid) - Number(order.amountMinor)) <= 1
}

/** Called by both /payments/verify-session and the verified Stripe webhook. */
export async function finalizeOrder(orderId, session = {}) {
  const transaction = db.transaction(() => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
    if (!order) return { ok: false, error: 'NOT_FOUND' }
    if (order.status === 'paid' || order.status === 'refunded') {
      return { ok: true, already: true, orderId }
    }

    const paymentIntentId = typeof session.payment_intent === 'object'
      ? session.payment_intent?.id
      : session.payment_intent
    const reference = session.id || order.stripeSessionId || paymentIntentId || null
    const createdAt = now()

    db.prepare(`
      INSERT OR IGNORE INTO payments
        (id, orderId, customerId, method, amount, currency, status, reference, kind, meta, createdAt, updatedAt)
      VALUES (?, ?, ?, 'stripe', ?, ?, 'paid', ?, 'order', ?, ?, ?)
    `).run(
      newId('pay'), order.id, order.customerId, order.total, order.currency, reference,
      JSON.stringify({ sessionId: session.id || order.stripeSessionId || null, paymentIntentId: paymentIntentId || null }),
      createdAt, createdAt,
    )

    const invoiceNumber = `INV-${createdAt.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    db.prepare(`
      INSERT OR IGNORE INTO invoices
        (id, orderId, customerId, number, date, subtotal, discount, total, currency, status, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', ?)
    `).run(
      newId('inv'), order.id, order.customerId, invoiceNumber, createdAt,
      order.subtotal, order.discount, order.total, order.currency, createdAt,
    )

    db.prepare(`
      UPDATE orders
      SET status = 'paid', stripeSessionId = COALESCE(?, stripeSessionId),
          stripePaymentIntentId = COALESCE(?, stripePaymentIntentId), updatedAt = ?
      WHERE id = ?
    `).run(session.id || null, paymentIntentId || null, createdAt, order.id)

    sendNotification(db, {
      customerId: order.customerId,
      title: 'Payment confirmed',
      message: `Order ${order.id} is paid. Provisioning is now in progress.`,
      type: 'payment',
      relatedId: order.id,
    })
    return { ok: true, already: false, orderId }
  })

  const result = transaction()
  if (!result.ok) return result
  if (!result.already) {
    try {
      result.provisioning = await provisionOrder(orderId)
    } catch (error) {
      // Payment is final; a provisioning failure is surfaced as an admin
      // notification inside provisionOrder, never as a fake active service.
      console.error('[orders] provisioning error:', error?.message)
    }
  }
  return { ...result, order: getOrderWithItems(orderId) }
}

export function recordPaymentFailure({ sessionId, paymentIntentId, reason }) {
  const payments = db.prepare('SELECT * FROM payments').all()
  const payment = payments.find((row) =>
    [row.reference, parseJson(row.meta, {}).paymentIntentId].includes(sessionId) ||
    [row.reference, parseJson(row.meta, {}).paymentIntentId].includes(paymentIntentId))
  const order = db.prepare('SELECT * FROM orders WHERE stripePaymentIntentId = ? OR stripeSessionId = ?')
    .get(paymentIntentId || '', sessionId || '')

  const transaction = db.transaction(() => {
    if (payment) {
      db.prepare("UPDATE payments SET status = 'failed', updatedAt = ? WHERE id = ?").run(now(), payment.id)
    }
    if (order && order.status === 'pending') {
      db.prepare("UPDATE orders SET status = 'failed', updatedAt = ? WHERE id = ?").run(now(), order.id)
      sendNotification(db, {
        customerId: order.customerId,
        title: 'Payment failed',
        message: `We could not confirm payment for order ${order.id}. ${reason || ''}`.trim(),
        type: 'payment',
        relatedId: order.id,
      })
    }
  })
  transaction()
  return { ok: true }
}

export function recordRefund({ paymentIntentId, chargeId, sessionId }) {
  const payments = db.prepare('SELECT * FROM payments').all()
  const payment = payments.find((row) => {
    const meta = parseJson(row.meta, {})
    return [row.reference, meta.paymentIntentId, meta.sessionId].some((value) =>
      value && [paymentIntentId, chargeId, sessionId].includes(value))
  })
  const orderId = payment?.orderId
  const transaction = db.transaction(() => {
    if (payment) {
      db.prepare("UPDATE payments SET status = 'refunded', updatedAt = ? WHERE id = ?").run(now(), payment.id)
    }
    if (orderId) {
      db.prepare("UPDATE orders SET status = 'refunded', updatedAt = ? WHERE id = ?").run(now(), orderId)
      sendNotification(db, {
        customerId: payment.customerId,
        title: 'Payment refunded',
        message: `A refund was recorded for order ${orderId}.`,
        type: 'payment',
        relatedId: orderId,
      })
    }
  })
  transaction()
  return { ok: true }
}

export default { getOrderWithItems, findOrderForSession, amountMatches, finalizeOrder, recordPaymentFailure, recordRefund }
