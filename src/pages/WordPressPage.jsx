import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'

const WP_PLANS = [
  { name: 'WP Launch', price: 4.49, sites: '1 WordPress Site', visits: '25,000 Visits/mo', features: ['LiteSpeed Enterprise Cache', 'Auto Core & Plugin Updates', 'Free SSL + Daily Backups'] },
  { name: 'WP Growth', price: 8.99, sites: '5 WordPress Sites', visits: '150,000 Visits/mo', popular: true, features: ['1-Click Staging Sandbox', 'Redis Object Cache', 'WooCommerce Optimized', 'Malware Auto-Cleanup'] },
  { name: 'WP Agency', price: 19.99, sites: '30 WordPress Sites', visits: '500,000+ Visits/mo', features: ['White-Label Client Access', 'Dedicated PHP Workers', 'WP-CLI & Git Push', 'Priority VIP Engineers'] },
]

export default function WordPressPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice } = useStore()
  const [stagingActive, setStagingActive] = useState(false)

  useGsapPageAnimations(scopeRef, ['wordpress'])

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="WordPress"
        badge="⚡ LiteSpeed Managed WordPress"
        title="WordPress tuned for"
        highlight="sub-second loads"
        subtitle="One-click installation, LiteSpeed Cache, automated core security patches, and instant staging sandboxes for agencies and WooCommerce."
        onNavigate={onNavigate}
      />

      <section id="wp-plans" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Managed WordPress</span>
            <h2>Choose Your WordPress Engine</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {WP_PLANS.map((p) => (
              <div key={p.name} className={`card gsap-item ${p.popular ? 'featured' : ''}`}>
                {p.popular && <span className="card-badge">Recommended</span>}
                <h3>{p.name}</h3>
                <div style={{ fontSize: 13, color: '#ff6a1a', fontWeight: 600 }}>{p.sites} • {p.visits}</div>
                <div className="price-figure">{formatPrice(p.price)}</div>
                <div className="price-sub">/month</div>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => addToCart({ id: `wp-${p.name}`, name: p.name, price: p.price, cycle: 'Yearly' })}
                >
                  Launch WordPress
                </button>
                <ul className="feature-list">
                  {p.features.map((f) => (
                    <li key={f}><span className="check-icon">✓</span><span>{f}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="wp-features" className="section section-white">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Performance Stack</span>
            <h2>Built for WooCommerce &amp; Agencies</h2>
          </div>
          <div className="grid-auto gsap-stagger-group">
            {[
              ['⚡', 'LiteSpeed + QUIC.cloud', 'HTTP/3 edge caching delivers up to 5x faster Time to First Byte.'],
              ['🛒', 'WooCommerce Ready', 'Dedicated PHP workers prevent checkout slowdowns during flash sales.'],
              ['🛡️', 'Virtual Patching WAF', 'Blocks vulnerable plugin exploits before official updates arrive.'],
              ['🔄', 'Smart Auto-Rollbacks', 'Automatic snapshot before every plugin update so nothing breaks live.'],
            ].map(([ico, t, d]) => (
              <div className="card gsap-item" key={t}>
                <div style={{ fontSize: 30, marginBottom: 10 }}>{ico}</div>
                <h3 style={{ fontSize: 18, marginBottom: 6 }}>{t}</h3>
                <p style={{ color: '#4b5563', fontSize: 14 }}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="wp-staging" className="section">
        <div className="container">
          <div className="card featured gsap-reveal" style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
            <div style={{ flex: '1 1 360px' }}>
              <span className="nav-badge">1-Click Sandbox</span>
              <h3 style={{ fontSize: 24, margin: '10px 0 8px' }}>Interactive Staging Simulator</h3>
              <p style={{ color: '#9aa0ae', fontSize: 14 }}>
                Clone your live WordPress site to <code style={{ color: '#ff6a1a' }}>staging.yoursite.com</code> in one click, test plugins, and push changes back safely.
              </p>
            </div>
            <div>
              <button className="btn" onClick={() => setStagingActive((s) => !s)}>
                {stagingActive ? '✓ Staging Active (Push to Live)' : 'Create Staging Clone'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="wordpress" pageLabel="WordPress" id="wp-saved" />
    </div>
  )
}
