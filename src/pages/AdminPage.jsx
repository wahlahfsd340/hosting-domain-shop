import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { API_BASE, api } from '../services/api'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import '../styles/admin.css'

/**
 * Admin console. All business data comes from the backend admin routes —
 * there is no local/fabricated data in this module.
 */

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: '◈' },
  { id: 'customers', label: 'Customers', icon: '◉' },
  { id: 'orders', label: 'Orders', icon: '▤' },
  { id: 'payments', label: 'Payments', icon: '⌁' },
  { id: 'invoices', label: 'Invoices', icon: '▧' },
  { id: 'hosting', label: 'Hosting', icon: '▦' },
  { id: 'domains', label: 'Domains', icon: '@' },
  { id: 'tickets', label: 'Support Tickets', icon: '✦' },
  { id: 'plans', label: 'Plans & Pricing', icon: '◇' },
  { id: 'integrations', label: 'Integrations', icon: '⚙' },
  { id: 'audit', label: 'Audit Log', icon: '◷' },
]

const ENDPOINTS = {
  overview: '/admin/overview',
  customers: '/admin/customers',
  orders: '/admin/orders',
  payments: '/admin/payments',
  invoices: '/admin/invoices',
  hosting: '/admin/hosting',
  domains: '/admin/domains',
  tickets: '/admin/tickets',
  plans: '/admin/plans',
  integrations: '/admin/integrations',
  audit: '/admin/audit-logs',
}

const SECTION_COPY = {
  overview: ['Platform overview', 'Live counts, recent activity and integration health.'],
  customers: ['Customers', 'Search accounts and inspect their purchase history.'],
  orders: ['Orders', 'Review every order and update fulfilment status.'],
  payments: ['Payments', 'Track transactions and reconcile their statuses.'],
  invoices: ['Invoices', 'Open or download the official PDF for each invoice.'],
  hosting: ['Hosting services', 'Manage account state and trigger WHM provisioning.'],
  domains: ['Domain registrations', 'Manage registrar actions, renewals and status.'],
  tickets: ['Support tickets', 'Triage conversations and reply to customers.'],
  plans: ['Plans & pricing', 'Adjust hosting plan prices and add new plans.'],
  integrations: ['Integrations', 'Configuration status of backend service credentials.'],
  audit: ['Audit log', 'Recent administrative actions recorded by the API.'],
}

const ORDER_STATUSES = ['pending', 'processing', 'completed', 'cancelled', 'refunded', 'failed']
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded', 'cancelled']
const HOSTING_STATUSES = ['active', 'suspended', 'cancelled', 'pending']
const DOMAIN_STATUSES = ['active', 'pending', 'expired', 'cancelled']
const TICKET_STATUSES = ['open', 'pending', 'in_progress', 'resolved', 'closed']

const INTEGRATION_NAMES = ['stripe', 'whm', 'registrar', 'smtp']
const INTEGRATION_LABELS = { stripe: 'Stripe', whm: 'WHM / cPanel', registrar: 'Registrar', smtp: 'SMTP' }
const INTEGRATION_CHECKLIST = {
  stripe: ['Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET on the server.', 'Register the webhook endpoint, then restart the API.'],
  whm: ['Set WHM_HOST, WHM_USERNAME and WHM_API_TOKEN on the server.', 'Restart the API, then provision pending services.'],
  registrar: ['Set REGISTRAR_API_KEY, REGISTRAR_API_SECRET and REGISTRAR_BASE_URL.', 'Restart the API, then register pending domains.'],
  smtp: ['Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS on the server.', 'Restart the API to enable transactional email.'],
}

/* ---------------------------------- helpers --------------------------------- */

function pathGet(obj, path) {
  if (!obj || typeof obj !== 'object') return undefined
  return path.split('.').reduce(
    (acc, key) => (acc && typeof acc === 'object' ? acc[key] : undefined),
    obj,
  )
}

function asArray(value, keys = []) {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []
  for (const key of keys) {
    const candidate = pathGet(value, key)
    if (Array.isArray(candidate)) return candidate
  }
  return []
}

function countValue(source, keys, allowArrays = false) {
  for (const key of keys) {
    const value = pathGet(source, key)
    if (typeof value === 'number' || typeof value === 'string') return value
    if (allowArrays && Array.isArray(value)) return value.length
    if (value && typeof value === 'object' && typeof value.count === 'number') return value.count
  }
  return '—'
}

function text(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'object') {
    return text(value.fullName || value.name || value.email || value.username || value.domainName || value.id)
  }
  return String(value)
}

