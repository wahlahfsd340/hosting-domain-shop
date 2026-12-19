import { useCallback, useEffect, useRef, useState } from 'react'
import PortalOrb from '../components/PortalOrb'
import { useAuth } from '../context/AuthContext'
import { API_BASE, ApiError, api } from '../services/api'
import { useCpanelButtonAnimations, useGsapPageAnimations } from '../utils/gsapAnimations'
import '../styles/portal.css'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: '◈' },
  { id: 'services', label: 'My Services', icon: '▦' },
  { id: 'hosting', label: 'Hosting', icon: '▤' },
  { id: 'domains', label: 'Domains', icon: '◎' },
  { id: 'orders', label: 'Orders', icon: '▧' },
  { id: 'invoices', label: 'Invoices', icon: '🧾' },
  { id: 'payments', label: 'Payments', icon: '💳' },
  { id: 'support', label: 'Support', icon: '✦' },
  { id: 'profile', label: 'My Profile', icon: '☺' },
  { id: 'notifications', label: 'Notifications', icon: '🔔' },
]

const SECTIONS = NAV_ITEMS.map((item) => item.id)
const ROUTE_BY_SECTION = {
  overview: 'dashboard', services: 'my-services', hosting: 'my-hosting', domains: 'my-domains',
  orders: 'orders', invoices: 'invoices', payments: 'payments', support: 'support',
  profile: 'profile', notifications: 'notifications',
}
const SECTION_ALIASES = {
  dashboard: 'overview', portal: 'overview', 'client-portal': 'overview',
  'my-services': 'services', 'my-hosting': 'hosting', 'my-domains': 'domains', tickets: 'support',
}
const ENDPOINTS = {
  overview: ['overview'], services: ['hosting', 'domains'], hosting: ['hosting'],
  domains: ['domains'], orders: ['orders'], invoices: ['invoices'], payments: ['payments'],
  support: ['tickets'], profile: [], notifications: ['notifications'],
}
const META = {
  overview: { kicker: 'CONTROL CENTER', title: 'Overview', desc: 'Everything you own, in one place.' },
  services: { kicker: 'ALL ASSETS', title: 'My Services', desc: 'Hosting and domains under one roof.' },
  hosting: { kicker: 'INFRASTRUCTURE', title: 'Hosting', desc: 'Provisioning, usage and account details.' },
  domains: { kicker: 'REGISTRATIONS', title: 'Domains', desc: 'Dates, registrar and renewal controls.' },
  orders: { kicker: 'PURCHASE HISTORY', title: 'Orders', desc: 'Every order you have placed.' },
  invoices: { kicker: 'BILLING', title: 'Invoices', desc: 'Downloadable proof of purchase.' },
  payments: { kicker: 'TRANSACTIONS', title: 'Payments', desc: 'Status and reference for each payment.' },
  support: { kicker: 'WE ARE HERE', title: 'Support', desc: 'Open tickets and talk to our team.' },
  profile: { kicker: 'ACCOUNT', title: 'My Profile', desc: 'Your contact details and verification.' },
  notifications: { kicker: 'INBOX', title: 'Notifications', desc: 'Account updates, newest first.' },
}

const itemsOf = (data, key) => (Array.isArray(data?.[key]?.items) ? data[key].items : [])
const isPending = (item) => item?.provisioningState === 'pending_provisioning'
const hidden = (item, value) => (isPending(item) ? 'Not provisioned yet' : value || '—')

function money(value, currency = 'USD') {
  const amount = Number(value || 0)
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
  } catch {
    return `$${amount.toFixed(2)}`
  }
}

function fmtDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function StatusChip({ status }) {
  const key = String(status || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return <span className={`portal-chip portal-chip--${key}`}>{status || '—'}</span>
}

function UsageBar({ label, used, limit, unit }) {
  const u = Number(used || 0)
  const l = Number(limit || 0)
  const pct = l > 0 ? Math.min(100, Math.round((u / l) * 100)) : 0
  return (
    <div className="portal-usage">
      <div className="portal-usage-head"><span>{label}</span><span>{u} / {l} {unit}</span></div>
      <div className="portal-progress"><span style={{ width: `${pct}%` }} /></div>
      <small>{pct}% used</small>
    </div>
  )
}

function EmptyState({ icon = '◇', title, text, actionLabel, onAction }) {
  return (
    <div className="portal-empty gsap-reveal">
      <span className="portal-empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel ? <button type="button" className="btn btn-sm" onClick={onAction}>{actionLabel}</button> : null}
    </div>
  )
}

function SkeletonBlock({ count = 4 }) {
  return (
    <div className="portal-skeleton-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} className="portal-skeleton skeleton-card" />)}
      <div className="portal-skeleton skeleton-line w40" />
      <div className="portal-skeleton skeleton-line w70" />
      <div className="portal-skeleton skeleton-table" />
    </div>
  )
}

function usePortalData(section, enabled) {
  const [data, setData] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [nonce, setNonce] = useState(0)
  const retry = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    setLoading(true)
    setError(null)
    const keys = [...new Set(['notifications', ...(ENDPOINTS[section] || [])])]
    Promise.allSettled(keys.map((key) => api.get(`/me/${key}`))).then((results) => {
      if (!alive) return
      const next = {}
      let first = null
      let network = false
      results.forEach((res, i) => {
        if (res.status === 'fulfilled') next[keys[i]] = res.value
        else if (res.reason?.code === 'NETWORK_ERROR') network = true
        else if (!first) first = res.reason
      })
      setData((prev) => ({ ...prev, ...next }))
      setError(
        network
          ? new ApiError('Backend not running — see README / run npm run dev:server.', 0, { code: 'NETWORK_ERROR' })
          : first,
      )
      setLoading(false)
    })
    return () => { alive = false }
  }, [section, enabled, nonce])

  return { data, loading, error, retry, setData }
}

