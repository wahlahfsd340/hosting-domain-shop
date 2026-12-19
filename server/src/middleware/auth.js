/** Cookie-backed JWT authentication and RBAC. */
import jwt from 'jsonwebtoken'
import { db } from '../db.js'
import { fail, publicUser } from '../utils.js'

export const COOKIE_NAME = 'ni_session'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const secret = () => process.env.JWT_SECRET || 'dev-only-insecure-jwt-secret-change-me'

export function signSession(user) {
  return jwt.sign({ id: user.id, role: user.role }, secret(), { expiresIn: '7d' })
}

function cookieOptions(req) {
  const https = Boolean(req.secure || String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https')
  return {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'Strict' : 'Lax',
    secure: https,
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  }
}

export function setSessionCookie(req, res, token) {
  res.cookie(COOKIE_NAME, token, cookieOptions(req))
}

export function clearSessionCookie(req, res) {
  const opts = cookieOptions(req)
  delete opts.maxAge
  res.clearCookie(COOKIE_NAME, opts)
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME]
  if (!token) return fail(res, 401, 'Authentication required', 'UNAUTHORIZED')
  try {
    const payload = jwt.verify(token, secret())
    const user = db.prepare('SELECT * FROM customers WHERE id = ?').get(payload.id)
    if (!user) return fail(res, 401, 'Session is no longer valid', 'UNAUTHORIZED')
    // Role is read from the database on every request, never trusted from the JWT.
    req.user = publicUser(user)
    req.userRow = user
    return next()
  } catch {
    return fail(res, 401, 'Session expired or invalid', 'UNAUTHORIZED')
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) return fail(res, 401, 'Authentication required', 'UNAUTHORIZED')
  if (req.user.role !== 'admin') return fail(res, 403, 'Admin access required', 'FORBIDDEN')
  return next()
}

export const asyncWrapper = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)
