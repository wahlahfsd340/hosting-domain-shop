/** Shared helpers: ids, money, promos, responses, auditing, notifications. */
import crypto from 'node:crypto'

export const now = () => new Date().toISOString()
export const newId = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(6).toString('hex')}`
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex')

export const money = (value) => Math.round((Number(value) || 0) * 100) / 100
export const minorUnits = (value) => Math.round(money(value) * 100)

export const PROMOS = { NEXT30: 0.3, HOST50: 0.5 }
export function computePromotion(subtotal, code) {
  const normalized = String(code || '').trim().toUpperCase()
  const rate = PROMOS[normalized] || 0
  const base = money(subtotal)
  const discount = money(base * rate)
  return {
    code: rate ? normalized : null,
    rate,
    subtotal: base,
    discount,
    total: money(base - discount),
  }
}

// Server-side FX rates mirror src/data/siteData.js so the frontend cannot
// choose an arbitrary amount by switching currencies.
export const CURRENCIES = ['USD', 'PKR', 'EUR', 'GBP']
export const CURRENCY_RATES = { USD: 1, PKR: 278, EUR: 0.92, GBP: 0.79 }
export function normalizeCurrency(value) {
  const code = String(value || 'USD').toUpperCase()
  return CURRENCIES.includes(code) ? code : 'USD'
}
export const convertUsd = (usdAmount, currency) =>
  money(money(usdAmount) * (CURRENCY_RATES[normalizeCurrency(currency)] || 1))

export function fail(res, status, error, code, fields) {
  const body = { error }
  if (code) body.code = code
  if (fields) body.fields = fields
  return res.status(status).json(body)
}

export function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function publicUser(row) {
  if (!row) return null
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    emailVerified: Boolean(row.emailVerified),
    createdAt: row.createdAt,
  }
}

export function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim()
  return req.ip || req.socket?.remoteAddress || ''
}

export function audit(db, { adminId = null, action, targetType = '', targetId = null, ip = '', details = {} }) {
  db.prepare(`
    INSERT INTO audit_logs (id, adminId, action, targetType, targetId, ip, details, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(newId('log'), adminId || null, action, targetType || '', targetId ?? null, ip || '',
    JSON.stringify(details || {}), now())
}

export function sendNotification(db, { customerId = null, title, message, type = 'general', relatedId = null }) {
  const id = newId('ntf')
  db.prepare(`
    INSERT INTO notifications (id, customerId, title, message, type, relatedId, read, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, customerId || null, title, message, type || 'general', relatedId || null, now())
  return id
}

/** Mask secrets for the admin integrations view — never return raw tokens. */
export function mask(value) {
  if (!value) return ''
  const text = String(value)
  if (text.length <= 4) return '••••'
  return `${text.slice(0, 2)}••••${text.slice(-4)}`
}

/** Convert zod issues into the contract's `fields` map. */
export function zodFields(error) {
  const fields = {}
  for (const issue of error?.issues || []) {
    const key = String(issue.path?.[0] ?? '_')
    if (!fields[key]) fields[key] = issue.message
  }
  return fields
}

export function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}

export const isDevMode = () =>
  ['1', 'true', 'yes', 'on'].includes(String(process.env.DEV_MODE || '').toLowerCase())

export const frontendUrl = () => String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')
