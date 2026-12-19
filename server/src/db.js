/**
 * SQLite persistence layer.
 *
 * The schema is the single source of truth for customers, catalog, orders,
 * payments, provisioned services, invoices, support and audit trails.
 * Seeds mirror src/data/siteData.js from the frontend (read-only copy).
 */
import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import { config as loadEnv } from 'dotenv'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { now, newId } from './utils.js'

loadEnv()

const databasePath = resolve(process.env.DATABASE_PATH || './data/next-innovations.db')
mkdirSync(dirname(databasePath), { recursive: true })

export const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.pragma('busy_timeout = 5000')

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    fullName TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    emailVerified INTEGER NOT NULL DEFAULT 0,
    emailVerifyToken TEXT,
    resetToken TEXT,
    resetTokenExpires TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hosting_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL DEFAULT 0,
    cycle TEXT NOT NULL DEFAULT 'Monthly',
    features TEXT NOT NULL DEFAULT '[]',
    popular INTEGER NOT NULL DEFAULT 0,
    tag TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    buildWith TEXT NOT NULL DEFAULT '[]',
    alsoIncluded TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS domain_pricing (
    tld TEXT PRIMARY KEY,
    register REAL NOT NULL,
    renew REAL NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    badge TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL DEFAULT 0,
    cycle TEXT NOT NULL DEFAULT 'Monthly',
    description TEXT NOT NULL DEFAULT '',
    features TEXT NOT NULL DEFAULT '[]',
    kind TEXT NOT NULL DEFAULT 'product',
    status TEXT NOT NULL DEFAULT 'active',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'pending',
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    baseTotalUsd REAL NOT NULL DEFAULT 0,
    amountMinor INTEGER NOT NULL DEFAULT 0,
    promoCode TEXT,
    stripeSessionId TEXT UNIQUE,
    stripePaymentIntentId TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    productId TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'product',
    price REAL NOT NULL DEFAULT 0,
    qty INTEGER NOT NULL DEFAULT 1,
    cycle TEXT NOT NULL DEFAULT '',
    meta TEXT NOT NULL DEFAULT '{}',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    orderId TEXT REFERENCES orders(id) ON DELETE SET NULL,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    method TEXT NOT NULL DEFAULT 'stripe',
    amount REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'pending',
    reference TEXT UNIQUE,
    kind TEXT NOT NULL DEFAULT 'order',
    meta TEXT NOT NULL DEFAULT '{}',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS hosting_services (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    orderId TEXT REFERENCES orders(id) ON DELETE SET NULL,
    orderItemId TEXT UNIQUE,
    plan TEXT NOT NULL DEFAULT '',
    planId TEXT NOT NULL DEFAULT '',
    domain TEXT,
    username TEXT,
    cpanelUsername TEXT,
    packageName TEXT,
    server TEXT,
    ip TEXT,
    serverIp TEXT,
    diskUsedGb REAL NOT NULL DEFAULT 0,
    diskLimitGb REAL NOT NULL DEFAULT 0,
    bandwidthUsedGb REAL NOT NULL DEFAULT 0,
    bandwidthLimitGb REAL NOT NULL DEFAULT 0,
    purchaseDate TEXT NOT NULL,
    expiryDate TEXT,
    renewalDate TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    provisioningState TEXT NOT NULL DEFAULT 'pending_provisioning',
    renewalReminder TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS domain_registrations (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    orderId TEXT REFERENCES orders(id) ON DELETE SET NULL,
    orderItemId TEXT UNIQUE,
    domainName TEXT NOT NULL,
    tld TEXT NOT NULL DEFAULT '',
    registrationDate TEXT NOT NULL,
    expiryDate TEXT,
    renewalDate TEXT,
    registrar TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    autoRenew INTEGER NOT NULL DEFAULT 0,
    provisioningState TEXT NOT NULL DEFAULT 'pending_provisioning',
    renewalReminder TEXT NOT NULL DEFAULT '',
    nameservers TEXT NOT NULL DEFAULT '[]',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    number TEXT NOT NULL UNIQUE,
    date TEXT NOT NULL,
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'issued',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    assignedTo TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ticket_messages (
    id TEXT PRIMARY KEY,
    ticketId TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    authorId TEXT,
    author TEXT NOT NULL DEFAULT 'Customer',
    role TEXT NOT NULL DEFAULT 'customer',
    body TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    customerId TEXT REFERENCES customers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'general',
    relatedId TEXT,
    read INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    adminId TEXT REFERENCES customers(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    targetType TEXT NOT NULL DEFAULT '',
    targetId TEXT,
    ip TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '{}',
    createdAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_customer_date ON orders(customerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(orderId);
  CREATE INDEX IF NOT EXISTS idx_payments_customer_date ON payments(customerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(orderId);
  CREATE INDEX IF NOT EXISTS idx_hosting_customer_expiry ON hosting_services(customerId, expiryDate);
  CREATE INDEX IF NOT EXISTS idx_domains_customer_expiry ON domain_registrations(customerId, expiryDate);
  CREATE INDEX IF NOT EXISTS idx_invoices_customer_date ON invoices(customerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_tickets_customer_date ON support_tickets(customerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticketId, createdAt);
  CREATE INDEX IF NOT EXISTS idx_notifications_customer_date ON notifications(customerId, createdAt DESC);
  CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(customerId, read);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_date ON audit_logs(createdAt DESC);
`)

// Migration-safe additions for WHM provisioning details on existing databases.
{
  const columns = new Set(db.prepare('PRAGMA table_info(hosting_services)').all().map((column) => column.name))
  for (const name of ['cpanelUsername', 'packageName', 'serverIp']) {
    if (!columns.has(name)) db.exec(`ALTER TABLE hosting_services ADD COLUMN ${name} TEXT`)
  }
}

// ---------------------------------------------------------------------------
// Seed data (mirrors src/data/siteData.js)
// ---------------------------------------------------------------------------
const SIMPLE_PLANS = [
  {
    id: 'starter', name: 'Starter', price: 2.99, popular: false, tag: 'For Blogs & Portfolios',
    description: 'A practical start for personal sites, portfolios, and smaller projects.',
    features: ['3 websites', 'Free domain name for 1 year', '20 GB SSD storage', '30 mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'], alsoIncluded: [],
  },
  {
    id: 'business', name: 'Business', price: 5.99, popular: true, tag: 'For Growing Businesses',
    description: 'More room for growing businesses, online stores, and multiple websites.',
    features: ['Unlimited websites', 'Free domain name for 1 year', 'Unmetered SSD storage', 'Unlimited mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'], alsoIncluded: ['AutoBackup'],
  },
  {
    id: 'pro', name: 'Pro', price: 11.99, popular: false, tag: 'High Traffic & Shops',
    description: 'Extra capacity and protection for busy websites and online stores.',
    features: ['Unlimited websites', 'Free domain name for 1 year', '50 GB Cloud Storage', 'Unlimited mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'], alsoIncluded: ['AutoBackup'],
  },
  {
    id: 'cloud', name: 'Cloud', price: 18.99, popular: false, tag: 'Elastic Resources',
    description: 'Isolated cloud compute for growing applications and production workloads.',
    features: ['2 isolated vCPU', '4 GB ECC RAM', '120 GB NVMe storage', 'DDoS protection'],
    buildWith: ['Docker Ready', 'SSH & Git Deploy'], alsoIncluded: ['Daily snapshots'],
  },
  {
    id: 'agency', name: 'Agency', price: 29.99, popular: false, tag: 'Client Workflows',
    description: 'Manage multiple client sites, staging environments, and team access.',
    features: ['25 websites', 'Unlimited NVMe storage', 'Team permissions', 'White-label staging'],
    buildWith: ['WP Multisite', 'Agency Console'], alsoIncluded: ['Priority support'],
  },
  {
    id: 'enterprise', name: 'Enterprise', price: 69.99, popular: false, tag: 'Dedicated Scale',
    description: 'Bare-metal performance for high-traffic stores and critical platforms.',
    features: ['12 dedicated cores', '128 GB ECC RAM', '4 TB RAID-10 NVMe', 'Dedicated uplink'],
    buildWith: ['IPMI KVM', 'Hardware isolation'], alsoIncluded: ['SLA monitoring'],
  },
]

const TLD_LIST = [
  { tld: '.com', register: 11.99, renew: 17.99, category: 'Popular', badge: 'Sale' },
  { tld: '.net', register: 12.99, renew: 18.99, category: 'Popular', badge: 'Sale' },
  { tld: '.org', register: 9.99, renew: 17.99, category: 'Popular', badge: 'Sale' },
  { tld: '.io', register: 34.99, renew: 69.99, category: 'Tech', badge: 'Hot' },
  { tld: '.co', register: 21.99, renew: 39.99, category: 'Business', badge: 'Sale' },
  { tld: '.ai', register: 89.99, renew: 109.99, category: 'Tech', badge: 'Trending' },
  { tld: '.dev', register: 11.99, renew: 19.99, category: 'Tech', badge: 'SSL Included' },
  { tld: '.me', register: 9.99, renew: 21.99, category: 'Popular', badge: 'Sale' },
  { tld: '.pk', register: 14.99, renew: 16.99, category: 'Country', badge: 'Local' },
  { tld: '.cloud', register: 8.99, renew: 22.99, category: 'Tech', badge: 'Promo' },
  { tld: '.tech', register: 6.99, renew: 34.99, category: 'Tech', badge: 'Sale' },
  { tld: '.shop', register: 4.99, renew: 29.99, category: 'Business', badge: '80% Off' },
]

const HOSTING_TYPES = {
  'Shared Hosting': {
    price: 2.99,
    desc: 'Run a portfolio, blog or small shop from one easy control panel with NVMe speed and free SSL.',
    specs: ['NVMe Gen4 SSD', 'cPanel / DirectAdmin', 'Free AutoSSL', '1-Click App Installer'],
  },
  'WordPress Hosting': {
    price: 4.49,
    desc: 'Install in one click and let LiteSpeed caching, core updates and daily backups run for you.',
    specs: ['LiteSpeed Web Server', '1-Click Staging', 'WP-CLI & Object Cache', 'Managed Core Updates'],
  },
  'VPS Hosting': {
    price: 8.99,
    desc: 'Your own dedicated vCPU, ECC RAM and full root access for busier projects and SaaS apps.',
    specs: ['Dedicated KVM vCPU', 'Full Root SSH Access', 'Dedicated IPv4 + IPv6', 'Instant Snapshot Scaling'],
  },
  'Dedicated Servers': {
    price: 69.99,
    desc: 'Single-tenant bare-metal hardware for heavy traffic, databases, and demanding enterprise apps.',
    specs: ['Bare Metal Xeon / EPYC', '10 Gbps Redundant Uplink', 'Hardware RAID-10 NVMe', 'IPMI / KVM Console'],
  },
}

function seedCatalog() {
  const nowIso = now()
  const insertPlan = db.prepare(`
    INSERT OR IGNORE INTO hosting_plans
      (id, name, price, cycle, features, popular, tag, description, buildWith, alsoIncluded, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `)
  const insertTld = db.prepare(`
    INSERT OR IGNORE INTO domain_pricing (tld, register, renew, category, badge, status, updatedAt)
    VALUES (?, ?, ?, ?, ?, 'active', ?)
  `)
  const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products
      (id, name, price, cycle, description, features, kind, status, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `)

  db.transaction(() => {
    for (const plan of SIMPLE_PLANS) {
      insertPlan.run(
        plan.id, plan.name, plan.price, 'Monthly', JSON.stringify(plan.features),
        plan.popular ? 1 : 0, plan.tag, plan.description,
        JSON.stringify(plan.buildWith), JSON.stringify(plan.alsoIncluded), nowIso, nowIso,
      )
    }
    for (const row of TLD_LIST) {
      insertTld.run(row.tld, row.register, row.renew, row.category, row.badge, nowIso)
    }
    // Cart ids from HostingPage are `host-${HOSTING_TYPES key}`, so seed the
    // product ids in exactly that shape for authoritative server-side pricing.
    for (const [name, info] of Object.entries(HOSTING_TYPES)) {
      insertProduct.run(`host-${name}`, name, info.price, 'Monthly', info.desc,
        JSON.stringify(info.specs), 'hosting', nowIso, nowIso)
    }
  })()
}

function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@nextinnovations.local').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || 'admin12345'
  const existing = db.prepare('SELECT id, role FROM customers WHERE email = ? COLLATE NOCASE').get(email)
  if (existing) {
    if (existing.role !== 'admin') {
      db.prepare("UPDATE customers SET role = 'admin', updatedAt = ? WHERE id = ?").run(now(), existing.id)
    }
    return
  }
  const nowIso = now()
  db.prepare(`
    INSERT INTO customers
      (id, fullName, email, phone, company, passwordHash, role, emailVerified, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, 'admin', 1, ?, ?)
  `).run(newId('cus'), 'Next Innovations Admin', email, '', '', bcrypt.hashSync(password, 12), nowIso, nowIso)
}

let initialized = false
export function initDb() {
  if (initialized) return db
  seedCatalog()
  seedAdmin()
  initialized = true
  return db
}

// Auto-initialize on import so routers can safely use `db` directly.
initDb()

export default db
