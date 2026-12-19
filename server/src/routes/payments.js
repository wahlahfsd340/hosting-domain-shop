/** Stripe verification + webhook. The frontend cannot mark orders paid. */
import { Router } from 'express'
import { z } from 'zod'
import { asyncWrapper, requireAuth } from '../middleware/auth.js'
import { fail, zodFields } from '../utils.js'
import { retrieveSession, verifyWebhook, stripeConfigured } from '../services/stripe.js'
import { finalizeOrder, findOrderForSession, amountMatches, recordPaymentFailure, recordRefund } from '../services/orders.js'
import { finalizeRenewal } from '../services/renewals.js'

const router = Router()

const verifySchema = z.object({ sessionId: z.string().trim().min(5).max(300) })

router.post('/verify-session', requireAuth, asyncWrapper(async (req, res) => {
  const parsed = verifySchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'A valid sessionId is required.', 'VALIDATION_ERROR', zodFields(parsed.error))
  if (!stripeConfigured()) return fail(res, 503, 'Stripe is not configured.', 'PAYMENTS_NOT_CONFIGURED')

  let session
  try {
    session = await retrieveSession(parsed.data.sessionId)
  } catch (error) {
    console.error('[payments] retrieve session failed:', error?.message)
    return fail(res, 502, 'Could not retrieve the payment session from Stripe.', 'STRIPE_ERROR')
  }
  if (!session) return fail(res, 404, 'Payment session not found.', 'NOT_FOUND')

  // Ownership: session must belong to the authenticated customer.
  const ownerFromMeta = String(session.metadata?.customerId || '')
  const clientRef = String(session.client_reference_id || '')
  if ((ownerFromMeta && ownerFromMeta !== req.user.id) || (clientRef && clientRef !== req.user.id)) {
    return fail(res, 403, 'This payment session does not belong to your account.', 'FORBIDDEN')
  }

  // Renewals are separate from orders.
  if (session.metadata?.kind === 'renewal') {
    if (session.payment_status !== 'paid') {
      return fail(res, 409, 'Payment is not confirmed yet.', 'PAYMENT_NOT_CONFIRMED')
    }
    const result = finalizeRenewal(session.metadata.paymentId, session)
    if (!result.ok) return fail(res, 404, 'Renewal record not found.', 'NOT_FOUND')
    return res.json({ ok: true, renewal: true })
  }

  const order = findOrderForSession(session)
  if (!order) return fail(res, 404, 'No order was found for this payment session.', 'NOT_FOUND')
  if (order.customerId !== req.user.id) {
    return fail(res, 403, 'This order does not belong to your account.', 'FORBIDDEN')
  }
  if (!amountMatches(order, session)) {
    return fail(res, 409, 'The paid amount does not match the order total.', 'AMOUNT_MISMATCH')
  }
  if (session.payment_status !== 'paid') {
    return fail(res, 409, 'Payment is not confirmed yet.', 'PAYMENT_NOT_CONFIRMED')
  }

  const result = await finalizeOrder(order.id, session)
  if (!result.ok) return fail(res, 500, 'Could not finalise the order.', 'ORDER_FINALIZE_FAILED')
  return res.json({ order: result.order })
}))

/**
 * Stripe webhook handler. MUST be mounted with express.raw({type:'application/json'})
 * BEFORE express.json() so signature verification sees the original bytes.
 */
export async function stripeWebhookHandler(req, res) {
  if (!stripeConfigured()) return res.status(503).send('Stripe not configured')
  const signature = req.headers['stripe-signature']
  const event = verifyWebhook(req.body, signature)
  if (!event) return res.status(400).send('Invalid signature')

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        if (session.payment_status !== 'paid') break
        if (session.metadata?.kind === 'renewal' && session.metadata?.paymentId) {
          finalizeRenewal(session.metadata.paymentId, session)
          break
        }
        const order = findOrderForSession(session)
        if (order && amountMatches(order, session)) {
          await finalizeOrder(order.id, session)
        } else {
          console.warn('[webhook] checkout.session.completed with no matching order', session.id)
        }
        break
      }
      case 'payment_intent.payment_failed': {
        const intent = event.data.object
        recordPaymentFailure({
          sessionId: intent.metadata?.sessionId || null,
          paymentIntentId: intent.id,
          reason: intent.last_payment_error?.message || 'Payment failed.',
        })
        break
      }
      case 'charge.refunded': {
        const charge = event.data.object
        recordRefund({
          paymentIntentId: typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id,
          chargeId: charge.id,
          sessionId: null,
        })
        break
      }
      default:
        break
    }
    return res.json({ received: true })
  } catch (error) {
    console.error('[webhook] handler error:', error)
    // 500 tells Stripe to retry; the handlers above are idempotent.
    return res.status(500).send('Webhook handler error')
  }
}

export default router
