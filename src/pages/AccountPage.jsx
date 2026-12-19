import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { NAV_ITEMS } from '../data/siteData'

export default function AccountPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const {
    orders,
    watchlist,
    savedData,
    deletePageRecord,
    profile,
    setProfile,
    formatPrice,
    notify,
  } = useStore()
  const [filterPage, setFilterPage] = useState('all')

  useGsapPageAnimations(scopeRef, ['account'])

  const allEntries = Object.entries(savedData).flatMap(([pageId, list]) =>
    (list || []).map((item) => ({ ...item, pageId })),
  )
  const shownEntries = filterPage === 'all' ? allEntries : allEntries.filter((e) => e.pageId === filterPage)

  const exportAllJson = () => {
    const payload = { profile, watchlist, orders, savedData, exportedAt: new Date().toISOString() }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'next-innovations-saved-data.json'
    a.click()
    URL.revokeObjectURL(url)
    notify('Exported all saved data as JSON!')
  }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Account"
        badge="👤 Client Portal & Storage"
        title="Manage services, orders &"
        highlight="all saved data"
        subtitle="View provisioned hosting orders, saved domain watchlist, profile settings, and every custom record saved across all navbar pages."
        onNavigate={onNavigate}
      />

      <section id="account-overview" className="section">
        <div className="container">
          <div className="card featured gsap-reveal" style={{ marginBottom: 30, padding: '20px 22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <span className="nav-badge">NEW CLIENT PORTAL</span>
                <h3 style={{ fontSize: 20, margin: '8px 0 4px' }}>Real orders, hosting, domains &amp; invoices now live in your portal</h3>
                <p style={{ color: '#9aa0ae', fontSize: 13.5, margin: 0 }}>
                  The local demo data below is kept for saved notes only. Purchases and services are stored securely on the server.
                </p>
              </div>
              <button className="btn" onClick={() => onNavigate('dashboard')}>Open Client Portal →</button>
            </div>
          </div>

          <div className="grid-3 gsap-stagger-group" style={{ marginBottom: 42 }}>
            <div className="card gsap-item">
              <span className="section-kicker">Active Orders</span>
              <div className="price-figure" style={{ color: '#ff6a1a' }}>{orders.length}</div>
              <p style={{ color: '#9aa0ae', fontSize: 13.5 }}>Server-verified orders appear in your Client Portal</p>
            </div>
            <div className="card gsap-item">
              <span className="section-kicker">Saved Domains</span>
              <div className="price-figure">{watchlist.length}</div>
              <p style={{ color: '#9aa0ae', fontSize: 13.5 }}>Domains starred in your watchlist</p>
            </div>
            <div className="card gsap-item">
              <span className="section-kicker">Saved Page Records</span>
              <div className="price-figure" style={{ color: '#ff6a1a' }}>{allEntries.length}</div>
              <p style={{ color: '#9aa0ae', fontSize: 13.5 }}>Custom records saved across 10 pages</p>
            </div>
          </div>

          <div id="account-orders" className="card gsap-reveal" style={{ marginBottom: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ fontSize: 22 }}>Orders &amp; Provisioned Services</h3>
              <button className="btn btn-sm" onClick={() => onNavigate('hosting')}>+ Order New Service</button>
            </div>
            {orders.length === 0 ? (
              <p style={{ color: '#9aa0ae', fontSize: 14 }}>
                No server-side orders here. Add a plan or domain to your cart, pay through the secure gateway, then open the Client Portal to see verified orders.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="host-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Items</th>
                      <th>Payment</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td><strong style={{ color: '#ff6a1a' }}>{o.id}</strong></td>
                        <td>{o.items.map((i) => `${i.name} (×${i.qty})`).join(', ')}</td>
                        <td>
                          <div>{o.paymentMethod || 'Card'}</div>
                          {o.paymentSummary && <small style={{ color: '#9aa0ae' }}>{o.paymentSummary}</small>}
                        </td>
                        <td><strong>{formatPrice(o.total)}</strong></td>
                        <td><span className="tag-avail">{o.status}</span></td>
                        <td>{o.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div id="account-data" className="card featured gsap-reveal" style={{ marginBottom: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div>
                <span className="section-kicker">Unified Data Vault</span>
                <h3 style={{ fontSize: 22 }}>All Saved Data Across Navbar Pages</h3>
              </div>
              <button className="btn btn-white btn-sm" onClick={exportAllJson}>
                Export JSON Backup
              </button>
            </div>

            <div className="pill-tabs" style={{ justifyContent: 'flex-start' }}>
              <button className={`pill-tab ${filterPage === 'all' ? 'active' : ''}`} onClick={() => setFilterPage('all')}>
                All Pages ({allEntries.length})
              </button>
              {NAV_ITEMS.map((nav) => (
                <button
                  key={nav.id}
                  className={`pill-tab ${filterPage === nav.id ? 'active' : ''}`}
                  onClick={() => setFilterPage(nav.id)}
                >
                  {nav.label} ({(savedData[nav.id] || []).length})
                </button>
              ))}
            </div>

            <div className="saver-grid">
              {shownEntries.map((rec) => (
                <div key={rec.id} className="saved-entry">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="nav-badge">{rec.pageId}</span>
                    <button
                      onClick={() => deletePageRecord(rec.pageId, rec.id)}
                      style={{ background: 'none', border: 0, color: '#9aa0ae', fontSize: 12 }}
                    >
                      Remove
                    </button>
                  </div>
                  <strong>{rec.title}</strong>
                  <small style={{ color: '#ff6a1a' }}>{rec.category}</small>
                  <p style={{ fontSize: 13, color: '#9aa0ae' }}>{rec.content}</p>
                </div>
              ))}
            </div>
          </div>

          <div id="account-profile" className="card gsap-reveal">
            <h3 style={{ fontSize: 22, marginBottom: 14 }}>Account Profile Settings</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <label style={{ fontSize: 13 }}>
                Full Name
                <input
                  className="input-dark"
                  style={{ width: '100%', marginTop: 6 }}
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </label>
              <label style={{ fontSize: 13 }}>
                Billing Email
                <input
                  className="input-dark"
                  style={{ width: '100%', marginTop: 6 }}
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </label>
              <label style={{ fontSize: 13 }}>
                Company
                <input
                  className="input-dark"
                  style={{ width: '100%', marginTop: 6 }}
                  value={profile.company}
                  onChange={(e) => setProfile({ ...profile, company: e.target.value })}
                />
              </label>
              <label style={{ fontSize: 13 }}>
                Default Datacenter
                <input
                  className="input-dark"
                  style={{ width: '100%', marginTop: 6 }}
                  value={profile.region}
                  onChange={(e) => setProfile({ ...profile, region: e.target.value })}
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="account" pageLabel="Account" id="account-saved" />
    </div>
  )
}
