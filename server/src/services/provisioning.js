/**
 * Turns paid order items into real hosting/domain records and calls the
 * external adapters. Missing credentials or adapter failures never produce
 * invented usernames, IPs, DNS records or "active" statuses.
 */
import { db } from '../db.js'
import { newId, now, parseJson, sendNotification } from '../utils.js'
import * as whm from './whm.js'
import * as registrar from './registrar.js'

const MONTHS = { Monthly: 1, Yearly: 12, '2 Years': 24 }

function addMonths(isoDate, months) {
  const date = new Date(isoDate || Date.now())
  const originalDay = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + months)
  if (date.getUTCDate() < originalDay) date.setUTCDate(0)
  return date.toISOString()
}

function daysBefore(isoDate, days = 30) {
  return new Date(new Date(isoDate).getTime() - days * 86400000).toISOString()
}

function cycleMonths(cycle) {
  const text = String(cycle || '')
  if (/2\s*Years?/i.test(text)) return MONTHS['2 Years']
  if (/Year/i.test(text)) return MONTHS.Yearly
  return MONTHS.Monthly
}

export function classifyItem(item) {
  const id = String(item?.id || item?.productId || '')
  const name = String(item?.name || '')
  if (/^dom-/i.test(id) || /^domain:\s*/i.test(name)) return 'domain'
  if (/^host-/i.test(id) || /^hosting-/i.test(id)) return 'hosting'

  const product = db.prepare('SELECT kind FROM products WHERE id = ?').get(id)
  if (product) return product.kind
  const plan = db.prepare('SELECT id FROM hosting_plans WHERE id = ? OR lower(name) = lower(?)').get(id, name)
  if (plan) return 'hosting'
  const plans = db.prepare('SELECT name FROM hosting_plans').all()
  if (plans.some((row) => name.toLowerCase().includes(row.name.toLowerCase()))) return 'hosting'
  return 'product'
}

function markPending(table, id, reason) {
  db.prepare(`UPDATE ${table} SET status = 'pending', provisioningState = 'pending_provisioning', updatedAt = ? WHERE id = ?`)
    .run(now(), id)
  // customerId NULL makes this an admin-only notification.
  sendNotification(db, {
    customerId: null,
    title: 'Manual provisioning required',
    message: reason,
    type: 'provisioning',
    relatedId: id,
  })
}

/** Create (once) real service rows for every paid order item. */
export function createProvisioningRecords(orderId) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  if (!order) throw new Error('Order not found')
  const items = db.prepare('SELECT * FROM order_items WHERE orderId = ? ORDER BY rowid').all(orderId)
  const primaryDomain = items
    .filter((item) => classifyItem(item) === 'domain')
    .map((item) => parseJson(item.meta, {}).domainName)
    .find(Boolean) || null

  const created = { hosting: [], domains: [] }
  db.transaction(() => {
    for (const item of items) {
      const kind = ['hosting', 'domain', 'product'].includes(item.kind) ? item.kind : classifyItem(item)
      const meta = parseJson(item.meta, {})
      const expiryDate = addMonths(order.createdAt, cycleMonths(item.cycle))

      if (kind === 'hosting') {
        if (db.prepare('SELECT id FROM hosting_services WHERE orderItemId = ?').get(item.id)) continue
        const id = newId('hsvc')
        db.prepare(`
          INSERT INTO hosting_services
            (id, customerId, orderId, orderItemId, plan, planId, domain, purchaseDate,
             expiryDate, renewalDate, status, provisioningState, createdAt, updatedAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending_provisioning', ?, ?)
        `).run(
          id, order.customerId, order.id, item.id, item.name,
          meta.planId || item.productId || '', meta.domainName || primaryDomain || null,
          order.createdAt, expiryDate, daysBefore(expiryDate), now(), now(),
        )
        created.hosting.push(id)
      } else if (kind === 'domain') {
        if (db.prepare('SELECT id FROM domain_registrations WHERE orderItemId = ?').get(item.id)) continue
        const domainName = meta.domainName || String(item.name).replace(/^domain:\s*/i, '').trim()
        if (!domainName) continue
        const tld = `.${domainName.split('.').pop()}`
        const id = newId('dmn')
        db.prepare(`
          INSERT INTO domain_registrations
            (id, customerId, orderId, orderItemId, domainName, tld, registrationDate,
             expiryDate, renewalDate, registrar, status, autoRenew, provisioningState, createdAt, updatedAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'pending', 0, 'pending_provisioning', ?, ?)
        `).run(
          id, order.customerId, order.id, item.id, domainName, tld, now(),
          addMonths(now(), 12), null, now(), now(),
        )
        created.domains.push(id)
      }
    }
  })()
  return created
}

