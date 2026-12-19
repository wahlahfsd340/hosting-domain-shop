/** Public authentication routes. */
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import { db } from '../db.js'
import { asyncWrapper, clearSessionCookie, requireAuth, setSessionCookie, signSession } from '../middleware/auth.js'
import { fail, newId, now, publicUser, randomToken, zodFields } from '../utils.js'
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/mailer.js'

const router = Router()

const limiter = (windowMs, limit) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => fail(res, 429, 'Too many attempts. Please try again later.', 'RATE_LIMITED'),
})
const loginLimiter = limiter(15 * 60 * 1000, 10)
const registerLimiter = limiter(15 * 60 * 1000, 5)
const forgotLimiter = limiter(60 * 60 * 1000, 5)

const emailSchema = z.string().trim().toLowerCase()
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid email address')
const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailSchema,
  phone: z.string().trim().max(40).default(''),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(1),
})
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) })
const forgotSchema = z.object({ email: emailSchema })
const resetSchema = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(1),
})

router.post('/register', registerLimiter, asyncWrapper(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Please check the highlighted fields.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const { fullName, email, phone, password, confirmPassword } = parsed.data
  if (password !== confirmPassword) {
    return fail(res, 400, 'Passwords do not match.', 'VALIDATION_ERROR', { confirmPassword: 'Passwords do not match' })
  }
  if (db.prepare('SELECT id FROM customers WHERE email = ? COLLATE NOCASE').get(email)) {
    return fail(res, 409, 'An account with this email already exists.', 'EMAIL_TAKEN', { email: 'Email already registered' })
  }

  const id = newId('cus')
  const createdAt = now()
  const verifyToken = randomToken(24)
  db.prepare(`
    INSERT INTO customers
      (id, fullName, email, phone, company, passwordHash, role, emailVerified, emailVerifyToken, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, '', ?, 'customer', 0, ?, ?, ?)
  `).run(id, fullName, email, phone, bcrypt.hashSync(password, 12), verifyToken, createdAt, createdAt)

  const user = db.prepare('SELECT * FROM customers WHERE id = ?').get(id)
  try {
    await sendVerificationEmail(user, verifyToken)
  } catch (error) {
    console.warn('[auth] verification email failed:', error?.message)
  }
  setSessionCookie(req, res, signSession(publicUser(user)))
  return res.status(201).json({ user: publicUser(user) })
}))

router.post('/login', loginLimiter, asyncWrapper(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Enter your email and password.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const { email, password } = parsed.data
  const user = db.prepare('SELECT * FROM customers WHERE email = ? COLLATE NOCASE').get(email)
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return fail(res, 401, 'Invalid email or password.', 'INVALID_CREDENTIALS')
  }
  setSessionCookie(req, res, signSession(publicUser(user)))
  return res.json({ user: publicUser(user) })
}))

router.post('/logout', (req, res) => {
  clearSessionCookie(req, res)
  return res.json({ ok: true })
})

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }))

router.post('/forgot-password', forgotLimiter, asyncWrapper(async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Enter a valid email address.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const user = db.prepare('SELECT * FROM customers WHERE email = ? COLLATE NOCASE').get(parsed.data.email)
  if (!user) return res.json({ ok: true }) // no account enumeration

  const token = randomToken(24)
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  db.prepare('UPDATE customers SET resetToken = ?, resetTokenExpires = ?, updatedAt = ? WHERE id = ?')
    .run(token, expires, now(), user.id)
  const mail = await sendPasswordResetEmail(user, token)
  return res.json({ ok: true, ...(mail.devToken ? { devToken: mail.devToken } : {}) })
}))

router.post('/reset-password', asyncWrapper(async (req, res) => {
  const parsed = resetSchema.safeParse(req.body || {})
  if (!parsed.success) return fail(res, 400, 'Please check the highlighted fields.', 'VALIDATION_ERROR', zodFields(parsed.error))
  const { token, password, confirmPassword } = parsed.data
  if (password !== confirmPassword) {
    return fail(res, 400, 'Passwords do not match.', 'VALIDATION_ERROR', { confirmPassword: 'Passwords do not match' })
  }
  const user = db.prepare('SELECT * FROM customers WHERE resetToken = ?').get(token)
  if (!user || !user.resetTokenExpires || new Date(user.resetTokenExpires).getTime() < Date.now()) {
    return fail(res, 400, 'This reset link is invalid or has expired.', 'INVALID_TOKEN')
  }
  db.prepare(`
    UPDATE customers SET passwordHash = ?, resetToken = NULL, resetTokenExpires = NULL, updatedAt = ? WHERE id = ?
  `).run(bcrypt.hashSync(password, 12), now(), user.id)
  return res.json({ ok: true })
}))

router.get('/verify-email', (req, res) => {
  const token = String(req.query.token || '')
  const user = token ? db.prepare('SELECT id FROM customers WHERE emailVerifyToken = ?').get(token) : null
  if (user) {
    db.prepare('UPDATE customers SET emailVerified = 1, emailVerifyToken = NULL, updatedAt = ? WHERE id = ?')
      .run(now(), user.id)
  }
  const frontend = String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')
  return res.redirect(302, `${frontend}/#/login?verified=${user ? 1 : 0}`)
})

export default router