function money(value) {
  if (value === null || value === undefined || value === '') return '—'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return `$${numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function displayCount(value, asMoney = false) {
  if (value === '—' || value === null || value === undefined) return '—'
  return asMoney ? money(value) : typeof value === 'number' ? value.toLocaleString() : String(value)
}

function formatDate(value, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

function toneFor(value) {
  if (typeof value === 'boolean') return value ? 'success' : 'muted'
  const key = String(value || '').toLowerCase().replace(/[\s-]+/g, '_')
  if (['active', 'paid', 'completed', 'complete', 'resolved', 'configured', 'success', 'true', 'yes'].includes(key)) return 'success'
  if (['pending', 'pending_provisioning', 'processing', 'in_progress', 'open', 'provisioning'].includes(key)) return 'warning'
  if (['suspended', 'cancelled', 'canceled', 'failed', 'expired', 'closed', 'refunded', 'false', 'no'].includes(key)) return 'danger'
  return 'muted'
}

function rowId(row, index = 0) {
  return row?.id ?? row?._id ?? row?.uuid ?? `${index}`
}

function customerName(row) {
  return text(row?.customerName || row?.customer?.fullName || row?.customer?.name || row?.user?.fullName || row?.fullName || row?.name || row?.email || row?.user?.email)
}

function customerEmail(row) {
  return text(row?.customerEmail || row?.customer?.email || row?.user?.email || row?.email || row?.billingEmail)
}

function customerRef(row) {
  const id = row?.customerId ?? row?.userId ?? row?.customer?.id ?? row?.user?.id
  return id !== undefined && id !== null ? String(id) : ''
}

function orderMatchesCustomer(order, customer) {
  const orderCustomer = customerRef(order)
  const customerId = customer?.id ?? customer?._id
  if (orderCustomer && customerId && orderCustomer === String(customerId)) return true
  const orderEmail = customerEmail(order).toLowerCase()
  const targetEmail = String(customer?.email || '').toLowerCase()
  return Boolean(orderEmail && targetEmail && orderEmail === targetEmail)
}

function formatItems(items) {
  if (items === null || items === undefined || items === '') return '—'
  const list = asArray(items, ['items'])
  if (!list.length) return text(items)
  return list
    .map((item) => {
      const label = text(item?.name || item?.productName || item?.plan || item?.domainName || item?.id)
      const qty = item?.qty ?? item?.quantity
      return qty && Number(qty) > 1 ? `${label} ×${qty}` : label
    })
    .join(', ')
}

function formatFeatures(features) {
  if (!features) return '—'
  if (Array.isArray(features)) return features.length ? features.map(text).join(', ') : '—'
  return text(features)
}

function optionList(defaults, rows, key) {
  const values = [...defaults]
  rows.forEach((row) => {
    const value = pathGet(row, key)
    if (value !== undefined && value !== null && value !== '' && !values.includes(String(value))) {
      values.push(String(value))
    }
  })
  return [...new Set(values)]
}

function integrationNode(payload, name) {
  return payload?.integrations?.[name] ?? payload?.integrations?.status?.[name] ?? payload?.[name] ?? null
}

function integrationConfigured(payload, name) {
  const node = integrationNode(payload, name)
  if (typeof node === 'boolean') return node
  if (node && typeof node === 'object' && 'configured' in node) return Boolean(node.configured)
  return null
}

/**
 * Only explicitly masked fields are rendered. Raw keys/secrets are never
 * displayed, even if a backend response accidentally contains them.
 */
function maskedEntries(node) {
  if (!node || typeof node !== 'object') return []
  return ['masked', 'maskedValue', 'maskedKey', 'maskedSecret', 'maskedApiKey', 'maskedToken', 'keyMasked', 'secretMasked', 'last4', 'host']
    .map((key) => [key, node[key]])
    .filter(([, value]) => value !== undefined && value !== null && value !== '' && typeof value !== 'object')
}

function humanize(key) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
}

function initialsOf(user) {
  const source = user?.fullName || user?.email || 'AD'
  return String(source)
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/* ------------------------------- shared UI ---------------------------------- */

function Chip({ value, label, tone }) {
  return (
    <span className={`admin-chip chip-${tone || toneFor(value)}`}>
      {label === undefined ? text(value).replace(/_/g, ' ') : label}
    </span>
  )
}

function BoolChip({ value }) {
  return <Chip value={Boolean(value)} tone={value ? 'success' : 'muted'} label={value ? 'Yes' : 'No'} />
}

function StatusSelect({ value, options, onChange, disabled, busy }) {
  const current = value !== undefined && value !== null ? String(value) : ''
  const choices = current && !options.includes(current) ? [current, ...options] : options
  return (
    <span className="admin-select-wrap">
      <select
        className="admin-select"
        value={current}
        disabled={disabled || busy}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Update status"
      >
        {!current && <option value="">Select…</option>}
        {choices.map((option) => (
          <option key={option} value={option}>
            {option.replace(/_/g, ' ')}
          </option>
        ))}
      </select>
      {busy && <span className="admin-select-spinner" aria-hidden="true" />}
    </span>
  )
}

function DataTable({ columns, rows, empty = 'No records to display.', rowKey }) {
  if (!rows.length) return <EmptyState text={empty} />
  return (
    <div className="table-wrap admin-table-wrap gsap-reveal">
      <table className="host-table admin-table">
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={column.key || index} className={column.thClassName || ''}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowKey ? rowKey(row, rowIndex) : rowId(row, rowIndex)}>
              {columns.map((column, index) => (
                <td key={column.key || index} className={column.className || ''}>
                  {column.render ? column.render(row, rowIndex) : text(row?.[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EmptyState({ text: message = 'Nothing here yet.' }) {
  return (
    <div className="admin-empty gsap-reveal">
      <span className="admin-empty-icon" aria-hidden="true">◇</span>
      <strong>No data to show</strong>
      <p>{message}</p>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="admin-error gsap-reveal" role="alert">
      <div>
        <strong>Could not load this section</strong>
        <p>{message}</p>
      </div>
      <button type="button" className="btn btn-sm" onClick={onRetry}>Retry</button>
    </div>
  )
}

function LoadingSkeleton({ rows = 6 }) {
  return (
    <div className="admin-skeleton-stack" aria-busy="true" aria-label="Loading data">
      <div className="admin-skeleton-cards gsap-stagger-group">
        {[0, 1, 2, 3].map((item) => (
          <div className="admin-skeleton-card skeleton gsap-item" key={item} />
        ))}
      </div>
      <div className="admin-skeleton-table skeleton">
        {Array.from({ length: rows }).map((_, index) => (
          <span className="admin-skeleton-row" key={index} />
        ))}
      </div>
    </div>
  )
}

function SectionTop({ title, subtitle, actions }) {
  return (
    <div className="admin-section-top gsap-hero">
      <div>
        <span className="section-kicker">ADMIN CONSOLE</span>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="admin-section-actions">{actions}</div>}
    </div>
  )
}

function IntegrationBadge({ configured }) {
  if (configured === true) return <Chip value="configured" label="Configured" tone="success" />
  if (configured === false) return <Chip value="not_configured" label="Not configured" tone="danger" />
  return <Chip value="unknown" label="Unknown" tone="muted" />
}

/* ------------------------------- main component ------------------------------ */

export default function AdminPage({ onNavigate }) {
  const { user, loading: authLoading, isAuthenticated, isAdmin } = useAuth()
  const allowed = !authLoading && isAuthenticated && isAdmin

  const scopeRef = useRef(null)
  const customersCacheRef = useRef(null)
  const ordersCacheRef = useRef(null)

  const [section, setSection] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [data, setData] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState({})

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [selectedCustomerId, setSelectedCustomerId] = useState(null)
  const [drawerOrders, setDrawerOrders] = useState(null)
  const [drawerLoading, setDrawerLoading] = useState(false)
  const [drawerError, setDrawerError] = useState('')
  const [drawerRetry, setDrawerRetry] = useState(0)

  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [reply, setReply] = useState('')
  const [assignValue, setAssignValue] = useState('')

  const [priceDrafts, setPriceDrafts] = useState({})
  const [planForm, setPlanForm] = useState({ name: '', price: '', cycle: 'monthly', features: '' })

  const [notifyOpen, setNotifyOpen] = useState(false)
  const [notifyLoading, setNotifyLoading] = useState(false)
  const [notifyForm, setNotifyForm] = useState({ customerId: '', title: '', message: '' })

  customersCacheRef.current = data.customers
  ordersCacheRef.current = data.orders

  useGsapPageAnimations(scopeRef, [section, loading, allowed, Boolean(data[section])])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 4600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const fetchSection = useCallback(
    async (target) => {
      const endpoint = ENDPOINTS[target]
      if (!allowed || !endpoint) return null
      setLoading(true)
      setError('')
      try {
        if (target === 'overview') {
          const [overview, integrationStatus] = await Promise.all([
            api.get(endpoint),
            api.get('/admin/integrations').catch(() => null),
          ])
          setData((prev) => ({
            ...(prev || {}),
            overview,
            ...(integrationStatus ? { integrations: integrationStatus } : {}),
          }))
          return overview
        }
        const payload = await api.get(endpoint)
        setData((prev) => ({ ...(prev || {}), [target]: payload }))
        return payload
      } catch (err) {
        setError(err?.message || 'Unable to load this section from the server.')
        return null
      } finally {
        setLoading(false)
      }
    },
    [allowed],
  )

  useEffect(() => {
    if (!allowed) return
    setSearch('')
    setRoleFilter('all')
    setSelectedCustomerId(null)
    setSelectedTicketId(null)
    setDrawerError('')
    fetchSection(section)
  }, [allowed, section, fetchSection])

  const runMutation = useCallback(
    async (key, action, successText) => {
      if (!allowed) return false
      setBusy((prev) => ({ ...prev, [key]: true }))
      setToast(null)
      try {
        await action()
        await fetchSection(section)
        setToast({ type: 'success', text: successText })
        return true
      } catch (err) {
        setToast({ type: 'error', text: err?.message || 'That action failed. Please try again.' })
        return false
      } finally {
        setBusy((prev) => ({ ...prev, [key]: false }))
      }
    },
    [allowed, section, fetchSection],
  )

  // Load customers on demand for the notification modal (without blocking the page).
  useEffect(() => {
    if (!notifyOpen || !allowed || customersCacheRef.current) return
    let active = true
    setNotifyLoading(true)
    api
      .get('/admin/customers')
      .then((payload) => {
        if (active) setData((prev) => ({ ...(prev || {}), customers: payload }))
      })
      .catch((err) => {
        if (active) setToast({ type: 'error', text: err?.message || 'Could not load customers.' })
      })
      .finally(() => {
        if (active) setNotifyLoading(false)
      })
    return () => {
      active = false
    }
  }, [notifyOpen, allowed])

  // Drawer purchase history comes from the real /admin/orders route.
  useEffect(() => {
    if (!selectedCustomerId || !allowed) return
    setDrawerError('')
    if (ordersCacheRef.current) {
      setDrawerOrders(ordersCacheRef.current)
      return
    }
    let active = true
    setDrawerLoading(true)
    api
      .get('/admin/orders')
      .then((payload) => {
        if (active) setDrawerOrders(payload)
      })
      .catch((err) => {
        if (active) setDrawerError(err?.message || 'Could not load orders for this customer.')
      })
      .finally(() => {
        if (active) setDrawerLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedCustomerId, allowed, drawerRetry])

  useEffect(() => {
    setReply('')
    const ticket = asArray(data.tickets, ['tickets', 'items']).find(
      (item) => String(rowId(item)) === String(selectedTicketId),
    )
    const assigned = ticket?.assignedTo
    setAssignValue(assigned && typeof assigned === 'object' ? text(assigned) === '—' ? '' : text(assigned) : assigned == null ? '' : String(assigned))
    // Only reset the composer when the selected ticket changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTicketId])

  const customers = useMemo(() => asArray(data.customers, ['customers', 'items', 'users', 'rows']), [data.customers])
  const orders = useMemo(() => asArray(data.orders, ['orders', 'items', 'rows']), [data.orders])
  const payments = useMemo(() => asArray(data.payments, ['payments', 'items', 'rows']), [data.payments])
  const invoices = useMemo(() => asArray(data.invoices, ['invoices', 'items', 'rows']), [data.invoices])
  const hosting = useMemo(() => asArray(data.hosting, ['hosting', 'services', 'items', 'rows']), [data.hosting])
  const domains = useMemo(() => asArray(data.domains, ['domains', 'registrations', 'items', 'rows']), [data.domains])
  const tickets = useMemo(() => asArray(data.tickets, ['tickets', 'items', 'rows']), [data.tickets])
  const auditLogs = useMemo(() => asArray(data.audit, ['auditLogs', 'logs', 'items', 'rows', 'actions']), [data.audit])

  const selectedCustomer = customers.find((item) => String(rowId(item)) === String(selectedCustomerId)) || null
  const selectedTicket = tickets.find((item) => String(rowId(item)) === String(selectedTicketId)) || null
  const whmConfigured = integrationConfigured(data.integrations, 'whm')
  const registrarConfigured = integrationConfigured(data.integrations, 'registrar')

  function goTo(hash) {
    window.location.hash = hash
  }

  function handleBack() {
    if (typeof onNavigate === 'function') onNavigate('home')
    else goTo('#/home')
  }

  function changeSection(next) {
    setError('')
    setSection(next)
    setSidebarOpen(false)
  }

  function patchStatus(path, id, status, successText) {
    return runMutation(
      `status-${path}-${id}`,
      () => api.patch(`${path}/${encodeURIComponent(String(id))}`, { status }),
      successText,
    )
  }

  /* ------------------------------- sections ---------------------------------- */

  function renderOverview() {
    const overview = data.overview || {}
    const health = data.integrations || overview.integrations || {}
    const activitySource = overview.recentActivity || overview.activity || overview.recentActions || overview.recentOrders || overview
    const activity = asArray(activitySource, ['items', 'activity', 'actions', 'orders', 'logs'])

    const stats = [
      {
        label: 'Customers',
        value: displayCount(countValue(overview, ['counts.customers', 'stats.customers', 'totalCustomers', 'customers', 'stats.totalCustomers'], false)),
      },
      {
        label: 'Orders',
        value: displayCount(countValue(overview, ['counts.orders', 'stats.orders', 'totalOrders', 'orders', 'stats.totalOrders'], false)),
      },
      {
        label: 'Revenue',
        value: displayCount(countValue(overview, ['counts.revenue', 'stats.revenue', 'totalRevenue', 'revenue', 'stats.totalRevenue'], false), true),
      },
      {
        label: 'Pending provisioning',
        value: displayCount(countValue(overview, ['counts.pendingProvisioning', 'stats.pendingProvisioning', 'pendingProvisioning', 'counts.pending', 'stats.pending'], false)),
      },
      {
        label: 'Open tickets',
        value: displayCount(countValue(overview, ['counts.openTickets', 'stats.openTickets', 'openTickets', 'counts.tickets', 'stats.tickets'], false)),
      },
      {
        label: 'Payments',
        value: displayCount(countValue(overview, ['counts.payments', 'stats.payments', 'totalPayments', 'payments'], false)),
      },
    ]

    return (
      <>
        <SectionTop title={SECTION_COPY.overview[0]} subtitle={SECTION_COPY.overview[1]} />
        <div className="gsap-stagger-group admin-stat-grid">
          {stats.map((stat) => (
            <div className="gsap-item card admin-stat-card" key={stat.label}>
              <span className="admin-stat-label">{stat.label}</span>
              <strong className="admin-stat-value">{stat.value}</strong>
              <span className="admin-stat-line" aria-hidden="true" />
            </div>
          ))}
        </div>

        <section className="admin-block gsap-reveal">
          <div className="admin-block-head">
            <h3>Latest activity</h3>
            <span className="admin-block-hint">Most recent events recorded by the API</span>
          </div>
          <DataTable
            empty="No recent activity reported by the API."
            columns={[
              { key: 'action', label: 'Action', render: (row) => <strong>{text(row.action || row.type || row.event)}</strong> },
              { key: 'description', label: 'Description', className: 'admin-cell-wrap', render: (row) => text(row.description || row.detail || row.message || row.subject) },
              { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
              {
                key: 'status',
                label: 'Status',
                render: (row) => <Chip value={row.status || row.result} />,
              },
              {
                key: 'date',
                label: 'Date',
                render: (row) => formatDate(row.createdAt || row.date || row.timestamp, true),
              },
            ]}
            rows={activity}
          />
        </section>

        <section className="admin-block gsap-reveal">
          <div className="admin-block-head">
            <h3>Integration health</h3>
            <span className="admin-block-hint">Credential status reported by the backend</span>
          </div>
          <div className="gsap-stagger-group admin-health-grid">
            {INTEGRATION_NAMES.map((name) => (
              <div className="gsap-item admin-health-card" key={name}>
                <div className="admin-health-top">
                  <span className="admin-health-name">{INTEGRATION_LABELS[name]}</span>
                  <IntegrationBadge configured={integrationConfigured(health, name)} />
                </div>
                <p>{integrationConfigured(health, name) === true ? 'Ready for live operations.' : 'Check setup before using this service.'}</p>
              </div>
            ))}
          </div>
        </section>
      </>
    )
  }

  function renderCustomers() {
    const needle = search.trim().toLowerCase()
    const filtered = customers.filter((customer) => {
      const matchesSearch = !needle || `${customerName(customer)} ${customerEmail(customer)}`.toLowerCase().includes(needle)
      const matchesRole = roleFilter === 'all' || String(customer.role || 'customer') === roleFilter
      return matchesSearch && matchesRole
    })

    return (
      <>
        <SectionTop
          title={SECTION_COPY.customers[0]}
          subtitle={SECTION_COPY.customers[1]}
          actions={<Chip value={`${filtered.length} shown`} label={`${filtered.length} shown`} tone="neutral" />}
        />
        <div className="admin-toolbar gsap-hero">
          <input
            className="input-dark admin-search"
            type="search"
            placeholder="Search by name or email…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search customers"
          />
          <select className="admin-select" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter by role">
            <option value="all">All roles</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <DataTable
          empty={needle ? 'No customers match this search.' : 'No customers found.'}
          rows={filtered}
          columns={[
            { key: 'name', label: 'Name', render: (row) => <strong>{customerName(row)}</strong> },
            { key: 'email', label: 'Email', render: (row) => customerEmail(row) },
            { key: 'phone', label: 'Phone', render: (row) => text(row.phone || row.customer?.phone) },
            { key: 'role', label: 'Role', render: (row) => <Chip value={row.role || 'customer'} /> },
            { key: 'orders', label: 'Orders', render: (row) => text(row.orderCount ?? row.ordersCount ?? row.orders ?? row.stats?.orders ?? row.totalOrders) },
            {
              key: 'spent',
              label: 'Total spent',
              render: (row) => money(row.totalSpent ?? row.spent ?? row.lifetimeSpend ?? row.stats?.spent),
            },
            { key: 'joined', label: 'Joined', render: (row) => formatDate(row.createdAt || row.joinedAt) },
            {
              key: 'actions',
              label: 'Actions',
              render: (row) => (
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setSelectedCustomerId(rowId(row))}>
                  View purchases
                </button>
              ),
            },
          ]}
        />
      </>
    )
  }

  function renderOrders() {
    return (
      <>
        <SectionTop title={SECTION_COPY.orders[0]} subtitle={SECTION_COPY.orders[1]} />
        <DataTable
          empty="No orders found."
          rows={orders}
          columns={[
            { key: 'id', label: 'Order', render: (row) => <span className="admin-mono">#{text(rowId(row))}</span> },
            { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
            { key: 'items', label: 'Items', className: 'admin-cell-wrap', render: (row) => formatItems(row.items) },
            { key: 'total', label: 'Total', render: (row) => money(row.total ?? row.amount) },
            { key: 'payment', label: 'Payment', render: (row) => <Chip value={row.paymentStatus || row.payment?.status} /> },
            {
              key: 'status',
              label: 'Order status',
              render: (row) => (
                <StatusSelect
                  value={row.status}
                  options={optionList(ORDER_STATUSES, orders, 'status')}
                  busy={Boolean(busy[`order-${rowId(row)}`])}
                  onChange={(value) => patchStatus('/admin/orders', rowId(row), value, `Order #${text(rowId(row))} updated.`)}
                />
              ),
            },
            { key: 'date', label: 'Date', render: (row) => formatDate(row.createdAt || row.date, true) },
          ]}
        />
      </>
    )
  }

  function renderPayments() {
    return (
      <>
        <SectionTop title={SECTION_COPY.payments[0]} subtitle={SECTION_COPY.payments[1]} />
        <DataTable
          empty="No payments found."
          rows={payments}
          columns={[
            { key: 'id', label: 'Payment', render: (row) => <span className="admin-mono">#{text(rowId(row))}</span> },
            { key: 'order', label: 'Order', render: (row) => <span className="admin-mono">#{text(row.orderId ?? row.order?.id)}</span> },
            { key: 'method', label: 'Method', render: (row) => text(row.method || row.paymentMethod) },
            { key: 'amount', label: 'Amount', render: (row) => money(row.amount ?? row.total) },
            {
              key: 'status',
              label: 'Status',
              render: (row) => (
                <StatusSelect
                  value={row.status}
                  options={optionList(PAYMENT_STATUSES, payments, 'status')}
                  busy={Boolean(busy[`payment-${rowId(row)}`])}
                  onChange={(value) => patchStatus('/admin/payments', rowId(row), value, `Payment #${text(rowId(row))} updated.`)}
                />
              ),
            },
            { key: 'reference', label: 'Reference', className: 'admin-cell-wrap', render: (row) => <span className="admin-mono">{text(row.reference || row.transactionId)}</span> },
            { key: 'date', label: 'Date', render: (row) => formatDate(row.createdAt || row.date, true) },
          ]}
        />
      </>
    )
  }

  function renderInvoices() {
    return (
      <>
        <SectionTop title={SECTION_COPY.invoices[0]} subtitle={SECTION_COPY.invoices[1]} />
        <DataTable
          empty="No invoices found."
          rows={invoices}
          columns={[
            { key: 'number', label: 'Invoice', render: (row) => <strong>{text(row.number || row.invoiceNumber)}</strong> },
            { key: 'order', label: 'Order', render: (row) => <span className="admin-mono">#{text(row.orderId ?? row.order?.id)}</span> },
            { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
            { key: 'total', label: 'Total', render: (row) => money(row.total ?? row.amount) },
            { key: 'status', label: 'Status', render: (row) => <Chip value={row.status} /> },
            { key: 'date', label: 'Date', render: (row) => formatDate(row.createdAt || row.date) },
            {
              key: 'pdf',
              label: 'PDF',
              render: (row) => {
                const id = row.id ?? row._id ?? row.invoiceId
                if (!id) return <span className="admin-muted">—</span>
                const url = `${API_BASE.replace(/\/$/, '')}/invoices/${encodeURIComponent(String(id))}/pdf`
                return (
                  <a className="btn btn-sm btn-outline" href={url} target="_blank" rel="noopener noreferrer">
                    Download PDF
                  </a>
                )
              },
            },
          ]}
        />
      </>
    )
  }

  function renderHosting() {
    return (
      <>
        <SectionTop title={SECTION_COPY.hosting[0]} subtitle={SECTION_COPY.hosting[1]} />
        {whmConfigured !== true && (
          <div className="admin-warning gsap-reveal" role="status">
            <span aria-hidden="true">⚠</span>
            <span>
              {whmConfigured === false
                ? 'WHM is not configured on the server. Provisioning is disabled until credentials are added.'
                : 'WHM configuration status is unavailable. Provisioning is disabled until it reports as configured.'}
            </span>
          </div>
        )}
        <DataTable
          empty="No hosting services found."
          rows={hosting}
          columns={[
            { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
            { key: 'plan', label: 'Plan', render: (row) => text(row.plan?.name || row.plan) },
            { key: 'domain', label: 'Domain', render: (row) => text(row.domain || row.domainName) },
            { key: 'username', label: 'Username', render: (row) => <span className="admin-mono">{text(row.username || row.cpanelUsername)}</span> },
            { key: 'server', label: 'Server', render: (row) => text(row.server || row.serverName) },
            { key: 'ip', label: 'IP', render: (row) => <span className="admin-mono">{text(row.ip || row.ipAddress)}</span> },
            { key: 'status', label: 'Status', render: (row) => <Chip value={row.status} /> },
            {
              key: 'provisioning',
              label: 'Provisioning',
              render: (row) => <Chip value={row.provisioningState || row.provisioning_status} />,
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (row) => {
                const id = rowId(row)
                const suspended = String(row.status || '').toLowerCase() === 'suspended'
                const nextStatus = suspended ? 'active' : 'suspended'
                const provisionKey = `hosting-provision-${id}`
                return (
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${suspended ? '' : 'btn-outline'}`}
                      disabled={Boolean(busy[`hosting-status-${id}`])}
                      onClick={() =>
                        runMutation(
                          `hosting-status-${id}`,
                          () => api.patch(`/admin/hosting/${encodeURIComponent(String(id))}`, { status: nextStatus }),
                          `Hosting account ${suspended ? 'activated' : 'suspended'}.`,
                        )
                      }
                    >
                      {suspended ? 'Activate' : 'Suspend'}
                    </button>
                    <span
                      className="admin-tooltip-host"
                      title={whmConfigured === true ? 'Provision this account with WHM' : 'WHM is not configured on the server'}
                    >
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        title={whmConfigured === true ? 'Provision this account with WHM' : 'WHM is not configured on the server'}
                        disabled={whmConfigured !== true || Boolean(busy[provisionKey])}
                        onClick={() =>
                          runMutation(
                            provisionKey,
                            () => api.post(`/admin/hosting/${encodeURIComponent(String(id))}/provision`),
                            `Provisioning requested for ${text(row.domain || row.domainName)}.`,
                          )
                        }
                      >
                        Provision Now
                      </button>
                    </span>
                  </div>
                )
              },
            },
          ]}
        />
      </>
    )
  }

  function renderDomains() {
    return (
      <>
        <SectionTop title={SECTION_COPY.domains[0]} subtitle={SECTION_COPY.domains[1]} />
        {registrarConfigured !== true && (
          <div className="admin-warning gsap-reveal" role="status">
            <span aria-hidden="true">⚠</span>
            <span>
              {registrarConfigured === false
                ? 'Registrar is not configured on the server. Domain registration is disabled until credentials are added.'
                : 'Registrar configuration status is unavailable. Domain registration is disabled until it reports as configured.'}
            </span>
          </div>
        )}
        <DataTable
          empty="No domain registrations found."
          rows={domains}
          columns={[
            { key: 'domain', label: 'Domain', render: (row) => <strong>{text(row.domainName || row.domain)}</strong> },
            { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
            { key: 'registrar', label: 'Registrar', render: (row) => text(row.registrar) },
            {
              key: 'status',
              label: 'Status',
              render: (row) => (
                <StatusSelect
                  value={row.status}
                  options={optionList(DOMAIN_STATUSES, domains, 'status')}
                  busy={Boolean(busy[`domain-status-${rowId(row)}`])}
                  onChange={(value) => patchStatus('/admin/domains', rowId(row), value, `Domain ${text(row.domainName || row.domain)} status updated.`)}
                />
              ),
            },
            { key: 'autoRenew', label: 'Auto renew', render: (row) => <BoolChip value={row.autoRenew} /> },
            { key: 'expiry', label: 'Expiry', render: (row) => formatDate(row.expiryDate || row.expiry) },
            {
              key: 'provisioning',
              label: 'Provisioning',
              render: (row) => <Chip value={row.provisioningState || row.provisioning_status} />,
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (row) => {
                const id = rowId(row)
                const registerKey = `domain-register-${id}`
                const renewKey = `domain-renew-${id}`
                return (
                  <div className="admin-row-actions">
                    <span
                      className="admin-tooltip-host"
                      title={registrarConfigured === true ? 'Register this domain with the registrar' : 'Registrar is not configured on the server'}
                    >
                      <button
                        type="button"
                        className="btn btn-sm"
                        title={registrarConfigured === true ? 'Register this domain with the registrar' : 'Registrar is not configured on the server'}
                        disabled={registrarConfigured !== true || Boolean(busy[registerKey])}
                        onClick={() =>
                          runMutation(
                            registerKey,
                            () => api.post(`/admin/domains/${encodeURIComponent(String(id))}/register`),
                            `Registration requested for ${text(row.domainName || row.domain)}.`,
                          )
                        }
                      >
                        Register Now
                      </button>
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      disabled={Boolean(busy[renewKey])}
                      onClick={() =>
                        runMutation(
                          renewKey,
                          () => api.patch(`/admin/domains/${encodeURIComponent(String(id))}`, { autoRenew: !row.autoRenew }),
                          `Auto renew ${row.autoRenew ? 'disabled' : 'enabled'} for ${text(row.domainName || row.domain)}.`,
                        )
                      }
                    >
                      {row.autoRenew ? 'Disable auto renew' : 'Enable auto renew'}
                    </button>
                  </div>
                )
              },
            },
          ]}
        />
      </>
    )
  }

  function renderTickets() {
    const messages = asArray(selectedTicket?.messages, ['messages', 'items', 'thread'])
    const ticketId = selectedTicket ? rowId(selectedTicket) : null

    return (
      <>
        <SectionTop title={SECTION_COPY.tickets[0]} subtitle={SECTION_COPY.tickets[1]} />
        <div className="admin-ticket-layout gsap-reveal">
          <div className="admin-ticket-list">
            <DataTable
              empty="No support tickets found."
              rows={tickets}
              columns={[
                {
                  key: 'subject',
                  label: 'Subject',
                  render: (row) => (
                    <button
                      type="button"
                      className={`admin-ticket-subject ${String(rowId(row)) === String(selectedTicketId) ? 'selected' : ''}`}
                      onClick={() => setSelectedTicketId(rowId(row))}
                    >
                      {text(row.subject)}
                    </button>
                  ),
                },
                { key: 'customer', label: 'Customer', render: (row) => customerName(row) },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => (
                    <StatusSelect
                      value={row.status}
                      options={optionList(TICKET_STATUSES, tickets, 'status')}
                      busy={Boolean(busy[`ticket-status-${rowId(row)}`])}
                      onChange={(value) => patchStatus('/admin/tickets', rowId(row), value, `Ticket ${text(row.subject)} updated.`)}
                    />
                  ),
                },
                { key: 'updated', label: 'Updated', render: (row) => formatDate(row.updatedAt || row.lastMessage?.createdAt || row.createdAt, true) },
              ]}
            />
          </div>

          <aside className="admin-ticket-detail card">
            {!selectedTicket ? (
              <div className="admin-empty admin-empty-compact">
                <span className="admin-empty-icon" aria-hidden="true">✦</span>
                <strong>Select a ticket</strong>
                <p>Choose a subject on the left to read the thread and reply.</p>
              </div>
            ) : (
              <>
                <div className="admin-ticket-detail-head">
                  <div>
                    <span className="admin-sub-kicker">TICKET #{text(ticketId)}</span>
                    <h3>{text(selectedTicket.subject)}</h3>
                  </div>
                  <Chip value={selectedTicket.status} />
                </div>
                <div className="admin-ticket-meta">
                  <span>Customer: <strong>{customerName(selectedTicket)}</strong></span>
                  <span>Assigned: <strong>{text(selectedTicket.assignedTo)}</strong></span>
                </div>

                <div className="admin-thread">
                  {messages.length ? (
                    messages.map((message, index) => (
                      <div className="admin-thread-message" key={rowId(message, index)}>
                        <div className="admin-thread-head">
                          <strong>{text(message.author || message.authorName || message.from)}</strong>
                          <span>{formatDate(message.createdAt || message.date, true)}</span>
                        </div>
                        <p>{text(message.body || message.message || message.content)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="admin-muted">No messages returned for this ticket.</p>
                  )}
                </div>

                <form
                  className="admin-inline-form"
                  onSubmit={async (event) => {
                    event.preventDefault()
                    if (!reply.trim() || !ticketId) return
                    const ok = await runMutation(
                      `ticket-reply-${ticketId}`,
                      () => api.post(`/admin/tickets/${encodeURIComponent(String(ticketId))}/messages`, { message: reply.trim() }),
                      'Reply sent.',
                    )
                    if (ok) setReply('')
                  }}
                >
                  <label htmlFor="admin-ticket-reply">Reply to customer</label>
                  <textarea
                    id="admin-ticket-reply"
                    className="input-dark admin-textarea"
                    rows={3}
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Write your response…"
                  />
                  <button type="submit" className="btn btn-sm" disabled={!reply.trim() || Boolean(busy[`ticket-reply-${ticketId}`])}>
                    Send reply
                  </button>
                </form>

                <form
                  className="admin-inline-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!ticketId) return
                    runMutation(
                      `ticket-assign-${ticketId}`,
                      () => api.patch(`/admin/tickets/${encodeURIComponent(String(ticketId))}`, { assignedTo: assignValue.trim() }),
                      'Ticket assignment updated.',
                    )
                  }}
                >
                  <label htmlFor="admin-ticket-assign">Assigned to</label>
                  <div className="admin-inline-row">
                    <input
                      id="admin-ticket-assign"
                      className="input-dark"
                      value={assignValue}
                      onChange={(event) => setAssignValue(event.target.value)}
                      placeholder="Team member or admin"
                    />
                    <button type="submit" className="btn btn-sm btn-outline" disabled={Boolean(busy[`ticket-assign-${ticketId}`])}>
                      Assign
                    </button>
                  </div>
                </form>
              </>
            )}
          </aside>
        </div>
      </>
    )
  }

  function renderPlans() {
    const plansData = data.plans || {}
    const hostingPlans = asArray(plansData, ['hostingPlans', 'plans', 'items'])
    const domainPricing = asArray(plansData, ['domains', 'domainPricing', 'domainPrices'])

    return (
      <>
        <SectionTop title={SECTION_COPY.plans[0]} subtitle={SECTION_COPY.plans[1]} />
        <section className="admin-block gsap-reveal">
          <div className="admin-block-head">
            <h3>Hosting plans</h3>
            <span className="admin-block-hint">Save a price to patch the plan on the server</span>
          </div>
          <DataTable
            empty="No hosting plans returned by the API."
            rows={hostingPlans}
            columns={[
              { key: 'name', label: 'Plan', render: (row) => <strong>{text(row.name)}</strong> },
              { key: 'cycle', label: 'Cycle', render: (row) => text(row.cycle) },
              { key: 'features', label: 'Features', className: 'admin-cell-wrap', render: (row) => formatFeatures(row.features) },
              {
                key: 'price',
                label: 'Price',
                render: (row) => {
                  const id = row.id ?? row._id
                  const draftKey = id ?? rowId(row)
                  return (
                    <div className="admin-price-edit">
                      <span className="admin-currency">$</span>
                      <input
                        className="input-dark admin-price-input"
                        type="number"
                        step="0.01"
                        min="0"
                        value={priceDrafts[draftKey] ?? (row.price ?? '')}
                        onChange={(event) => setPriceDrafts((prev) => ({ ...prev, [draftKey]: event.target.value }))}
                        aria-label={`Price for ${text(row.name)}`}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        disabled={!id || Boolean(busy[`plan-price-${id}`])}
                        onClick={async () => {
                          const raw = priceDrafts[draftKey] ?? row.price
                          const price = Number(raw)
                          if (!Number.isFinite(price) || price < 0) {
                            setToast({ type: 'error', text: 'Enter a valid price before saving.' })
                            return
                          }
                          const ok = await runMutation(
                            `plan-price-${id}`,
                            () => api.patch(`/admin/plans/${encodeURIComponent(String(id))}`, { price }),
                            `Price updated for ${text(row.name)}.`,
                          )
                          if (ok) setPriceDrafts((prev) => {
                            const next = { ...prev }
                            delete next[draftKey]
                            return next
                          })
                        }}
                      >
                        Save
                      </button>
                    </div>
                  )
                }
              },
            ]}
          />
        </section>

        <section className="admin-block gsap-reveal">
          <div className="admin-block-head">
            <h3>Add a hosting plan</h3>
            <span className="admin-block-hint">Features: comma-separated list</span>
          </div>
          <form
            className="card admin-plan-form"
            onSubmit={async (event) => {
              event.preventDefault()
              const price = Number(planForm.price)
              if (!planForm.name.trim() || !Number.isFinite(price) || price < 0) {
                setToast({ type: 'error', text: 'Provide a plan name and a valid price.' })
                return
              }
              const features = planForm.features
                .split(',')
                .map((feature) => feature.trim())
                .filter(Boolean)
              const ok = await runMutation(
                'plan-create',
                () => api.post('/admin/plans', { name: planForm.name.trim(), price, cycle: planForm.cycle, features }),
                `Plan ${planForm.name.trim()} created.`,
              )
              if (ok) {
                setPlanForm({ name: '', price: '', cycle: 'monthly', features: '' })
              }
            }}
          >
            <label>
              <span>Name</span>
              <input className="input-dark" value={planForm.name} onChange={(event) => setPlanForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="Business Pro" required />
            </label>
            <label>
              <span>Price</span>
              <input className="input-dark" type="number" min="0" step="0.01" value={planForm.price} onChange={(event) => setPlanForm((prev) => ({ ...prev, price: event.target.value }))} placeholder="19.99" required />
            </label>
            <label>
              <span>Cycle</span>
              <select className="admin-select" value={planForm.cycle} onChange={(event) => setPlanForm((prev) => ({ ...prev, cycle: event.target.value }))}>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="quarterly">Quarterly</option>
                <option value="one-time">One-time</option>
              </select>
            </label>
            <label className="admin-plan-features">
              <span>Features</span>
              <input className="input-dark" value={planForm.features} onChange={(event) => setPlanForm((prev) => ({ ...prev, features: event.target.value }))} placeholder="50 GB SSD, Free SSL, Daily backups" />
            </label>
            <button type="submit" className="btn btn-sm" disabled={Boolean(busy['plan-create'])}>Add plan</button>
          </form>
        </section>

        <section className="admin-block gsap-reveal">
          <div className="admin-block-head">
            <h3>Domain pricing</h3>
            <span className="admin-block-hint">Read-only — edit these records in the database</span>
          </div>
          <DataTable
            empty="No domain pricing returned by the API."
            rows={domainPricing}
            columns={[
              { key: 'tld', label: 'TLD', render: (row) => <strong>{text(row.tld || row.extension)}</strong> },
              { key: 'category', label: 'Category', render: (row) => text(row.category) },
              { key: 'register', label: 'Register', render: (row) => money(row.register ?? row.registrationPrice) },
              { key: 'renew', label: 'Renew', render: (row) => money(row.renew ?? row.renewalPrice) },
            ]}
          />
        </section>
      </>
    )
  }

  function renderIntegrations() {
    const payload = data.integrations || {}
    return (
      <>
        <SectionTop title={SECTION_COPY.integrations[0]} subtitle={SECTION_COPY.integrations[1]} />
        <div className="admin-note gsap-reveal">
          Secrets are never returned to the browser. Only backend-reported booleans and masked values are shown below.
        </div>
        <div className="gsap-stagger-group admin-integration-grid">
          {INTEGRATION_NAMES.map((name) => {
            const node = integrationNode(payload, name)
            const masked = maskedEntries(node)
            return (
              <article className="gsap-item card admin-integration-card" key={name}>
                <div className="admin-integration-head">
                  <h3>{INTEGRATION_LABELS[name]}</h3>
                  <IntegrationBadge configured={integrationConfigured(payload, name)} />
                </div>
                <div className="admin-integration-values">
                  {masked.length ? (
                    masked.map(([key, value]) => (
                      <div key={key} className="admin-integration-value">
                        <span>{humanize(key)}</span>
                        <code>{value}</code>
                      </div>
                    ))
                  ) : (
                    <p className="admin-muted">No masked details returned by the API.</p>
                  )}
                </div>
                <div className="admin-checklist">
                  <strong>Setup checklist</strong>
                  <ul>
                    {(INTEGRATION_CHECKLIST[name] || []).map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              </article>
            )
          })}
        </div>
      </>
    )
  }

  function renderAudit() {
    return (
      <>
        <SectionTop title={SECTION_COPY.audit[0]} subtitle={SECTION_COPY.audit[1]} />
        <DataTable
          empty="No audit entries found."
          rows={auditLogs}
          columns={[
            { key: 'action', label: 'Action', render: (row) => <strong>{text(row.action)}</strong> },
            {
              key: 'admin',
              label: 'Admin',
              render: (row) => text(row.admin?.fullName || row.adminName || row.adminEmail || row.admin?.email || row.admin),
            },
            { key: 'target', label: 'Target', className: 'admin-cell-wrap', render: (row) => text(row.target || row.targetId || row.entity) },
            { key: 'ip', label: 'IP', render: (row) => <span className="admin-mono">{text(row.ip || row.ipAddress)}</span> },
            { key: 'date', label: 'Date', render: (row) => formatDate(row.createdAt || row.timestamp || row.date, true) },
          ]}
        />
      </>
    )
  }

  function renderSection() {
    switch (section) {
      case 'customers': return renderCustomers()
      case 'orders': return renderOrders()
      case 'payments': return renderPayments()
      case 'invoices': return renderInvoices()
      case 'hosting': return renderHosting()
      case 'domains': return renderDomains()
      case 'tickets': return renderTickets()
      case 'plans': return renderPlans()
      case 'integrations': return renderIntegrations()
      case 'audit': return renderAudit()
      default: return renderOverview()
    }
  }

  /* ------------------------------- render states ----------------------------- */

  if (authLoading) {
    return (
      <div className="admin-shell admin-boot" ref={scopeRef}>
        <div className="admin-boot-inner">
          <div className="gsap-hero admin-boot-title"><span className="section-kicker">ADMIN CONSOLE</span><h2>Verifying administrator access…</h2></div>
          <LoadingSkeleton />
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="admin-shell admin-denied" ref={scopeRef}>
        <div className="admin-denied-orb gsap-hero" aria-hidden="true" />
        <div className="card admin-denied-card gsap-reveal">
          <span className="admin-denied-icon" aria-hidden="true">⛔</span>
          <span className="section-kicker">RESTRICTED AREA</span>
          <h2>Access denied</h2>
          <p>This console is available to administrators only. Sign in with an admin account to continue.</p>
          <button type="button" className="btn" onClick={() => goTo('#/login')}>Go to login</button>
        </div>
      </div>
    )
  }

  const drawerOrdersList = asArray(drawerOrders ?? orders, ['orders', 'items', 'rows'])
  const customerOrders = selectedCustomer ? drawerOrdersList.filter((order) => orderMatchesCustomer(order, selectedCustomer)) : []

  return (
    <div className={`admin-shell ${sidebarOpen ? 'sidebar-open' : ''}`} ref={scopeRef}>
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-brand gsap-hero">
          <span className="admin-brand-mark">NI</span>
          <span className="admin-brand-text"><strong>Next Innovations</strong><small>Admin control panel</small></span>
        </div>
        <nav className="admin-nav">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav-link ${section === item.id ? 'active' : ''}`}
              onClick={() => changeSection(item.id)}
            >
              <span className="admin-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <button type="button" className="admin-nav-link admin-nav-back" onClick={handleBack}>
            <span className="admin-nav-icon" aria-hidden="true">←</span>
            <span>Back to Website</span>
          </button>
          <div className="admin-sidebar-user">
            <span className="admin-avatar">{initialsOf(user)}</span>
            <span className="admin-sidebar-user-text">
              <strong>{text(user?.fullName)}</strong>
              <small>{text(user?.email)}</small>
            </span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="admin-main">
        <header className="admin-topbar gsap-hero">
          <button
            type="button"
            className="admin-menu-btn"
            aria-label="Toggle navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <div className="admin-topbar-title">
            <span className="section-kicker">ADMIN CONSOLE</span>
            <strong>{SECTION_COPY[section]?.[0] || 'Overview'}</strong>
          </div>
          <div className="admin-topbar-actions">
            <button type="button" className="btn btn-sm btn-outline" disabled={loading} onClick={() => fetchSection(section)}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setNotifyOpen(true)}>Send Notification</button>
          </div>
        </header>

        <main className="admin-content" key={section}>
          {error && <ErrorState message={error} onRetry={() => fetchSection(section)} />}
          {loading ? <LoadingSkeleton /> : renderSection()}
        </main>
      </div>

      {toast && (
        <div className={`admin-toast toast-${toast.type}`} role="status">
          <span className="admin-toast-dot" aria-hidden="true">{toast.type === 'success' ? '✓' : '!'}</span>
          <span>{toast.text}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button>
        </div>
      )}

      {selectedCustomer && (
        <>
          <button type="button" className="admin-drawer-backdrop" aria-label="Close customer details" onClick={() => setSelectedCustomerId(null)} />
          <aside className="admin-drawer" role="dialog" aria-modal="true" aria-label="Customer purchases">
            <div className="admin-drawer-head">
              <div>
                <span className="admin-sub-kicker">CUSTOMER PURCHASES</span>
                <h3>{customerName(selectedCustomer)}</h3>
                <p>{customerEmail(selectedCustomer)}</p>
              </div>
              <button type="button" className="admin-icon-btn" aria-label="Close" onClick={() => setSelectedCustomerId(null)}>×</button>
            </div>
            <div className="admin-drawer-body">
              {drawerLoading ? (
                <LoadingSkeleton rows={3} />
              ) : drawerError ? (
                <ErrorState message={drawerError} onRetry={() => { setDrawerOrders(null); setDrawerRetry((value) => value + 1) }} />
              ) : customerOrders.length ? (
                <div className="admin-drawer-orders">
                  {customerOrders.map((order, index) => (
                    <div className="admin-drawer-order" key={rowId(order, index)}>
                      <div className="admin-drawer-order-head">
                        <strong>#{text(rowId(order))}</strong>
                        <span>{money(order.total ?? order.amount)}</span>
                      </div>
                      <p>{formatItems(order.items)}</p>
                      <div className="admin-drawer-order-foot">
                        <Chip value={row.status || row.paymentStatus || row.payment?.status} />
                        <span>{formatDate(order.createdAt || order.date)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="No orders found for this customer." />
              )}
            </div>
          </aside>
        </>
      )}

      {notifyOpen && (
        <>
          <button type="button" className="admin-modal-backdrop" aria-label="Close notification form" onClick={() => setNotifyOpen(false)} />
          <div className="admin-modal card" role="dialog" aria-modal="true" aria-label="Send notification">
            <div className="admin-modal-head">
              <div>
                <span className="admin-sub-kicker">CUSTOMER COMMUNICATION</span>
                <h3>Send notification</h3>
              </div>
              <button type="button" className="admin-icon-btn" aria-label="Close" onClick={() => setNotifyOpen(false)}>×</button>
            </div>
            <form
              className="admin-modal-form"
              onSubmit={async (event) => {
                event.preventDefault()
                if (!notifyForm.customerId || !notifyForm.title.trim() || !notifyForm.message.trim()) {
                  setToast({ type: 'error', text: 'Select a customer and complete the title and message.' })
                  return
                }
                const ok = await runMutation(
                  'notify-send',
                  () => api.post('/admin/notifications', {
                    customerId: notifyForm.customerId,
                    title: notifyForm.title.trim(),
                    message: notifyForm.message.trim(),
                  }),
                  'Notification sent.',
                )
                if (ok) {
                  setNotifyForm({ customerId: '', title: '', message: '' })
                  setNotifyOpen(false)
                }
              }}
            >
              <label>
                <span>Customer</span>
                <select
                  className="admin-select"
                  value={notifyForm.customerId}
                  onChange={(event) => setNotifyForm((prev) => ({ ...prev, customerId: event.target.value }))}
                  required
                >
                  <option value="">{notifyLoading ? 'Loading customers…' : 'Select a customer'}</option>
                  {customers.map((customer) => (
                    <option key={rowId(customer)} value={String(rowId(customer))}>
                      {customerName(customer)} — {customerEmail(customer)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Title</span>
                <input className="input-dark" value={notifyForm.title} onChange={(event) => setNotifyForm((prev) => ({ ...prev, title: event.target.value }))} placeholder="Maintenance window" required />
              </label>
              <label>
                <span>Message</span>
                <textarea className="input-dark admin-textarea" rows={4} value={notifyForm.message} onChange={(event) => setNotifyForm((prev) => ({ ...prev, message: event.target.value }))} placeholder="Write the notification…" required />
              </label>
              <div className="admin-modal-actions">
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setNotifyOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-sm" disabled={Boolean(busy['notify-send'])}>Send notification</button>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  )
}