export async function provisionHosting(serviceId) {
  const service = db.prepare('SELECT * FROM hosting_services WHERE id = ?').get(serviceId)
  if (!service) return { ok: false, error: 'NOT_FOUND' }
  if (service.status === 'active' && service.provisioningState === 'provisioned' && service.username) {
    return { ok: true, already: true, id: serviceId, username: service.username }
  }
  if (!whm.isConfigured()) {
    markPending('hosting_services', serviceId, `WHM is not configured; hosting service ${serviceId} needs manual provisioning.`)
    return { configured: false, pending: true }
  }

  const customer = db.prepare('SELECT email FROM customers WHERE id = ?').get(service.customerId)
  const existingUsernames = db.prepare("SELECT username FROM hosting_services WHERE username IS NOT NULL AND username != ''").all().map((r) => r.username)
  const username = whm.generateCpanelUsername(service.domain || service.plan || 'nihost', { maxLength: 8, existing: existingUsernames })
  const password = whm.generateStrongPassword(20)
  const attemptedDomain = service.domain || `${username}.example.invalid`
  const packageName = service.planId || service.plan || 'starter'

  // IMPORTANT: createacct is called ONLY after verified payment (finalizeOrder/webhook) or explicit admin retry.
  const result = await whm.createAccount({
    username,
    domain: attemptedDomain,
    packageName,
    plan: packageName,
    password,
    email: customer?.email,
    contactemail: customer?.email,
  })

  if (!result.ok) {
    // whmService logs metadata.result===0 / errors; keep DB in safe pending state.
    console.error('[provisioning] WHM createacct failed', { serviceId, reason: result.error || 'unknown' })
    markPending('hosting_services', serviceId,
      `WHM createacct failed for service ${serviceId} (${service.domain || 'no-domain'}): ${result.error || 'unknown error'}`)
    return result
  }

  // Save only real/confirmed values. Never store the generated password.
  // Persist cpanelUsername, domain, packageName, status and serverIp, linked
  // to the order via hosting_services.orderId.
  db.prepare(`
    UPDATE hosting_services
    SET username = ?, cpanelUsername = ?, packageName = ?, server = ?, ip = ?, serverIp = ?,
        domain = COALESCE(domain, ?), status = 'active', provisioningState = 'provisioned', updatedAt = ?
    WHERE id = ?
  `).run(
    result.username || username,
    result.username || username,
    packageName,
    result.server || null,
    result.ip || null,
    result.ip || null,
    result.domain || attemptedDomain,
    now(),
    serviceId,
  )

  sendNotification(db, {
    customerId: service.customerId,
    title: 'Hosting account ready',
    message: `Your hosting service (${service.plan}) is active. Use "Login to cPanel" in your Client Portal.`,
    type: 'provisioning',
    relatedId: serviceId,
  })
  return { configured: true, ok: true, id: serviceId, username: result.username || username, packageName, serverIp: result.ip || null }
}

export async function provisionDomain(registrationId) {
  const registration = db.prepare('SELECT * FROM domain_registrations WHERE id = ?').get(registrationId)
  if (!registration) return { ok: false, error: 'NOT_FOUND' }
  if (!registrar.isConfigured()) {
    markPending('domain_registrations', registrationId,
      `Registrar is not configured; domain ${registration.domainName} is not registered yet.`)
    return { configured: false, pending: true }
  }

  const result = await registrar.registerDomain({ domainName: registration.domainName, years: 1 })
  if (!result.ok) {
    markPending('domain_registrations', registrationId,
      `Registrar could not register ${registration.domainName}: ${result.error || 'unconfirmed'}. Manual action required.`)
    return result
  }

  const expiryDate = result.expiryDate
    ? new Date(result.expiryDate).toISOString()
    : addMonths(now(), 12)
  db.prepare(`
    UPDATE domain_registrations
    SET registrar = ?, status = 'active', provisioningState = 'registered',
        expiryDate = ?, renewalDate = ?, updatedAt = ?
    WHERE id = ?
  `).run(result.registrar || 'Namecheap', expiryDate, daysBefore(expiryDate, 30), now(), registrationId)
  sendNotification(db, {
    customerId: registration.customerId,
    title: 'Domain registered',
    message: `${registration.domainName} is now registered.`,
    type: 'provisioning',
    relatedId: registrationId,
  })
  return { configured: true, ok: true, id: registrationId }
}

/** Called only after Stripe confirms payment. */
export async function provisionOrder(orderId) {
  const created = createProvisioningRecords(orderId)
  const results = { hosting: [], domains: [] }
  for (const id of created.hosting) results.hosting.push(await provisionHosting(id))
  for (const id of created.domains) results.domains.push(await provisionDomain(id))
  return results
}

export default { classifyItem, createProvisioningRecords, provisionHosting, provisionDomain, provisionOrder }
