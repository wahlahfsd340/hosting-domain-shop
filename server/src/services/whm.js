/**
 * WHM API 1 service (production-ready, modular).
 *
 * Connects with:
 *   WHM_HOST=https://your-whm-host:2087   (or WHM_BASE_URL)
 *   WHM_USERNAME=root
 *   WHM_API_TOKEN=your_api_token
 *   WHM_ALLOW_SELF_SIGNED=false            (true only for trusted private networks)
 *
 * Auth header (WHM API token format):
 *   Authorization: whm <username>:<token>
 *
 * Notes:
 * - Never logs or returns secrets.
 * - Handles WHM API errors where metadata.result === 0.
 * - Supports self-signed certs ONLY when WHM_ALLOW_SELF_SIGNED=true.
 */
import crypto from 'node:crypto'
import https from 'node:https'

const DEFAULT_TIMEOUT_MS = 15000
const RESERVED_USERNAMES = new Set([
  'root', 'admin', 'administrator', 'cpanel', 'whm', 'webmail', 'mysql', 'mariadb',
  'postgres', 'postmaster', 'mail', 'ftp', 'sshd', 'daemon', 'bin', 'sys', 'sync',
  'games', 'man', 'lp', 'news', 'uucp', 'proxy', 'www', 'backup', 'named', 'nobody',
  'irc', 'gnats', 'systemd', 'messagebus', 'apache', 'nginx', 'exim', 'dovecot',
  'nscd', 'rpc', 'sshd', 'haldaemon', 'ntp', 'dbus', 'test', 'guest', 'user',
])

function env(name, fallback = '') {
  return String(process.env[name] ?? fallback).trim()
}

export function getWhmConfig() {
  const host = env('WHM_HOST') || env('WHM_BASE_URL')
  const username = env('WHM_USERNAME', 'root') || 'root'
  const token = env('WHM_API_TOKEN')
  const allowSelfSigned = ['1', 'true', 'yes', 'on'].includes(env('WHM_ALLOW_SELF_SIGNED').toLowerCase())
  return { host, username, token, allowSelfSigned }
}

export function isConfigured() {
  const { host, token } = getWhmConfig()
  return Boolean(host && token)
}

function normalizeBaseUrl(host) {
  const raw = String(host || '').trim()
  if (!raw) throw new Error('WHM_HOST/WHM_BASE_URL is missing')
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  const url = new URL(withProtocol)
  // WHM API is served over 2087 by default.
  if (!url.port) url.port = '2087'
  return url.toString().replace(/\/$/, '')
}

function buildUrl(path, params = {}) {
  const { host } = getWhmConfig()
  const base = normalizeBaseUrl(host)
  const url = new URL(`${base}/${String(path).replace(/^\//, '')}`)
  // WHM JSON API: api.version=1 is safest for API 1 calls.
  if (!params['api.version']) url.searchParams.set('api.version', '1')
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    url.searchParams.set(key, String(value))
  }
  return url
}

function safeErrorMessage(error) {
  const msg = error?.message || 'WHM request failed'
  // Avoid leaking token/host internals in weird cases.
  return String(msg).slice(0, 300)
}

function logWhmError(action, result) {
  // Never log secrets. Log only action + WHM reason/status.
  console.error('[whm]', action, {
    ok: false,
    status: result.status ?? null,
    reason: result.error || result.reason || 'Unknown WHM error',
  })
}

