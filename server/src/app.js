/** Express application wiring. */
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'

import authRouter from './routes/auth.js'
import catalogRouter from './routes/catalog.js'
import meRouter from './routes/me.js'
import checkoutRouter from './routes/checkout.js'
import paymentsRouter, { stripeWebhookHandler } from './routes/payments.js'
import invoicesRouter from './routes/invoices.js'
import adminRouter from './routes/admin.js'
import { fail } from './utils.js'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)

  const allowed = String(process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean)

  app.use(cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true) // server-to-server / curl
      const normalized = origin.replace(/\/$/, '')
      if (allowed.includes(normalized)) return callback(null, true)
      return callback(new Error(`Origin not allowed by CORS: ${origin}`))
    },
    credentials: true,
  }))
  app.use(cookieParser())

  // Stripe webhook MUST receive the raw body for signature verification.
  // Mount it before express.json().
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), stripeWebhookHandler)

  app.use(express.json({ limit: '1mb' }))

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'next-innovations-api', time: new Date().toISOString() }))

  app.use('/api/auth', authRouter)
  app.use('/api/catalog', catalogRouter)
  // Contract exposes /integrations/status and /renew/session at the top level.
  app.use('/api', meRouter)
  app.use('/api/checkout', checkoutRouter)
  // /payments/verify-session lives here (webhook already mounted above).
  app.use('/api/payments', paymentsRouter)
  app.use('/api/invoices', invoicesRouter)
  app.use('/api/admin', adminRouter)

  app.use((_req, res) => fail(res, 404, 'Route not found', 'NOT_FOUND'))

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.message?.startsWith('Origin not allowed by CORS')) {
      return fail(res, 403, 'Origin not allowed', 'CORS')
    }
    if (err?.type === 'entity.parse.failed') {
      return fail(res, 400, 'Invalid JSON body', 'BAD_JSON')
    }
    console.error('[api] unhandled error:', err)
    return fail(res, err.status || 500, err.message || 'Internal server error', err.code || 'INTERNAL_ERROR')
  })

  return app
}

export default createApp
