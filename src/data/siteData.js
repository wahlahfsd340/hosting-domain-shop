export const NAV_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    badge: null,
    summary: 'Overview & All Core Hosting Offers',
    items: [
      { title: 'Homepage Overview', desc: 'Complete hosting suite, offers & quick start', icon: '🏠', section: 'top', tag: 'HOME' },
      { title: 'Quick Domain Search', desc: 'Instant TLD lookup across 12+ extensions', icon: '🔍', section: 'domains-section' },
      { title: 'Hosting Plans & Trials', desc: '30-day free trial on Starter, Business & Pro', icon: '⚡', section: 'plans-section', tag: '30D FREE' },
      { title: 'Global Datacenters', desc: '6 regions with live latency & 99.99% SLA', icon: '🌐', section: 'datacenters-section', tag: 'NEW' },
    ],
  },
  {
    id: 'domains',
    label: 'Domains',
    badge: 'SALE',
    summary: 'Register, Manage & Protect Domains',
    items: [
      { title: 'Domain Name Search', desc: 'Check live availability across .com, .io, .ai & more', icon: '🔎', section: 'domain-search', tag: 'HOT' },
      { title: 'TLD Pricing & Renewals', desc: 'Transparent registration and renewal rates', icon: '🏷️', section: 'tld-pricing' },
      { title: 'WHOIS & Privacy Shield', desc: 'Free lifetime WHOIS privacy protection included', icon: '🛡️', section: 'whois-lookup' },
      { title: 'Bulk Domain & Watchlist', desc: 'Save target domains and manage renewals', icon: '📋', section: 'domain-saved' },
    ],
  },
  {
    id: 'hosting',
    label: 'Hosting',
    badge: null,
    summary: 'NVMe Shared, VPS, Cloud & Dedicated',
    items: [
      { title: 'Shared Hosting', desc: 'Fast NVMe cPanel hosting from $2.99/mo', icon: '🚀', section: 'hosting-types', tag: 'POPULAR' },
      { title: 'VPS Cloud Servers', desc: 'Isolated KVM resources with full root access', icon: '🖥️', section: 'hosting-plans' },
      { title: 'Dedicated Bare Metal', desc: 'Single-tenant hardware for enterprise traffic', icon: '⚙️', section: 'hosting-specs' },
      { title: 'Plan Configurator Quiz', desc: 'Find your ideal plan in 3 quick steps', icon: '🎛️', section: 'hosting-wizard', tag: 'TOOL' },
    ],
  },
  {
    id: 'wordpress',
    label: 'WordPress',
    badge: '1-CLICK',
    summary: 'Managed WP Speed & Staging',
    items: [
      { title: 'Managed WordPress', desc: 'LiteSpeed Cache, auto-updates & malware shield', icon: '⚡', section: 'wp-plans', tag: 'FAST' },
      { title: 'WooCommerce Storefront', desc: 'Tuned PHP workers for high-converting shops', icon: '🛒', section: 'wp-features' },
      { title: '1-Click Staging Sandbox', desc: 'Test themes and plugins safely before live push', icon: '🧪', section: 'wp-staging' },
      { title: 'WP CLI & Git Workflows', desc: 'Developer-ready deployment & SSH access', icon: '💻', section: 'wp-saved' },
    ],
  },
  {
    id: 'email',
    label: 'Email',
    badge: null,
    summary: 'Professional Domain Mailboxes',
    items: [
      { title: 'Business Email Plans', desc: 'you@yourdomain.com with webmail & IMAP/SMTP', icon: '✉️', section: 'email-plans', tag: 'PRO' },
      { title: 'Anti-Spam & DMARC', desc: 'SPF, DKIM, DMARC & AI phishing filtering', icon: '🔒', section: 'email-security' },
      { title: 'Mailbox Migration', desc: 'Zero-downtime IMAP transfer from old hosts', icon: '🔄', section: 'email-migration' },
      { title: 'Saved Email Configs', desc: 'Store DNS MX records and mailbox notes', icon: '🗂️', section: 'email-saved' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing Tools',
    badge: 'NEW',
    summary: 'Grow Traffic, SEO & Conversions',
    items: [
      { title: 'SEO & Site Audit Suite', desc: 'Keyword tracking, Core Web Vitals & sitemaps', icon: '📈', section: 'marketing-tools', tag: 'NEW' },
      { title: 'Promo Deals & Bundles', desc: 'Save up to 50% with domain + hosting bundles', icon: '🎁', section: 'marketing-deals', tag: 'SAVE' },
      { title: 'AI Website Launchpad', desc: 'Generate landing pages & brand copy fast', icon: '✨', section: 'marketing-builder' },
      { title: 'Campaign Notes & Data', desc: 'Save promo codes and marketing checklists', icon: '📝', section: 'marketing-saved' },
    ],
  },
  {
    id: 'security',
    label: 'Security',
    badge: null,
    summary: 'SSL, WAF, DDoS & Daily Backups',
    items: [
      { title: 'Free & EV SSL Certificates', desc: 'Auto-renewing TLS 1.3 encryption on every site', icon: '🔐', section: 'security-ssl', tag: 'FREE' },
      { title: 'DDoS & Edge WAF Shield', desc: 'Always-on Anycast mitigation & bot defense', icon: '🛡️', section: 'security-waf' },
      { title: 'Automated Daily Backups', desc: '30-day off-site snapshots with 1-click restore', icon: '💾', section: 'security-backups' },
      { title: 'Security Audit Records', desc: 'Save compliance & certificate checklists', icon: '📑', section: 'security-saved' },
    ],
  },
  {
    id: 'transfer',
    label: 'Transfer to Us',
    badge: 'FREE',
    summary: 'Zero-Downtime Site & Domain Moves',
    items: [
      { title: 'Free Expert Migration', desc: 'Our engineers move your site & databases free', icon: '🚚', section: 'transfer-wizard', tag: 'FREE' },
      { title: 'Domain Transfer Tool', desc: 'Unlock EPP code & extend registration by 1 year', icon: '🔗', section: 'transfer-epp' },
      { title: 'Competitor Comparison', desc: 'See transparent savings vs legacy providers', icon: '⚖️', section: 'transfer-compare' },
      { title: 'Migration Queue & Data', desc: 'Save transfer requests and EPP checklists', icon: '📦', section: 'transfer-saved' },
    ],
  },
  {
    id: 'help',
    label: 'Help Center',
    badge: null,
    summary: '24/7 Support, Guides & Status',
    items: [
      { title: 'Knowledgebase & Guides', desc: 'Step-by-step tutorials for DNS, SSL & WP', icon: '📚', section: 'help-guides' },
      { title: 'Live Server Status', desc: 'Real-time datacenter latency & uptime monitor', icon: '📡', section: 'help-status', tag: 'LIVE' },
      { title: 'Frequently Asked Questions', desc: 'Quick answers about plans, billing & setup', icon: '❓', section: 'help-faq' },
      { title: 'Open Support Ticket', desc: 'Submit & save support requests 24/7', icon: '💬', section: 'help-ticket' },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    badge: 'PORTAL',
    summary: 'Client Portal, Saved Data & Orders',
    items: [
      { title: 'Client Overview', desc: 'Active services, domains & quick actions', icon: '👤', section: 'account-overview', tag: 'PORTAL' },
      { title: 'Orders & Invoices', desc: 'View completed purchases from your cart', icon: '🧾', section: 'account-orders' },
      { title: 'All Saved Page Data', desc: 'Manage & export saved records across all pages', icon: '🗄️', section: 'account-data', tag: 'STORAGE' },
      { title: 'Profile & API Keys', desc: 'Update billing contact and portal preferences', icon: '🔑', section: 'account-profile' },
    ],
  },
]

export const CURRENCIES = {
  USD: { symbol: '$', rate: 1, label: 'USD ($)' },
  PKR: { symbol: '₨', rate: 278, label: 'PKR (₨)' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€)' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£)' },
}

export const TLD_LIST = [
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

export const HOSTING_TYPES = {
  'Shared Hosting': {
    title: 'A simple place to start',
    desc: 'Run a portfolio, blog or small shop from one easy control panel with NVMe speed and free SSL.',
    price: 2.99,
    specs: ['NVMe Gen4 SSD', 'cPanel / DirectAdmin', 'Free AutoSSL', '1-Click App Installer'],
  },
  'WordPress Hosting': {
    title: 'Built for WordPress',
    desc: 'Install in one click and let LiteSpeed caching, core updates and daily backups run for you.',
    price: 4.49,
    specs: ['LiteSpeed Web Server', '1-Click Staging', 'WP-CLI & Object Cache', 'Managed Core Updates'],
  },
  'VPS Hosting': {
    title: 'Room to grow',
    desc: 'Your own dedicated vCPU, ECC RAM and full root access for busier projects and SaaS apps.',
    price: 8.99,
    specs: ['Dedicated KVM vCPU', 'Full Root SSH Access', 'Dedicated IPv4 + IPv6', 'Instant Snapshot Scaling'],
  },
  'Dedicated Servers': {
    title: 'A whole machine',
    desc: 'Single-tenant bare-metal hardware for heavy traffic, databases, and demanding enterprise apps.',
    price: 69.99,
    specs: ['Bare Metal Xeon / EPYC', '10 Gbps Redundant Uplink', 'Hardware RAID-10 NVMe', 'IPMI / KVM Console'],
  },
}

export const SIMPLE_PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price: 2.99,
    popular: false,
    tag: 'For Blogs & Portfolios',
    description: 'A practical start for personal sites, portfolios, and smaller projects.',
    features: ['3 websites', 'Free domain name for 1 year', '20 GB SSD storage', '30 mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'],
    alsoIncluded: [],
  },
  {
    id: 'business',
    name: 'Business',
    price: 5.99,
    popular: true,
    tag: 'For Growing Businesses',
    description: 'More room for growing businesses, online stores, and multiple websites.',
    features: ['Unlimited websites', 'Free domain name for 1 year', 'Unmetered SSD storage', 'Unlimited mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'],
    alsoIncluded: ['AutoBackup'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 11.99,
    popular: false,
    tag: 'High Traffic & Shops',
    description: 'Extra capacity and protection for busy websites and online stores.',
    features: ['Unlimited websites', 'Free domain name for 1 year', '50 GB Cloud Storage', 'Unlimited mailboxes'],
    buildWith: ['AI for WordPress', 'AI Website Builder'],
    alsoIncluded: ['AutoBackup'],
  },
  {
    id: 'cloud',
    name: 'Cloud',
    price: 18.99,
    popular: false,
    tag: 'Elastic Resources',
    description: 'Isolated cloud compute for growing applications and production workloads.',
    features: ['2 isolated vCPU', '4 GB ECC RAM', '120 GB NVMe storage', 'DDoS protection'],
    buildWith: ['Docker Ready', 'SSH & Git Deploy'],
    alsoIncluded: ['Daily snapshots'],
  },
  {
    id: 'agency',
    name: 'Agency',
    price: 29.99,
    popular: false,
    tag: 'Client Workflows',
    description: 'Manage multiple client sites, staging environments, and team access.',
    features: ['25 websites', 'Unlimited NVMe storage', 'Team permissions', 'White-label staging'],
    buildWith: ['WP Multisite', 'Agency Console'],
    alsoIncluded: ['Priority support'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 69.99,
    popular: false,
    tag: 'Dedicated Scale',
    description: 'Bare-metal performance for high-traffic stores and critical platforms.',
    features: ['12 dedicated cores', '128 GB ECC RAM', '4 TB RAID-10 NVMe', 'Dedicated uplink'],
    buildWith: ['IPMI KVM', 'Hardware isolation'],
    alsoIncluded: ['SLA monitoring'],
  },
]

export const BENEFITS = [
  { icon: '🏷️', title: 'Clear pricing', desc: 'See what you pay today and at renewal with zero hidden upsells.' },
  { icon: '⚙️', title: 'Quick setup', desc: 'Modern control panel and 400+ one-click installs get you live in minutes.' },
  { icon: '🔒', title: 'Security and support', desc: 'AutoSSL, DDoS mitigation, daily backups and engineers ready 24/7.' },
  { icon: '✉️', title: 'Business email', desc: 'Professional addresses that match your own domain with spam shield.' },
]

export const DEALS = [
  { title: 'Domain with hosting', desc: 'Bundle a free .com/.net domain when you choose an annual Business or Pro plan.', code: 'FREEBUNDLE' },
  { title: 'Monthly offers', desc: 'Apply promo code NEXT30 at checkout to unlock 30% instant savings.', code: 'NEXT30' },
  { title: 'Free migration', desc: 'We transfer your files, databases and mailboxes from your old host with zero downtime.', code: 'FREEMOVE' },
]

export const HELP_STAGES = [
  { title: 'Manage domains easily', desc: 'Change DNS, nameservers, renewals and forwarding from one dark-mode dashboard.', icon: '🎛️' },
  { title: 'Set up in minutes', desc: 'Connect your domain to a WordPress site, WooCommerce shop or custom stack instantly.', icon: '🚀' },
  { title: 'Help when you need it', desc: 'Step-by-step guides and a 24/7 human engineering team for every growth stage.', icon: '🧭' },
]

export const TESTIMONIALS = [
  { quote: 'Setup was quick and the panel is easy to use. Our site speed doubled on NVMe.', author: 'Aarav K. — E-commerce Founder', rating: '5.0' },
  { quote: 'Support answered clearly in under 3 minutes and solved our DNS issue right away.', author: 'Sarah M. — Digital Agency Lead', rating: '5.0' },
  { quote: 'Moving 14 client WordPress sites over was smooth with zero downtime.', author: 'Zain R. — Full-Stack Developer', rating: '4.9' },
]

export const COMPARISON_ROWS = [
  { plan: 'Shared', ours: 2.99, typical: 3.99, storage: '20 GB – Unmetered NVMe', uptime: '99.99%' },
  { plan: 'WordPress', ours: 4.49, typical: 6.99, storage: '40 GB LiteSpeed NVMe', uptime: '99.99%' },
  { plan: 'VPS', ours: 8.99, typical: 11.99, storage: '80 GB KVM NVMe', uptime: '99.99%' },
  { plan: 'Dedicated', ours: 69.99, typical: 89.99, storage: '2× 1 TB RAID-10 NVMe', uptime: '100% SLA' },
]

export const GUIDES = [
  { title: 'Build your first website', desc: 'From picking a domain name to launching WordPress in 10 minutes.', readTime: '4 min read' },
  { title: 'Types of hosting explained', desc: 'Compare Shared, WordPress, VPS and Dedicated servers clearly.', readTime: '6 min read' },
  { title: 'VPS vs shared hosting', desc: 'Know exact CPU, RAM and traffic thresholds for upgrading.', readTime: '5 min read' },
]

export const FAQS = [
  { q: 'What is web hosting?', a: 'It stores your website files, databases, and media on a high-speed server so visitors worldwide can reach your site 24/7.' },
  { q: 'What does hosting cost?', a: 'Starter shared hosting starts at $2.99/mo (or free for 30 days with our trial). VPS starts at $8.99/mo and Dedicated servers at $69.99/mo.' },
  { q: 'Which hosting suits me?', a: 'Start with Shared or WordPress hosting for blogs, portfolios, and small shops; upgrade to VPS or Dedicated when you need isolated root resources.' },
  { q: 'Can I move my existing site?', a: 'Yes! Our migration team transfers your files, databases, and email accounts for free with zero downtime.' },
  { q: 'Do you offer a money-back guarantee?', a: 'Every shared, WordPress, and cloud plan is backed by a 30-day risk-free guarantee plus optional 30-day trial.' },
]

export const DATACENTERS = [
  { id: 'nyc', code: 'NYC', city: 'New York (US-East)', region: 'North America', basePing: 14, tier: 'Tier-4 NVMe', uptime: '99.99%', lat: 40.71, lon: -74.0 },
  { id: 'lon', code: 'LON', city: 'London (UK-Core)', region: 'Europe West', basePing: 22, tier: 'Tier-4 NVMe', uptime: '99.99%', lat: 51.5, lon: -0.12 },
  { id: 'fra', code: 'FRA', city: 'Frankfurt (EU-Central)', region: 'Europe Central', basePing: 19, tier: 'ISO-27001', uptime: '99.99%', lat: 50.11, lon: 8.68 },
  { id: 'dxb', code: 'DXB', city: 'Dubai (ME-Hub)', region: 'Middle East', basePing: 28, tier: 'Anycast Edge', uptime: '99.99%', lat: 25.2, lon: 55.27 },
  { id: 'sgp', code: 'SGP', city: 'Singapore (AP-South)', region: 'Asia Pacific', basePing: 34, tier: 'Tier-4 NVMe', uptime: '99.99%', lat: 1.35, lon: 103.82 },
  { id: 'tyo', code: 'TYO', city: 'Tokyo (AP-East)', region: 'East Asia', basePing: 38, tier: '10Gbps Mesh', uptime: '99.99%', lat: 35.68, lon: 139.69 },
]

export const FOOTER_COLS = {
  Domains: [
    { label: 'Domain Search', page: 'domains' },
    { label: 'Domain Transfer', page: 'transfer' },
    { label: 'WHOIS Lookup', page: 'domains' },
    { label: 'New TLDs', page: 'domains' },
  ],
  Hosting: [
    { label: 'Shared Hosting', page: 'hosting' },
    { label: 'Managed WordPress', page: 'wordpress' },
    { label: 'VPS Cloud', page: 'hosting' },
    { label: 'Dedicated Servers', page: 'hosting' },
  ],
  Security: [
    { label: 'SSL Certificates', page: 'security' },
    { label: 'Domain Privacy', page: 'domains' },
    { label: 'DDoS & Edge WAF', page: 'security' },
    { label: 'Business Email', page: 'email' },
  ],
  Support: [
    { label: 'Help Center', page: 'help' },
    { label: 'Marketing Tools', page: 'marketing' },
    { label: 'Client Account', page: 'account' },
    { label: 'Migration Desk', page: 'transfer' },
  ],
}