function OverviewSection({ overview, go, renew }) {
  const stats = overview?.stats || {}
  const transactions = Array.isArray(overview?.recentTransactions) ? overview.recentTransactions : []
  const renewals = Array.isArray(overview?.upcomingRenewals) ? overview.upcomingRenewals : []
  const cards = [
    { label: 'Total Services', value: stats.services, icon: '▦', tone: 'orange' },
    { label: 'Active Hosting', value: stats.activeHosting, icon: '▤', tone: 'green' },
    { label: 'Active Domains', value: stats.activeDomains, icon: '◎', tone: 'blue' },
    { label: 'Pending Orders', value: stats.pendingOrders, icon: '▧', tone: 'amber' },
    { label: 'Upcoming Renewals', value: stats.renewals, icon: '◷', tone: 'purple' },
  ]

  return (
    <div className="portal-section">
      <section className="portal-hero gsap-reveal">
        <div className="portal-hero-orb"><PortalOrb /></div>
        <div className="portal-hero-copy">
          <span className="section-kicker">NEXT INNOVATIONS · CLIENT PORTAL</span>
          <h2>Everything you run, <em>under control.</em></h2>
          <p>Your hosting, domains, billing and support — live from one secure dashboard.</p>
          <div className="portal-hero-actions">
            <button type="button" className="btn btn-sm" onClick={() => go('hosting')}>View my hosting</button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => go('support')}>Get support</button>
          </div>
        </div>
        <div className="portal-hero-ring" aria-hidden="true" />
      </section>

      <div className="portal-stat-grid gsap-stagger-group">
        {cards.map((card) => (
          <article key={card.label} className={`portal-stat card gsap-item portal-stat--${card.tone}`}>
            <span className="portal-stat-icon">{card.icon}</span>
            <span className="portal-stat-label">{card.label}</span>
            <strong className="portal-stat-value">{card.value ?? 0}</strong>
            <span className="portal-stat-foot">Live from your account</span>
          </article>
        ))}
      </div>

      <div className="portal-two-col gsap-stagger-group">
        <section className="portal-panel card gsap-item">
          <header className="portal-panel-head">
            <div><span className="section-kicker">ACTIVITY</span><h3>Recent Transactions</h3></div>
            <button type="button" className="portal-text-btn" onClick={() => go('payments')}>View all →</button>
          </header>
          {transactions.length ? (
            <div className="portal-table-wrap">
              <table className="host-table portal-table">
                <thead><tr><th>Ref</th><th>Date</th><th>Details</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {transactions.map((tx, i) => (
                    <tr key={tx.id || i}>
                      <td className="portal-mono">{tx.id || tx.orderId || '—'}</td>
                      <td>{fmtDate(tx.date || tx.createdAt)}</td>
                      <td>{tx.description || tx.title || tx.type || 'Transaction'}</td>
                      <td>{money(tx.total ?? tx.amount, tx.currency)}</td>
                      <td><StatusChip status={tx.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon="🧾" title="No transactions yet" text="Purchases and renewals will appear here automatically." actionLabel="Add a service" onAction={() => go('hosting')} />
          )}
        </section>

        <section className="portal-panel card gsap-item">
          <header className="portal-panel-head">
            <div><span className="section-kicker">COMING UP</span><h3>Upcoming Renewals</h3></div>
            <button type="button" className="portal-text-btn" onClick={() => go('services')}>My services →</button>
          </header>
          {renewals.length ? (
            <ul className="portal-renewal-list">
              {renewals.map((item, i) => (
                <li key={item.id || i}>
                  <span className="portal-renewal-icon">◷</span>
                  <span className="portal-renewal-copy">
                    <strong>{item.domainName || item.domain || item.name || 'Service'}</strong>
                    <small>{item.type || item.product || 'Renewal'} · {fmtDate(item.renewalDate || item.expiryDate || item.date)}</small>
                  </span>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => renew(item.type === 'domain' ? 'domain' : 'hosting', item.id)}>Renew</button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="◷" title="Nothing due soon" text="You have no renewals on the horizon." />
          )}
        </section>
      </div>

      <section className="portal-panel card gsap-reveal">
        <header className="portal-panel-head"><div><span className="section-kicker">SHORTCUTS</span><h3>Quick Actions</h3></div></header>
        <div className="portal-quick-grid gsap-stagger-group">
          {[
            ['▤', 'Add hosting', 'hosting'], ['◎', 'Register a domain', 'domains'],
            ['🧾', 'View invoices', 'invoices'], ['✦', 'Open a ticket', 'support'],
          ].map(([icon, label, target]) => (
            <button type="button" className="portal-quick gsap-item" key={label} onClick={() => go(target)}>
              <span>{icon}</span><strong>{label}</strong><small>Go to {META[target].title} →</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function ServicesSection({ data, go }) {
  const rows = [
    ...itemsOf(data, 'hosting').map((h) => ({
      id: h.id, type: 'Hosting', name: h.plan || 'Hosting plan', detail: h.domain || '—',
      status: h.status, provisioningState: h.provisioningState, target: 'hosting',
    })),
    ...itemsOf(data, 'domains').map((d) => ({
      id: d.id, type: 'Domain', name: `${d.domainName || 'Domain'}${d.tld || ''}`, detail: d.registrar || '—',
      status: d.status, provisioningState: d.provisioningState, target: 'domains',
    })),
  ]
  if (!rows.length) {
    return <EmptyState icon="▦" title="No services yet" text="Hosting and domains you purchase will be listed here." actionLabel="Add a service" onAction={() => go('hosting')} />
  }
  return (
    <div className="portal-section gsap-reveal">
      <div className="portal-section-intro"><h3>All services</h3><p>{rows.length} item{rows.length === 1 ? '' : 's'} linked to your account.</p></div>
      <div className="portal-table-wrap card">
        <table className="host-table portal-table">
          <thead><tr><th>Service</th><th>Type</th><th>Detail</th><th>Status</th><th>Provisioning</th><th>Action</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.type}-${row.id}`}>
                <td><strong>{row.name}</strong><small className="portal-cell-sub">#{row.id}</small></td>
                <td>{row.type}</td>
                <td>{row.detail}</td>
                <td><StatusChip status={row.status} /></td>
                <td>{isPending(row) ? <span className="portal-chip portal-chip--pending">pending provisioning</span> : (row.provisioningState || '—')}</td>
                <td><button type="button" className="btn btn-sm btn-outline" onClick={() => go(row.target)}>Manage</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function HostingSection({ data, go, renew, onManage, notify }) {
  const items = itemsOf(data, 'hosting')
  if (!items.length) {
    return <EmptyState icon="▤" title="No hosting services" text="Buy a hosting plan to see credentials, usage and renewal dates here." actionLabel="Browse hosting" onAction={() => go('hosting')} />
  }
  return (
    <div className="portal-section gsap-stagger-group">
      {items.map((item) => (
        <article className="portal-service card gsap-item" key={item.id}>
          <header className="portal-service-head">
            <div><span className="section-kicker">HOSTING #{item.id}</span><h3>{item.plan || 'Hosting service'}</h3></div>
            <StatusChip status={item.status} />
          </header>
          {isPending(item) ? (
            <div className="portal-banner portal-banner--warn">
              <strong>Pending Provisioning</strong> — payment confirmed, account will be created once WHM credentials are configured. Credentials and IPs are never shown before provisioning.
            </div>
          ) : null}
          <div className="portal-def-grid">
            <div><span>Plan</span><strong>{item.plan || '—'}</strong></div>
            <div><span>WHM package</span><strong className="portal-mono">{hidden(item, item.packageName)}</strong></div>
            <div><span>Connected domain</span><strong>{item.domain || '—'}</strong></div>
            <div><span>Hosting username</span><strong className="portal-mono">{hidden(item, item.username)}</strong></div>
            <div><span>Server</span><strong>{hidden(item, item.server)}</strong></div>
            <div><span>IP address</span><strong className="portal-mono">{hidden(item, item.ip)}</strong></div>
            <div><span>Purchase date</span><strong>{fmtDate(item.purchaseDate)}</strong></div>
            <div><span>Expiry date</span><strong>{fmtDate(item.expiryDate)}</strong></div>
            <div><span>Renewal date</span><strong>{fmtDate(item.renewalDate)}</strong></div>
            <div><span>Status</span><strong><StatusChip status={item.status} /></strong></div>
            <div><span>Provisioning state</span><strong>{item.provisioningState || '—'}</strong></div>
          </div>
          <div className="portal-usage-grid">
            <UsageBar label="Disk usage" used={item.diskUsedGb} limit={item.diskLimitGb} unit="GB" />
            <UsageBar label="Bandwidth usage" used={item.bandwidthUsedGb} limit={item.bandwidthLimitGb} unit="GB" />
          </div>
          <div className="portal-service-actions">
            {item.canOpenPanel ? (
                <button
                  type="button"
                  className="btn btn-sm portal-cpanel-btn"
                  onClick={async () => {
                    // Open the tab synchronously so popup blockers allow the
                    // one-time WHM SSO URL to load after the API responds.
                    const win = window.open('', '_blank')
                    if (win) win.opener = null
                    try {
                      notify('Creating secure cPanel session…')
                      const r = await api.post(`/me/hosting/${item.id}/cpanel-session`)
                      if (r?.url) {
                        if (win && !win.closed) win.location.href = r.url
                        else window.open(r.url, '_blank', 'noopener,noreferrer')
                      } else {
                        if (win && !win.closed) win.close()
                        notify(r?.error || 'cPanel session unavailable.')
                      }
                    } catch (e) {
                      if (win && !win.closed) win.close()
                      notify(e?.message || 'Could not open cPanel. Ask admin to configure WHM.')
                    }
                  }}
                >
                  <span className="portal-cpanel-dot" aria-hidden="true" />
                  Login to cPanel
                </button>
              ) : null}
            <button type="button" className="btn btn-sm btn-outline" onClick={() => onManage('hosting', item)}>Manage Hosting</button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => go('hosting')}>Upgrade Plan</button>
            <button type="button" className="btn btn-sm" onClick={() => renew('hosting', item.id)}>Renew Hosting</button>
            <button type="button" className="portal-text-btn" onClick={() => onManage('hosting', item)}>View Details →</button>
          </div>
        </article>
      ))}
    </div>
  )
}

function DomainsSection({ data, renew, onManage, onAutoRenew, autoRenewNotice, notify }) {
  const items = itemsOf(data, 'domains')
  if (!items.length) {
    return <EmptyState icon="◎" title="No domains yet" text="Register or transfer a domain to manage it here." actionLabel="Find a domain" onAction={() => { window.location.hash = '#/domains' }} />
  }
  return (
    <div className="portal-section gsap-stagger-group">
      {autoRenewNotice ? <div className="portal-banner portal-banner--info">{autoRenewNotice}</div> : null}
      {items.map((item) => (
        <article className="portal-service card gsap-item" key={item.id}>
          <header className="portal-service-head">
            <div>
              <span className="section-kicker">DOMAIN #{item.id}</span>
              <h3>{item.domainName || 'Domain'}<span className="portal-tld">{item.tld || ''}</span></h3>
            </div>
            <StatusChip status={item.status} />
          </header>
          {isPending(item) ? (
            <div className="portal-banner portal-banner--warn">
              <strong>Pending Provisioning</strong> — registration is awaiting registrar confirmation. No DNS records are shown until the registry confirms.
            </div>
          ) : null}
          <div className="portal-def-grid">
            <div><span>TLD</span><strong>{item.tld || '—'}</strong></div>
            <div><span>Registration date</span><strong>{fmtDate(item.registrationDate)}</strong></div>
            <div><span>Expiry date</span><strong>{fmtDate(item.expiryDate)}</strong></div>
            <div><span>Renewal date</span><strong>{fmtDate(item.renewalDate)}</strong></div>
            <div><span>Registrar</span><strong>{item.registrar || '—'}</strong></div>
            <div><span>Status</span><strong><StatusChip status={item.status} /></strong></div>
            <div><span>Auto-renew</span><strong>{item.autoRenew ? 'Enabled' : 'Disabled'}</strong></div>
            <div><span>Provisioning state</span><strong>{item.provisioningState || '—'}</strong></div>
          </div>
          <div className="portal-banner portal-banner--info portal-banner--tight">
            DNS records available after registrar confirmation. Nothing is fabricated while registration is pending.
          </div>
          <div className="portal-service-actions">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => onManage('domain', item)}>Manage Domain</button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => notify('DNS records available after registrar confirmation.')}>DNS Management</button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => notify('Nameserver settings unlock after registrar confirmation.')}>Nameserver Settings</button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => onAutoRenew(item)}>{item.autoRenew ? 'Disable Auto-Renew' : 'Enable Auto-Renew'}</button>
            <button type="button" className="btn btn-sm" onClick={() => renew('domain', item.id)}>Renew Domain</button>
            <a className="portal-text-btn" href="#/transfer">Transfer Domain →</a>
          </div>
        </article>
      ))}
    </div>
  )
}

function OrdersSection({ data, go }) {
  const items = itemsOf(data, 'orders')
  if (!items.length) return <EmptyState icon="▧" title="No orders yet" text="Your purchases will appear here once checkout is completed." actionLabel="Explore hosting" onAction={() => go('hosting')} />
  return (
    <div className="portal-section gsap-reveal">
      <div className="portal-section-intro"><h3>Order history</h3><p>{items.length} order{items.length === 1 ? '' : 's'} on record.</p></div>
      <div className="portal-table-wrap card">
        <table className="host-table portal-table">
          <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
          <tbody>
            {items.map((order) => (
              <tr key={order.id}>
                <td className="portal-mono">#{order.id}</td>
                <td>{fmtDate(order.date || order.createdAt)}</td>
                <td>{Array.isArray(order.items) ? order.items.length : 0} item(s)</td>
                <td>{money(order.total, order.currency)}</td>
                <td><StatusChip status={order.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function InvoicesSection({ data, go }) {
  const items = itemsOf(data, 'invoices')
  if (!items.length) return <EmptyState icon="🧾" title="No invoices yet" text="Invoices are generated automatically after a successful payment." actionLabel="View hosting plans" onAction={() => go('hosting')} />
  return (
    <div className="portal-section gsap-reveal">
      <div className="portal-section-intro"><h3>Invoices</h3><p>Download a PDF copy of any invoice.</p></div>
      <div className="portal-table-wrap card">
        <table className="host-table portal-table">
          <thead><tr><th>Invoice</th><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th>PDF</th></tr></thead>
          <tbody>
            {items.map((invoice) => (
              <tr key={invoice.id}>
                <td><strong>{invoice.number || `#${invoice.id}`}</strong></td>
                <td className="portal-mono">#{invoice.orderId}</td>
                <td>{fmtDate(invoice.date)}</td>
                <td>{money(invoice.total, invoice.currency)}</td>
                <td><StatusChip status={invoice.status} /></td>
                <td>
                  <a className="btn btn-sm btn-outline" href={invoice.pdfUrl || `${API_BASE}/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer">Download PDF ↗</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function PaymentsSection({ data, go }) {
  const items = itemsOf(data, 'payments')
  if (!items.length) return <EmptyState icon="💳" title="No payments yet" text="Completed and pending payments will be listed here." actionLabel="Add a service" onAction={() => go('hosting')} />
  return (
    <div className="portal-section gsap-reveal">
      <div className="portal-section-intro"><h3>Payment history</h3><p>Every payment attempt and its current status.</p></div>
      <div className="portal-table-wrap card">
        <table className="host-table portal-table">
          <thead><tr><th>Payment</th><th>Order</th><th>Method</th><th>Amount</th><th>Reference</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>
            {items.map((payment) => (
              <tr key={payment.id}>
                <td className="portal-mono">#{payment.id}</td>
                <td className="portal-mono">#{payment.orderId}</td>
                <td>{payment.method || '—'}</td>
                <td>{money(payment.amount, payment.currency)}</td>
                <td className="portal-mono">{payment.reference || '—'}</td>
                <td>{fmtDate(payment.createdAt)}</td>
                <td><StatusChip status={payment.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SupportSection({ items, onRefresh, notify }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [replyFor, setReplyFor] = useState(null)
  const [reply, setReply] = useState('')
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const create = async (e) => {
    e.preventDefault()
    if (!subject.trim() || !message.trim()) { setError('Add both a subject and a message.'); return }
    setBusy(true); setError('')
    try {
      await api.post('/me/tickets', { subject: subject.trim(), message: message.trim() })
      setSubject(''); setMessage(''); notify('Ticket created — our team will reply soon.'); onRefresh()
    } catch (err) { setError(err.message || 'Could not create the ticket.') } finally { setBusy(false) }
  }

  const sendReply = async (id) => {
    if (!reply.trim()) { notify('Write a reply first.'); return }
    setBusy(true)
    try {
      await api.post(`/me/tickets/${id}/messages`, { message: reply.trim() })
      setReply(''); setReplyFor(null); notify('Reply sent.'); onRefresh()
    } catch (err) { notify(err.message || 'Could not send the reply.') } finally { setBusy(false) }
  }

  return (
    <div className="portal-section gsap-stagger-group">
      <section className="portal-panel card gsap-item">
        <header className="portal-panel-head"><div><span className="section-kicker">NEW REQUEST</span><h3>Open a support ticket</h3></div></header>
        <form className="portal-form" onSubmit={create}>
          <label className="portal-field"><span>Subject</span><input className="input-dark" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief summary of the issue" /></label>
          <label className="portal-field"><span>Message</span><textarea className="input-dark" rows="4" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tell us what is happening…" /></label>
          {error ? <div className="auth-notice auth-notice--error" role="alert">{error}</div> : null}
          <button className="btn btn-sm" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Create ticket →'}</button>
        </form>
      </section>

      <section className="portal-panel card gsap-item">
        <header className="portal-panel-head"><div><span className="section-kicker">YOUR THREADS</span><h3>Tickets</h3></div></header>
        {items.length ? (
          <div className="portal-ticket-list">
            {items.map((ticket) => {
              const expanded = openId === ticket.id
              const messages = Array.isArray(ticket.messages) ? ticket.messages : []
              return (
                <article className="portal-ticket" key={ticket.id}>
                  <button type="button" className="portal-ticket-head" onClick={() => setOpenId(expanded ? null : ticket.id)}>
                    <span><strong>{ticket.subject || `Ticket #${ticket.id}`}</strong><small>{fmtDate(ticket.createdAt)} · {messages.length} message(s)</small></span>
                    <span className="portal-ticket-right"><StatusChip status={ticket.status} /><span className="portal-chevron">{expanded ? '−' : '+'}</span></span>
                  </button>
                  {ticket.lastMessage && !expanded ? <p className="portal-ticket-last">{ticket.lastMessage}</p> : null}
                  {expanded ? (
                    <div className="portal-thread">
                      {messages.length ? messages.map((msg) => (
                        <div className="portal-thread-msg" key={msg.id}>
                          <span className="portal-thread-avatar">{(msg.author || 'U').slice(0, 1).toUpperCase()}</span>
                          <div><strong>{msg.author || 'You'}</strong><small>{fmtDate(msg.createdAt)}</small><p>{msg.body}</p></div>
                        </div>
                      )) : <p className="portal-muted">No messages on this ticket yet.</p>}
                      {replyFor === ticket.id ? (
                        <div className="portal-reply">
                          <textarea className="input-dark" rows="3" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write your reply…" />
                          <div className="portal-reply-actions">
                            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => sendReply(ticket.id)}>Send reply</button>
                            <button type="button" className="btn btn-sm btn-outline" onClick={() => { setReplyFor(null); setReply('') }}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setReplyFor(ticket.id)}>Reply</button>
                      )}
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState icon="✦" title="No tickets yet" text="Need a hand? Open your first ticket above." />
        )}
      </section>
    </div>
  )
}

function ProfileSection({ user, setUser, logout, notify }) {
  const [form, setForm] = useState({ fullName: '', phone: '', company: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) setForm({ fullName: user.fullName || '', phone: user.phone || '', company: user.company || '' })
  }, [user])

  const save = async (e) => {
    e.preventDefault()
    if (!form.fullName.trim()) { setError('Full name is required.'); return }
    setBusy(true); setError('')
    try {
      const data = await api.patch('/me/profile', {
        fullName: form.fullName.trim(), phone: form.phone.trim(), company: form.company.trim(),
      })
      if (data?.user) setUser(data.user)
      notify('Profile updated.')
    } catch (err) { setError(err.message || 'Could not update your profile.') } finally { setBusy(false) }
  }

  return (
    <div className="portal-section gsap-stagger-group">
      <section className="portal-panel card gsap-item">
        <header className="portal-panel-head"><div><span className="section-kicker">ACCOUNT DETAILS</span><h3>Your profile</h3></div><StatusChip status={user?.emailVerified ? 'verified' : 'unverified'} /></header>
        <div className="portal-profile-grid">
          <div><span>Full name</span><strong>{user?.fullName || '—'}</strong></div>
          <div><span>Email</span><strong>{user?.email || '—'}</strong></div>
          <div><span>Phone</span><strong>{user?.phone || '—'}</strong></div>
          <div><span>Role</span><strong className="portal-capitalize">{user?.role || 'customer'}</strong></div>
          <div><span>Member since</span><strong>{fmtDate(user?.createdAt)}</strong></div>
          <div><span>Email verification</span><strong>{user?.emailVerified ? 'Verified ✓' : 'Pending verification'}</strong></div>
        </div>
        <form className="portal-form" onSubmit={save}>
          <div className="portal-form-title">Edit contact details</div>
          <label className="portal-field"><span>Full name</span><input className="input-dark" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} /></label>
          <div className="portal-form-row">
            <label className="portal-field"><span>Phone</span><input className="input-dark" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></label>
            <label className="portal-field"><span>Company</span><input className="input-dark" value={form.company} onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))} /></label>
          </div>
          {error ? <div className="auth-notice auth-notice--error" role="alert">{error}</div> : null}
          <button className="btn btn-sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </form>
      </section>

      <section className="portal-panel card gsap-item">
        <header className="portal-panel-head"><div><span className="section-kicker">SECURITY</span><h3>Password &amp; session</h3></div></header>
        <div className="portal-banner portal-banner--info">To change your password, use the “Forgot password?” link on the sign-in page — we’ll email you a secure reset link.</div>
        <button type="button" className="btn btn-sm btn-outline" onClick={logout}>Log out of this device</button>
      </section>
    </div>
  )
}

function NotificationsSection({ items, onRead }) {
  if (!items.length) return <EmptyState icon="🔔" title="You’re all caught up" text="Account notifications will appear here as they arrive." />
  return (
    <div className="portal-section gsap-reveal">
      <div className="portal-section-intro"><h3>All notifications</h3><p>{items.filter((n) => !n.read).length} unread.</p></div>
      <ul className="portal-notification-list card">
        {items.map((note) => (
          <li className={`portal-notification ${note.read ? '' : 'is-unread'}`} key={note.id}>
            <span className="portal-note-dot" aria-hidden="true" />
            <div className="portal-note-copy">
              <strong>{note.title || 'Notification'}</strong>
              <p>{note.message || ''}</p>
              <small>{fmtDate(note.createdAt)}</small>
            </div>
            {!note.read ? (
              <button type="button" className="btn btn-sm btn-outline" onClick={() => onRead(note)}>Mark as read</button>
            ) : <span className="portal-chip portal-chip--read">read</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function DetailDrawer({ detail, onClose }) {
  if (!detail) return null
  const { item, kind } = detail
  const pending = isPending(item)
  const rows = kind === 'hosting'
    ? [
        ['Plan', item.plan], ['Connected domain', item.domain],
        ['Hosting username', hidden(item, item.username)], ['Server', hidden(item, item.server)],
        ['IP address', hidden(item, item.ip)], ['Purchase date', fmtDate(item.purchaseDate)],
        ['Expiry date', fmtDate(item.expiryDate)], ['Renewal date', fmtDate(item.renewalDate)],
        ['Status', item.status], ['Provisioning state', item.provisioningState],
        ['Disk', `${item.diskUsedGb ?? 0} / ${item.diskLimitGb ?? 0} GB`],
        ['Bandwidth', `${item.bandwidthUsedGb ?? 0} / ${item.bandwidthLimitGb ?? 0} GB`],
      ]
    : [
        ['Domain', `${item.domainName || ''}${item.tld || ''}`], ['TLD', item.tld],
        ['Registration date', fmtDate(item.registrationDate)], ['Expiry date', fmtDate(item.expiryDate)],
        ['Renewal date', fmtDate(item.renewalDate)], ['Registrar', item.registrar],
        ['Status', item.status], ['Auto-renew', item.autoRenew ? 'Enabled' : 'Disabled'],
        ['Provisioning state', item.provisioningState],
      ]
  return (
    <div className="portal-modal-backdrop" onClick={onClose} role="presentation">
      <aside className="portal-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Service details">
        <header className="portal-drawer-head"><div><span className="section-kicker">SERVICE DETAILS</span><h3>{kind === 'hosting' ? 'Hosting' : 'Domain'} #{item.id}</h3></div><button type="button" className="portal-close" onClick={onClose} aria-label="Close">×</button></header>
        {pending ? <div className="portal-banner portal-banner--warn">Pending provisioning — credentials and DNS records are withheld until the provider confirms.</div> : null}
        <dl className="portal-drawer-grid">
          {rows.map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>
          ))}
        </dl>
        <button type="button" className="btn btn-sm" onClick={onClose}>Close</button>
      </aside>
    </div>
  )
}

export default function PortalPage({ onNavigate, section }) {
  const scopeRef = useRef(null)
  const { user, loading: authLoading, isAuthenticated, logout, setUser } = useAuth()
  const activeSection = SECTION_ALIASES[section] || (SECTIONS.includes(section) ? section : 'overview')
  const { data, loading, error, retry, setData } = usePortalData(activeSection, isAuthenticated && !authLoading)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [toast, setToast] = useState('')
  const [autoRenewNotice, setAutoRenewNotice] = useState('')

  useGsapPageAnimations(scopeRef, [activeSection, isAuthenticated, authLoading])
  useCpanelButtonAnimations(scopeRef, [activeSection, data])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 4500)
    return () => clearTimeout(timer)
  }, [toast])

  const notify = useCallback((message) => setToast(message), [])
  const go = useCallback((id) => {
    const route = ROUTE_BY_SECTION[id] || id
    if (onNavigate) onNavigate(route)
    else window.location.hash = `#/${route}`
    setDrawerOpen(false)
  }, [onNavigate])

  const renew = async (type, id) => {
    notify('Starting secure renewal checkout…')
    try {
      const session = await api.post('/renew/session', { type, id })
      if (session?.url) window.location.href = session.url
      else notify('Renewal link unavailable — please contact support.')
    } catch (err) { notify(err.message || 'Could not start renewal.') }
  }

  const toggleAutoRenew = async (domain) => {
    const next = !domain.autoRenew
    try {
      await api.patch(`/me/domains/${domain.id}`, { autoRenew: next })
      setData((prev) => ({
        ...prev,
        domains: { ...prev.domains, items: itemsOf(prev, 'domains').map((d) => (d.id === domain.id ? { ...d, autoRenew: next } : d)) },
      }))
      setAutoRenewNotice('')
      notify(`Auto-renew ${next ? 'enabled' : 'disabled'}.`)
    } catch (err) {
      if (err?.status === 404) setAutoRenewNotice('Contact support to change auto-renew — this setting is managed by our team.')
      else notify(err.message || 'Could not update auto-renew.')
    }
  }

  const markRead = async (note) => {
    try {
      await api.post(`/me/notifications/${note.id}/read`)
      setData((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, items: itemsOf(prev, 'notifications').map((n) => (n.id === note.id ? { ...n, read: true } : n)) },
      }))
    } catch (err) { notify(err.message || 'Could not mark notification as read.') }
  }

  const handleLogout = async () => {
    await logout()
    window.location.hash = '#/home'
  }

  if (authLoading) {
    return (
      <div ref={scopeRef} className="portal-shell portal-boot">
        <div className="portal-boot-inner"><div className="portal-skeleton skeleton-logo" /><SkeletonBlock count={5} /></div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div ref={scopeRef} className="portal-shell portal-locked">
        <div className="auth-orb-layer"><PortalOrb /></div>
        <div className="portal-locked-card card gsap-hero">
          <span className="section-kicker">MEMBERS ONLY</span>
          <h1>This portal is <em>locked.</em></h1>
          <p>Sign in to view your services, invoices, tickets and account settings.</p>
          <div className="portal-locked-actions">
            <a className="btn" href="#/login">Sign in →</a>
            <a className="btn btn-outline" href="#/register">Create account</a>
          </div>
        </div>
      </div>
    )
  }

  const meta = META[activeSection] || META.overview
  const notes = itemsOf(data, 'notifications')
  const unread = notes.filter((note) => !note.read).length
  const firstName = (user?.fullName || 'there').trim().split(/\s+/)[0]
  const sectionKeys = ENDPOINTS[activeSection] || []
  const hasSectionData = sectionKeys.every((key) => Boolean(data[key]))
  const showSkeleton = loading && !hasSectionData
  const loadFailed = Boolean(error) && !hasSectionData

  const renderSection = () => {
    if (showSkeleton) return <SkeletonBlock count={activeSection === 'overview' ? 5 : 3} />
    if (loadFailed) {
      return (
        <EmptyState icon="⚠" title="Couldn’t load this section" text={error?.message || 'Something went wrong while fetching your data.'} actionLabel="Retry" onAction={retry} />
      )
    }
    switch (activeSection) {
      case 'services': return <ServicesSection data={data} go={go} />
      case 'hosting': return <HostingSection data={data} go={go} renew={renew} onManage={(kind, item) => setDetail({ kind, item })} notify={notify} />
      case 'domains': return <DomainsSection data={data} renew={renew} onManage={(kind, item) => setDetail({ kind, item })} onAutoRenew={toggleAutoRenew} autoRenewNotice={autoRenewNotice} notify={notify} />
      case 'orders': return <OrdersSection data={data} go={go} />
      case 'invoices': return <InvoicesSection data={data} go={go} />
      case 'payments': return <PaymentsSection data={data} go={go} />
      case 'support': return <SupportSection items={itemsOf(data, 'tickets')} onRefresh={retry} notify={notify} />
      case 'profile': return <ProfileSection user={user} setUser={setUser} logout={handleLogout} notify={notify} />
      case 'notifications': return <NotificationsSection items={notes} onRead={markRead} />
      default: return <OverviewSection overview={data.overview} go={go} renew={renew} />
    }
  }

  return (
    <div ref={scopeRef} className="portal-shell">
      {drawerOpen ? <button type="button" className="portal-backdrop" aria-label="Close menu" onClick={() => setDrawerOpen(false)} /> : null}

      <aside className={`portal-sidebar ${drawerOpen ? 'is-open' : ''}`}>
        <div className="portal-sidebar-head">
          <button type="button" className="portal-logo" onClick={() => go('overview')}>
            <span className="portal-logo-mark">N<span>I</span></span>
            <span className="portal-logo-text"><strong>Next Innovations</strong><small>CLIENT PORTAL</small></span>
          </button>
          <button type="button" className="portal-close portal-sidebar-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">×</button>
        </div>
        <nav className="portal-nav" aria-label="Portal sections">
          {NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`portal-nav-item ${activeSection === item.id ? 'active' : ''}`}
              onClick={() => go(item.id)}
            >
              <span className="portal-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'notifications' && unread > 0 ? <span className="nav-badge portal-nav-count">{unread}</span> : null}
            </button>
          ))}
        </nav>
        <div className="portal-sidebar-foot">
          <div className="portal-user-card">
            <span className="portal-avatar">{(user?.fullName || 'U').slice(0, 1).toUpperCase()}</span>
            <span><strong>{user?.fullName || 'Client'}</strong><small>{user?.email || 'Signed in'}</small></span>
          </div>
          <button type="button" className="portal-logout" onClick={handleLogout}>↪ Logout</button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-mobile-bar">
          <button type="button" className="portal-burger" onClick={() => setDrawerOpen(true)} aria-label="Open menu">☰</button>
          <span className="portal-mobile-brand">NI <small>PORTAL</small></span>
          <button type="button" className="portal-bell" onClick={() => go('notifications')} aria-label="Notifications">
            🔔{unread > 0 ? <span className="portal-bell-count">{unread}</span> : null}
          </button>
        </header>
        <div className="portal-mobile-nav">
          {NAV_ITEMS.map((item) => (
            <button type="button" key={item.id} className={`portal-mobile-tab ${activeSection === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>
              <span>{item.icon}</span>{item.label}
            </button>
          ))}
        </div>

        <header className="portal-topbar gsap-hero">
          <div className="portal-topbar-copy">
            <span className="section-kicker">{meta.kicker}</span>
            <h1>{meta.title}</h1>
            <p>Welcome back, {firstName} 👋 <span className="portal-topbar-desc">{meta.desc}</span></p>
          </div>
          <div className="portal-topbar-actions">
            <button type="button" className="portal-bell portal-bell--desktop" onClick={() => go('notifications')} aria-label="Notifications">
              🔔{unread > 0 ? <span className="portal-bell-count">{unread}</span> : null}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => go('hosting')}>+ Add Service</button>
          </div>
        </header>

        <main className="portal-content">
          {error?.code === 'NETWORK_ERROR' ? (
            <div className="portal-banner portal-banner--error">
              <strong>Backend not running.</strong> Start the API — see README / run <code>npm run dev:server</code>. Live portal data is unavailable until then.
              <button type="button" className="portal-text-btn" onClick={retry}>Retry →</button>
            </div>
          ) : null}
          {error && error.code !== 'NETWORK_ERROR' ? (
            <div className="portal-banner portal-banner--error"><strong>{error.message || 'Request failed.'}</strong><button type="button" className="portal-text-btn" onClick={retry}>Retry →</button></div>
          ) : null}
          {renderSection()}
        </main>
      </div>

      <DetailDrawer detail={detail} onClose={() => setDetail(null)} />
      {toast ? (
        <div className="portal-toast" role="status"><span className="portal-toast-dot">●</span>{toast}<button type="button" onClick={() => setToast('')} aria-label="Dismiss">×</button></div>
      ) : null}
    </div>
  )
}
