/** Creates a pending order + Stripe Checkout Session. */
import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { asyncWrapper, requireAuth } from '../middleware/auth.js'
import {
  fail, newId, now, money, minorUnits, computePromotion,
  normalizeCurrency, convertUsd, zodFields,
} from '../utils.js'
import { createCheckoutSession, stripeConfigured } from '../services/stripe.js'
import { classifyItem } from '../services/provisioning.js'

const router = Router()
router.use(requireAuth)

const itemSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(200),
  price: z.number().finite().nonnegative(),
  qty: z.number().int().min(1).max(50).default(1),
  cycle: z.string().trim().max(80).optional().default(''),
})
const checkoutSchema = z.object({
  items: z.array(itemSchema).min(1).max(50),
  promoCode: z.string().trim().max(40).optional().default(''),
  currency: z.string().trim().max(10).optional().default('USD'),
})

function resolvePrice(item) {
  const id = String(item.id || '')
  const plan = db.prepare("SELECT id, name, price, cycle FROM hosting_plans WHERE id = ? AND status = 'active'").get(id)
    || db.prepare("SELECT id, name, price, cycle FROM hosting_plans WHERE lower(name) = lower(?) AND status = 'active'").get(item.name)
  if (plan) return { price: money(plan.price), cycle: item.cycle || plan.cycle, kind: 'hosting', productId: plan.id }

  const product = db.prepare("SELECT id, name, price, cycle, kind FROM products WHERE id = ? AND status = 'active'").get(id)
  if (product) return { price: money(product.price), cycle: item.cycle || product.cycle, kind: product.kind || 'product', productId: product.id }

  if (/^dom-/i.test(id) || /^domain:\s*/i.test(item.name)) {
    const tld = `.${String(item.name).replace(/^domain:\s*/i, '').trim().split('.').pop()}`
    const tldRow = db.prepare("SELECT tld, register FROM domain_pricing WHERE tld = ? AND status = 'active'").get(tld)
    if (tldRow) return { price: money(tldRow.register), cycle: item.cycle || '1 Year', kind: 'domain', productId: tldRow.tld }
  }

  // Fallback for client-composed cart items: trust only a positive number and
  // cap to a sensible range. The real Stripe session is created from this
  // server-calculated total — the browser cannot mark anything paid.
  return { price: money(item.price), cycle: item.cycle || '', kind: classifyItem(item), productId: id }
}

router.post('/session', asyncWrapper(async (req, res) => {
  if (!stripeConfigured()) {
    return fail(res, 503, 'Stripe is not configured. Add STRIPE_SECRET_KEY to the server .env.', 'PAYMENTS_NOT_CONFIGURED')
  }

  const parsed = checkoutSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Invalid checkout request.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const { items, promoCode } = parsed.data
  const currency = normalizeCurrency(parsed.data.currency)

  const resolved = items.map((item) => {
    const pricing = resolvePrice(item)
    if (!(pricing.price > 0) || pricing.price > 100000) {
      throw Object.assign(new Error('INVALID_PRICE'), { status: 400, code: 'INVALID_PRICE', itemId: item.id })
    }
    const kind = ['hosting', 'domain', 'product'].includes(pricing.kind) ? pricing.kind : classifyItem(item)
    const domainName = kind === 'domain' ? String(item.name).replace(/^domain:\s*/i, '').trim() : null
    return {
      id: item.id,
      name: item.name.trim(),
      priceUsd: pricing.price,
      qty: item.qty,
      cycle: pricing.cycle || item.cycle || '',
      kind,
      productId: pricing.productId || item.id,
      meta: domainName ? { domainName } : {},
      amountMinor: minorUnits(convertUsd(pricing.price, currency)),
    }
  })

  const subtotalUsd = money(resolved.reduce((sum, item) => sum + item.priceUsd * item.qty, 0))
  const promo = computePromotion(subtotalUsd, promoCode)
  const totalUsd = promo.total
  const total = convertUsd(totalUsd, currency)
  const amountMinor = minorUnits(total)
  if (!(amountMinor > 0)) return fail(res, 400, 'Order total must be greater than zero.', 'INVALID_TOTAL')

  // Create the pending order BEFORE the Stripe session so the webhook can
  // always locate and finalize it by session metadata.
  const orderId = newId('ord')
  const createdAt = now()
  const transaction = db.transaction(() => {
    db.prepare(`
      INSERT INTO orders
        (id, customerId, status, subtotal, discount, total, currency, baseTotalUsd, amountMinor, promoCode, createdAt, updatedAt)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId, req.user.id, convertUsd(promo.subtotal, currency), convertUsd(promo.discount, currency),
      total, currency, totalUsd, amountMinor, promo.code, createdAt, createdAt,
    )
    const insertItem = db.prepare(`
      INSERT INTO order_items (id, orderId, productId, name, kind, price, qty, cycle, meta, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const item of resolved) {
      insertItem.run(
        newId('itm'), orderId, item.productId, item.name, item.kind,
        convertUsd(item.priceUsd, currency), item.qty, item.cycle, JSON.stringify(item.meta), createdAt,
      )
    }
  })
  transaction()

  let session
  try {
    session = await createCheckoutSession(
      resolved.map((item) => ({
        id: item.id,
        name: item.cycle ? `${item.name} (${item.cycle})` : item.name,
        amountMinor: item.amountMinor,
        qty: item.qty,
      })),
      req.user,
      { orderId, customerId: req.user.id },
      { currency },
    )
  } catch (error) {
    db.prepare("UPDATE orders SET status = 'failed', updatedAt = ? WHERE id = ?").run(now(), orderId)
    console.error('[checkout] Stripe session creation failed:', error?.message)
    return fail(res, 502, 'Unable to create a payment session. Please try again.', 'STRIPE_ERROR')
  }

  if (!session.configured || !session.url) {
    db.prepare("UPDATE orders SET status = 'failed', updatedAt = ? WHERE id = ?").run(now(), orderId)
    return fail(res, 503, 'Stripe is not configured. Add STRIPE_SECRET_KEY to the server .env.', 'PAYMENTS_NOT_CONFIGURED')
  }

  db.prepare('UPDATE orders SET stripeSessionId = ?, updatedAt = ? WHERE id = ?').run(session.id, now(), orderId)
  return res.status(201).json({ url: session.url, sessionId: session.id, configured: true })
}))

export default router
