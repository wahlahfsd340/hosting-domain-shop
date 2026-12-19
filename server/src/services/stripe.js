/**
 * Stripe client wrapper. Lazy-loaded so the API boots without credentials.
 * All secrets stay server-side; only the Checkout URL is returned to browsers.
 */
import Stripe from 'stripe'
import { frontendUrl } from '../utils.js'

let client = null

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY)

export function getStripe() {
  if (!stripeConfigured()) return null
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY)
  return client
}

/**
 * @param {Array<{id:string,name:string,amountMinor:number,qty:number}>} items
 * @param {{id:string,email?:string}} customer
 * @param {Record<string,string>} metadata
 * @param {{currency?:string,successUrl?:string,cancelUrl?:string}} [options]
 */
export async function createCheckoutSession(items, customer, metadata = {}, options = {}) {
  const stripe = getStripe()
  if (!stripe) return { configured: false, pending: true }

  const currency = String(options.currency || 'USD').toLowerCase()
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customer?.email || undefined,
    client_reference_id: customer?.id,
    line_items: items.map((item) => ({
      price_data: {
        currency,
        unit_amount: Math.max(0, Math.round(item.amountMinor || 0)),
        product_data: {
          name: item.name,
          metadata: { itemId: String(item.id || '').slice(0, 500) },
        },
      },
      quantity: Math.max(1, Math.round(item.qty || 1)),
    })),
    success_url: options.successUrl || `${frontendUrl()}/#/payment-return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: options.cancelUrl || `${frontendUrl()}/#/checkout`,
    metadata: Object.fromEntries(
      Object.entries(metadata).map(([key, value]) => [key, String(value ?? '').slice(0, 500)]),
    ),
  })

  return { configured: true, id: session.id, url: session.url, session }
}

export async function retrieveSession(sessionId) {
  const stripe = getStripe()
  if (!stripe || !sessionId) return null
  return stripe.checkout.sessions.retrieve(sessionId)
}

export function verifyWebhook(rawBody, signature) {
  const stripe = getStripe()
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET || !signature) return null
  try {
    return stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (error) {
    console.warn('[stripe] webhook signature verification failed:', error?.message)
    return null
  }
}

export default { stripeConfigured, getStripe, createCheckoutSession, retrieveSession, verifyWebhook }
