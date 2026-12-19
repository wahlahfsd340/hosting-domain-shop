import { useState } from 'react'
import { FOOTER_COLS } from '../data/siteData'
import { useStore } from '../context/StoreContext'

export default function Footer({ onNavigate }) {
  const { notify } = useStore()
  const [email, setEmail] = useState('')
  const [joined, setJoined] = useState(false)

  const handleJoin = (e) => {
    e.preventDefault()
    if (!email.trim()) return
    try {
      const prev = JSON.parse(localStorage.getItem('ni_newsletter_v1') || '[]')
      localStorage.setItem('ni_newsletter_v1', JSON.stringify([{ email, date: new Date().toISOString() }, ...prev]))
    } catch {}
    setJoined(true)
    notify('Subscribed to Next Innovations deals & updates!')
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <button className="brand-logo" onClick={() => onNavigate('home')} style={{ marginBottom: 12 }}>
              <span className="brand-mark">N</span>
              <span>
                Next<b>Innovations</b>
              </span>
            </button>
            <p style={{ fontSize: 14, marginBottom: 16 }}>
              Enterprise-grade NVMe hosting, domains, SSL security, and 24/7 engineering support built for speed.
            </p>
            {joined ? (
              <div
                style={{
                  background: 'rgba(255,106,26,0.14)',
                  border: '1px solid #ff6a1a',
                  borderRadius: 10,
                  padding: '10px 14px',
                  fontSize: 13,
                  color: '#fff',
                }}
              >
                ✓ Subscribed! Promo code <b>NEXT30</b> unlocked.
              </div>
            ) : (
              <form onSubmit={handleJoin} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  aria-label="Newsletter email"
                  className="input-dark"
                  style={{ minWidth: 0, padding: '10px 12px', fontSize: 13 }}
                />
                <button type="submit" className="btn btn-sm">
                  Join
                </button>
              </form>
            )}
          </div>

          {Object.entries(FOOTER_COLS).map(([heading, links]) => (
            <div className="footer-col" key={heading}>
              <h4>{heading}</h4>
              <ul>
                {links.map((item) => (
                  <li key={item.label}>
                    <button type="button" onClick={() => onNavigate(item.page)}>
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Next Innovations Company. All rights reserved.</span>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <span>30-Day Money-Back Guarantee</span>
            <span>•</span>
            <span>99.99% Uptime SLA</span>
            <span>•</span>
            <span>24/7 Live Engineering</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
