import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { DEALS } from '../data/siteData'

export default function MarketingPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice, setPromoCode, notify } = useStore()
  const [auditUrl, setAuditUrl] = useState('https://nextinnovations.com')
  const [auditScore, setAuditScore] = useState(null)

  useGsapPageAnimations(scopeRef, ['marketing'])

  const runSeoCheck = (e) => {
    e.preventDefault()
    setAuditScore({ url: auditUrl, speed: 98, seo: 95, ssl: 'TLS 1.3 Valid' })
  }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Marketing Tools"
        badge="📈 SEO, AI Builder & Deals"
        title="Launch & grow faster with"
        highlight="built-in marketing"
        subtitle="Audit Core Web Vitals, unlock bundle promo codes, and launch high-converting landing pages straight from your hosting suite."
        onNavigate={onNavigate}
      />

      <section id="marketing-tools" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Growth Suite</span>
            <h2>SEO Audit &amp; Conversion Tools</h2>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card featured gsap-reveal">
              <h3 style={{ fontSize: 22, marginBottom: 8 }}>Instant SEO &amp; Speed Checker</h3>
              <p style={{ color: '#9aa0ae', fontSize: 14, marginBottom: 14 }}>
                Preview how Next Innovations NVMe + HTTP/3 caching boosts your Google Lighthouse score.
              </p>
              <form onSubmit={runSeoCheck} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <input className="input-dark" value={auditUrl} onChange={(e) => setAuditUrl(e.target.value)} />
                <button className="btn btn-sm" type="submit">Scan</button>
              </form>
              {auditScore && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <div className="saved-entry"><small>Speed</small><strong style={{ color: '#ff6a1a' }}>{auditScore.speed}/100</strong></div>
                  <div className="saved-entry"><small>SEO</small><strong style={{ color: '#4ade80' }}>{auditScore.seo}/100</strong></div>
                  <div className="saved-entry"><small>Security</small><strong>{auditScore.ssl}</strong></div>
                </div>
              )}
            </div>

            <div className="card gsap-reveal" id="marketing-builder">
              <span className="nav-badge">NEW</span>
              <h3 style={{ fontSize: 22, margin: '10px 0 8px' }}>AI Website Launchpad Add-on</h3>
              <p style={{ color: '#9aa0ae', fontSize: 14, marginBottom: 16 }}>
                Generate responsive landing pages, meta descriptions, and analytics integration in minutes.
              </p>
              <div className="price-figure" style={{ color: '#ff6a1a' }}>{formatPrice(2.99)}</div>
              <div className="price-sub">/month add-on</div>
              <button
                className="btn"
                onClick={() => addToCart({ id: 'mkt-ai', name: 'AI Site Builder + SEO Suite', price: 2.99, cycle: 'Monthly' })}
              >
                Add Growth Suite
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="marketing-deals" className="section section-white">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Active Coupons</span>
            <h2>Exclusive Hosting Deals</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {DEALS.map((d) => (
              <div className="card gsap-item" key={d.title}>
                <span className="nav-badge" style={{ marginBottom: 10, display: 'inline-block' }}>CODE: {d.code}</span>
                <h3 style={{ fontSize: 20, marginBottom: 8 }}>{d.title}</h3>
                <p style={{ color: '#4b5563', fontSize: 14, marginBottom: 16 }}>{d.desc}</p>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setPromoCode(d.code)
                    notify(`Promo code ${d.code} applied to your cart!`)
                  }}
                >
                  Apply {d.code}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PageDataSaver pageId="marketing" pageLabel="Marketing Tools" id="marketing-saved" />
    </div>
  )
}
