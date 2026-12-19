import { useState } from 'react'
import { CURRENCIES, NAV_ITEMS } from '../data/siteData'
import { useStore } from '../context/StoreContext'
import { useAuth } from '../context/AuthContext'

export default function Navbar({ activePage, onNavigate }) {
  const { currency, setCurrency, cart, setCartOpen } = useStore()
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState(null)

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0)
  const primaryItems = NAV_ITEMS.filter((item) => ['home', 'hosting', 'domains', 'wordpress', 'email'].includes(item.id))
  const secondaryItems = NAV_ITEMS.filter((item) => ['marketing', 'security', 'transfer', 'help'].includes(item.id))

  const handleSelectPage = (pageId, sectionId = null) => {
    setMobileOpen(false)
    setOpenDropdown(null)
    onNavigate(pageId, sectionId)
  }

  return (
    <>
      <div className="promo-banner">
        <span>Limited Offer: Try NVMe Shared Hosting free for 30 days + Save 30% with code</span>
        <span className="promo-code-chip">NEXT30</span>
        <button
          className="btn btn-sm btn-white"
          onClick={() => handleSelectPage('hosting', 'hosting-plans')}
        >
          Claim Offer
        </button>
      </div>

      <div className="utility-bar">
        <div className="utility-inner">
          <div className="utility-status">
            <span className="pulse-dot" />
            <span>All 6 Global Datacenters Operational • 99.99% Uptime SLA</span>
          </div>
          <div className="utility-actions">
            {secondaryItems.map((item) => (
              <button
                key={item.id}
                className="utility-link"
                onClick={() => handleSelectPage(item.id)}
              >
                {item.label}
              </button>
            ))}
            <button className="utility-link" onClick={() => handleSelectPage('help', 'help-status')}>
              Server Status
            </button>
            <button className="utility-link" onClick={() => handleSelectPage('transfer', 'transfer-wizard')}>
              Free Site Migration
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span>Currency:</span>
              <select
                className="utility-select"
                aria-label="Currency selector"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {Object.entries(CURRENCIES).map(([code, c]) => (
                  <option key={code} value={code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="header-inner">
          <button className="brand-logo" onClick={() => handleSelectPage('home')}>
            <img className="brand-mark brand-mark-logo" src="/next-innovations-logo.png" alt="" />
            <span>
              Next<b>Innovations</b>
            </span>
          </button>

          <nav className={`main-nav ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Primary Navigation">
            <ul className="nav-list">
              {primaryItems.map((item) => {
                const isActive = activePage === item.id
                const isOpen = openDropdown === item.id
                return (
                  <li
                    key={item.id}
                    className={`nav-item ${isOpen ? 'open' : ''}`}
                    onMouseEnter={() => {
                      if (window.innerWidth > 1360) setOpenDropdown(item.id)
                    }}
                    onMouseLeave={() => {
                      if (window.innerWidth > 1360) setOpenDropdown(null)
                    }}
                  >
                    <button
                      type="button"
                      className={`nav-btn ${isActive ? 'active' : ''}`}
                      aria-expanded={isOpen}
                      onClick={() => {
                        if (window.innerWidth <= 1360) {
                          setOpenDropdown(isOpen ? null : item.id)
                        } else {
                          handleSelectPage(item.id)
                        }
                      }}
                    >
                      <span>{item.label}</span>
                      <span className="nav-chevron">▾</span>
                    </button>

                    {/* Softhof / Namecheap style UL > LI dropdown list */}
                    <ul className="nav-dropdown" aria-label={`${item.label} submenu`}>
                      <li className="nav-dropdown-head">
                        <span>{item.summary}</span>
                        <button
                          type="button"
                          onClick={() => handleSelectPage(item.id)}
                          style={{
                            background: 'none',
                            border: 0,
                            color: '#ff6a1a',
                            fontWeight: 700,
                            fontSize: 11,
                          }}
                        >
                          Open Page →
                        </button>
                      </li>
                      {item.items.map((sub) => (
                        <li key={sub.title} className="nav-dropdown-item">
                          <button
                            type="button"
                            className="nav-dropdown-link"
                            onClick={() => handleSelectPage(item.id, sub.section)}
                          >
                            <span className="nav-drop-ico">{sub.icon}</span>
                            <span>
                              <span className="nav-drop-title">
                                {sub.title}
                                {sub.tag && (
                                  <span className={`nav-badge ${sub.tag === 'NEW' ? 'white' : ''}`}>
                                    {sub.tag}
                                  </span>
                                )}
                              </span>
                              <span className="nav-drop-desc">{sub.desc}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                )
              })}
            </ul>
            <div className="mobile-secondary-nav" aria-label="Secondary Navigation">
              {secondaryItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                >
                  {item.label}
                </button>
              ))}
              <button type="button" onClick={() => handleSelectPage(user ? 'dashboard' : 'login')}>
                {user ? 'Client Portal' : 'Login / Register'}
              </button>
              <button type="button" onClick={() => handleSelectPage('help', 'help-status')}>
                Server Status
              </button>
              <button type="button" onClick={() => handleSelectPage('transfer', 'transfer-wizard')}>
                Free Migration
              </button>
            </div>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="cart-trigger"
              onClick={() => setCartOpen(true)}
              aria-label="Open shopping cart"
            >
              <span>🛒</span>
              <span className="cart-count">{totalItems}</span>
            </button>
            {user ? (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  title={`Signed in as ${user.fullName || user.email}`}
                  onClick={() => handleSelectPage('dashboard')}
                >
                  Portal
                </button>
                <button
                  type="button"
                  className="utility-link"
                  onClick={async () => {
                    await logout()
                    handleSelectPage('home')
                  }}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button type="button" className="utility-link" onClick={() => handleSelectPage('login')}>
                  Login
                </button>
                <button type="button" className="btn btn-sm" onClick={() => handleSelectPage('register')}>
                  Create Account
                </button>
              </>
            )}
            <button
              type="button"
              className="burger-btn"
              aria-label="Toggle Menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>
    </>
  )
}
