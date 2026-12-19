/**
 * Namecheap-compatible XML API adapter (registration, renewal, DNS, nameservers).
 * Credential-gated: without credentials it returns pending so callers keep
 * services in `pending_provisioning` instead of claiming a registration.
 */
const configured = () => Boolean(process.env.REGISTRAR_BASE_URL && process.env.REGISTRAR_API_KEY)

function decodeEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function attributesOf(fragment) {
  const attrs = {}
  for (const match of String(fragment).matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) {
    attrs[match[1]] = decodeEntities(match[2])
  }
  return attrs
}

function firstTag(xml, tag) {
  const match = String(xml).match(new RegExp(`<${tag}\\b([^>]*?)/?>`, 'i'))
  return match ? attributesOf(match[1]) : null
}

function allTags(xml, tag) {
  return [...String(xml).matchAll(new RegExp(`<${tag}\\b([^>]*?)/?>`, 'gi'))].map((m) => attributesOf(m[1]))
}

function baseParams(command) {
  const user = process.env.REGISTRAR_API_USER || process.env.REGISTRAR_API_KEY || ''
  return {
    ApiUser: user,
    ApiKey: process.env.REGISTRAR_API_SECRET || process.env.REGISTRAR_API_KEY || '',
    UserName: user,
    Command: command,
    ClientIp: process.env.REGISTRAR_CLIENT_IP || '127.0.0.1',
  }
}

async function call(command, extra = {}) {
  if (!configured()) return { configured: false, pending: true }
  try {
    const url = new URL(process.env.REGISTRAR_BASE_URL)
    for (const [key, value] of Object.entries({ ...baseParams(command), ...extra })) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
    }
    const response = await fetch(url, {
      headers: { Accept: 'application/xml, text/xml, */*' },
      signal: AbortSignal.timeout(15000),
    })
    const xml = await response.text()
    const root = firstTag(xml, 'ApiResponse') || {}
    const error = firstTag(xml, 'Error')
    if (!response.ok || String(root.Status || '').toUpperCase() !== 'OK') {
      return {
        configured: true,
        ok: false,
        error: error?.Message || `Registrar request failed (${response.status})`,
      }
    }
    return { configured: true, ok: true, xml }
  } catch (error) {
    return { configured: true, ok: false, error: error?.message || 'Registrar request failed' }
  }
}

export const isConfigured = configured

export async function registerDomain({ domainName, years = 1, nameservers = [] }) {
  const extra = {
    DomainName: domainName,
    Years: years,
  }
  if (Array.isArray(nameservers) && nameservers.length) extra.Nameservers = nameservers.join(',')
  const result = await call('namecheap.domains.create', extra)
  if (!result.configured || !result.ok) return result
  const created = firstTag(result.xml, 'DomainCreateResult') || {}
  const registered = String(created.Registered || '').toLowerCase() === 'true'
  return {
    configured: true,
    ok: registered,
    registered,
    domainName: created.Domain || domainName,
    expiryDate: created.Expires || null,
    registrar: 'Namecheap',
  }
}

export async function renewDomain({ domainName, years = 1 }) {
  const result = await call('namecheap.domains.renew', { DomainName: domainName, Years: years })
  if (!result.configured || !result.ok) return result
  const renewed = firstTag(result.xml, 'DomainRenewResult') || {}
  const success = String(renewed.Renewed || '').toLowerCase() === 'true'
  return {
    configured: true,
    ok: success,
    renewed: success,
    domainName: renewed.Domain || domainName,
    expiryDate: renewed.Expires || null,
  }
}

export async function getDomains() {
  const result = await call('namecheap.domains.getList', { PageSize: 100 })
  if (!result.configured || !result.ok) return result
  const domains = allTags(result.xml, 'Domain').map((entry) => ({
    domainName: entry.Name,
    expiryDate: entry.Expires || null,
    autoRenew: String(entry.AutoRenew || '').toLowerCase() === 'true',
  }))
  return { configured: true, ok: true, domains }
}

export async function setNameservers({ domainName, nameservers = [] }) {
  const result = await call('namecheap.domains.setNs', {
    DomainName: domainName,
    Nameservers: nameservers.join(','),
  })
  if (!result.configured || !result.ok) return result
  return { configured: true, ok: true, domainName, nameservers }
}

export async function getDnsRecords({ domainName }) {
  const result = await call('namecheap.domains.dns.getHosts', { DomainName: domainName })
  if (!result.configured || !result.ok) return result
  const records = allTags(result.xml, 'host').map((entry) => ({
    name: entry.Name || '',
    type: entry.Type || '',
    address: entry.Address || '',
    ttl: entry.TTL || null,
  }))
  return { configured: true, ok: true, domainName, records }
}

export default { isConfigured, registerDomain, renewDomain, getDomains, setNameservers, getDnsRecords }