async function whmRequest(path, params = {}, { method = 'GET', timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (!isConfigured()) {
    return { configured: false, ok: false, pending: true, error: 'WHM is not configured' }
  }

  const { username, token, allowSelfSigned } = getWhmConfig()
  const url = buildUrl(path, params)

  // Node's built-in fetch (undici) does not accept a Node https.Agent.
  // For self-signed certs on a trusted private WHM host, use https.request.
  if (allowSelfSigned) {
    return whmRequestViaHttps(url, { method, timeoutMs, username, token })
  }

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `whm ${username}:${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
    })

    const body = await response.json().catch(() => ({}))
    return normalizeWhmBody(response.status, body)
  } catch (error) {
    return { configured: true, ok: false, error: safeErrorMessage(error) }
  }
}

function whmRequestViaHttps(url, { method, timeoutMs, username, token }) {
  return new Promise((resolve) => {
    const req = https.request(
      url,
      {
        method,
        rejectUnauthorized: false, // ONLY when WHM_ALLOW_SELF_SIGNED=true
        headers: {
          Authorization: `whm ${username}:${token}`,
          Accept: 'application/json',
        },
      },
      (res) => {
        let raw = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => { raw += chunk })
        res.on('end', () => {
          let body = {}
          try { body = raw ? JSON.parse(raw) : {} } catch { body = { raw } }
          resolve(normalizeWhmBody(res.statusCode || 0, body))
        })
      },
    )
    req.on('error', (error) => resolve({ configured: true, ok: false, error: safeErrorMessage(error) }))
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`WHM request timed out after ${timeoutMs}ms`))
    })
    req.end()
  })
}

function normalizeWhmBody(status, body) {
  // WHM API 1 responses usually include metadata.result (1 success, 0 failure).
  const metadata = body?.metadata || body?.result?.[0] || {}
  const resultFlag = metadata.result ?? body?.result
  const reason = metadata.reason || metadata.message || body?.reason || body?.error || null

  if (status < 200 || status >= 300) {
    return { configured: true, ok: false, status, error: reason || `WHM HTTP ${status}`, body }
  }

  if (resultFlag === 0 || resultFlag === '0' || body?.error) {
    return {
      configured: true,
      ok: false,
      status,
      error: reason || body?.error || 'WHM reported failure (metadata.result === 0)',
      body,
    }
  }

  return { configured: true, ok: true, status, data: body?.data ?? body, raw: body }
}

/** Generate a strong cPanel/WHM password (letters+numbers+symbols). */
export function generateStrongPassword(length = 20) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%^*()-_=+'
  const all = upper + lower + digits + symbols
  const pick = (chars) => chars[crypto.randomInt(0, chars.length)]
  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)]
  const rest = Array.from({ length: Math.max(length - required.length, 8) }, () => pick(all))
  const combined = [...required, ...rest]
  // Fisher-Yates shuffle
  for (let i = combined.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1)
    ;[combined[i], combined[j]] = [combined[j], combined[i]]
  }
  return combined.join('')
}

/**
 * Generate a valid cPanel username from a domain.
 * Rules applied: 8-16 lowercase alphanumeric characters, starts with a letter,
 * no reserved words, avoids usernames already used in the database.
 */
export function generateCpanelUsername(domain, { maxLength = 8, existing = [] } = {}) {
  const taken = new Set((existing || []).map((v) => String(v).toLowerCase()))
  const cap = Math.max(8, Math.min(16, Number(maxLength) || 8))
  const minLength = Math.min(8, cap)

  const baseRaw = String(domain || '')
    .toLowerCase()
    .replace(/^www\./, '')
    .split('.')[0]
    .replace(/[^a-z0-9]/g, '')

  let base = baseRaw.replace(/^[^a-z]+/, '') // must start with letter
  if (!base) base = 'nihost'
  base = base.slice(0, Math.max(3, cap - 2))
  while (base.length < minLength) {
    base += crypto.randomBytes(2).toString('hex').slice(0, minLength - base.length)
  }
  base = base.slice(0, cap)

  const candidates = []
  candidates.push(base.slice(0, cap))
  for (let i = 0; i < 50; i += 1) {
    const suffix = crypto.randomBytes(2).toString('hex').slice(0, 2)
    candidates.push(`${base.slice(0, cap - suffix.length)}${suffix}`.slice(0, cap))
  }
  candidates.push(`ni${crypto.randomBytes(4).toString('hex')}`.slice(0, cap))

  for (const candidate of candidates) {
    const name = candidate.toLowerCase()
    if (!/^[a-z][a-z0-9]{7,15}$/.test(name)) continue
    if (name.length < minLength || name.length > cap) continue
    if (RESERVED_USERNAMES.has(name)) continue
    if (taken.has(name)) continue
    return name
  }
  // Last-resort safe name (always at least 8 chars).
  return `ni${crypto.randomBytes(4).toString('hex')}`.slice(0, cap)
}

/**
 * Create a cPanel account via WHM API 1 (createacct).
 * Required by WHM: username, domain. Package name maps to pkg.
 */
export async function createAccount({
  username,
  domain,
  plan,
  packageName,
  email,
  contactemail,
  password,
  owner = env('WHM_USERNAME', 'root'),
} = {}) {
  const pkg = packageName || plan
  const finalPassword = password || generateStrongPassword(20)
  const payload = {
    username,
    domain,
    pkg,
    plan: pkg,
    password: finalPassword,
    contactemail: contactemail || email,
    owner,
    savepkg: 0,
    'api.version': 1,
  }

  const result = await whmRequest('json-api/createacct', payload, { method: 'GET', timeoutMs: 30000 })
  if (!result.configured || !result.ok) {
    logWhmError('createacct', result)
    return { ...result, username, domain, packageName: pkg }
  }

  // WHM may return useful data in different shapes; keep it defensive.
  const data = result.data || {}
  const account = data?.account || data || {}
  return {
    configured: true,
    ok: true,
    username: account.username || username,
    domain: account.domain || domain,
    packageName: pkg,
    server: account.servername || data?.servername || null,
    ip: account.ip || account.ipv4 || data?.ip || null,
    nameservers: data?.nameservera ? [data.nameservera, data.nameserverb].filter(Boolean) : undefined,
    rawMessage: data?.result?.[0]?.statusmsg || data?.statusmsg || null,
  }
}

// Backward-compatible alias
export const createCpanelAccount = createAccount

export async function suspendAccount({ username, reason = 'Subscription expired or suspended by administrator' } = {}) {
  const result = await whmRequest('json-api/suspendacct', { user: username, reason, 'api.version': 1 })
  if (!result.ok && result.configured) logWhmError('suspendacct', result)
  return result.configured && result.ok
    ? { configured: true, ok: true, username, status: 'suspended' }
    : result
}

export async function unsuspendAccount({ username } = {}) {
  const result = await whmRequest('json-api/unsuspendacct', { user: username, 'api.version': 1 })
  if (!result.ok && result.configured) logWhmError('unsuspendacct', result)
  return result.configured && result.ok
    ? { configured: true, ok: true, username, status: 'active' }
    : result
}

export async function terminateAccount({ username, keepDns = false } = {}) {
  const result = await whmRequest('json-api/removeacct', {
    user: username,
    keepdns: keepDns ? 1 : 0,
    'api.version': 1,
  }, { method: 'GET', timeoutMs: 30000 })
  if (!result.ok && result.configured) logWhmError('removeacct', result)
  return result.configured && result.ok
    ? { configured: true, ok: true, username, status: 'terminated' }
    : result
}

// Alias names requested by some integrations.
export const removeacct = terminateAccount

/** List WHM packages so website plans can be synced. */
export async function listPackages() {
  const result = await whmRequest('json-api/listpkgs', { 'api.version': 1 })
  if (!result.ok) {
    if (result.configured) logWhmError('listpkgs', result)
    return result
  }
  const pkgs = Array.isArray(result.data?.pkg) ? result.data.pkg
    : Array.isArray(result.data?.packages) ? result.data.packages
    : Array.isArray(result.raw?.package) ? result.raw.package
    : []

  const packages = pkgs.map((pkg) => ({
    name: pkg.name || pkg.pkg || '',
    quota: pkg.quota ?? null,
    bwlimit: pkg.bwlimit ?? pkg.bwl ?? null,
    maxftp: pkg.maxftp ?? null,
    maxsql: pkg.maxsql ?? null,
    maxpop: pkg.maxpop ?? null,
    maxaddon: pkg.maxaddon ?? null,
    hasshell: pkg.hasshell ?? null,
  })).filter((p) => p.name)

  return { configured: true, ok: true, packages }
}

/** List cPanel accounts (useful for admin diagnostics). */
export async function listAccounts() {
  const result = await whmRequest('json-api/listaccts', { 'api.version': 1 })
  if (!result.ok) {
    if (result.configured) logWhmError('listaccts', result)
    return result
  }
  const accounts = (result.data?.acct || []).map((entry) => ({
    username: entry.user,
    domain: entry.domain,
    ip: entry.ip || null,
    plan: entry.plan || null,
    suspended: Boolean(entry.suspended),
  }))
  return { configured: true, ok: true, accounts }
}

/**
 * Create a temporary one-click cPanel login URL (SSO) for the client area.
 * Uses WHM API 1 create_user_session.
 */
export async function createUserSession({ username, service = 'cpaneld', locale = 'en' } = {}) {
  const result = await whmRequest('json-api/create_user_session', {
    user: username,
    service,
    locale,
  })
  if (!result.ok) {
    if (result.configured) logWhmError('create_user_session', result)
    return result
  }
  const url = result.data?.url || result.raw?.data?.url || null
  if (!url) {
    return { configured: true, ok: false, error: 'WHM did not return a session URL' }
  }
  return { configured: true, ok: true, url, expiresInSeconds: result.data?.expires || null }
}

export default {
  isConfigured,
  getWhmConfig,
  generateStrongPassword,
  generateCpanelUsername,
  createAccount,
  createCpanelAccount,
  suspendAccount,
  unsuspendAccount,
  terminateAccount,
  removeacct,
  listPackages,
  listAccounts,
  createUserSession,
}
