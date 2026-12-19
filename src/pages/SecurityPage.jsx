import { useRef } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'

const SECURITY_PRODUCTS = [
  { id: 'ssl-dv', name: 'PositiveSSL / AutoSSL', price: 0, desc: 'Automated domain-validated TLS 1.3 encryption included free.', badge: 'FREE' },
  { id: 'ssl-wild', name: 'Wildcard SSL Pro', price: 4.99, desc: 'Secure unlimited subdomains (*.yourdomain.com) with $250k warranty.', badge: 'POPULAR' },
  { id: 'waf-ddos', name: 'Anycast WAF + DDoS Shield', price: 6.99, desc: 'Layer 7 firewall, bot mitigation & 10 Tbps DDoS absorption.', badge: 'SHIELD' },
  { id: 'backup-30', name: 'Immutable Cloud Backups', price: 2.49, desc: 'Off-site encrypted snapshots every 24h with 1-click file restore.', badge: 'DAILY' },
]

export default function SecurityPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice } = useStore()

  useGsapPageAnimations(scopeRef, ['security'])

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Security"
        badge="🛡️ Zero-Trust Infrastructure"
        title="Enterprise security for"
        highlight="every domain & server"
        subtitle="Always-on Anycast DDoS mitigation, TLS 1.3 SSL certificates, malware scanning, and immutable off-site backups."
        onNavigate={onNavigate}
      />

      <section id="security-ssl" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Defense Layers</span>
            <h2>SSL, Firewall &amp; Backup Modules</h2>
          </div>

          <div id="security-waf" className="grid-auto gsap-stagger-group">
            {SECURITY_PRODUCTS.map((p) => (
              <div key={p.id} className="card gsap-item">
                <span className="nav-badge" style={{ marginBottom: 10, display: 'inline-block' }}>{p.badge}</span>
                <h3 style={{ fontSize: 19, marginBottom: 6 }}>{p.name}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 13.5, marginBottom: 14 }}>{p.desc}</p>
                <div className="price-figure" style={{ color: '#ff6a1a' }}>
                  {p.price === 0 ? 'FREE' : formatPrice(p.price)}
                </div>
                <div className="price-sub">{p.price === 0 ? 'Included with all plans' : '/month'}</div>
                <button
                  className="btn btn-sm"
                  style={{ width: '100%' }}
                  onClick={() => addToCart({ id: p.id, name: p.name, price: p.price, cycle: 'Monthly' })}
                >
                  {p.price === 0 ? 'Enable AutoSSL' : 'Add Protection'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="security-backups" className="section section-white">
        <div className="container">
          <div className="card gsap-reveal" style={{ maxWidth: 920, margin: '0 auto' }}>
            <span className="section-kicker">Disaster Recovery</span>
            <h3 style={{ fontSize: 24, marginBottom: 10 }}>30-Day Off-Site Snapshot Guarantee</h3>
            <p style={{ color: '#4b5563', fontSize: 15 }}>
              Every Business and Pro plan creates encrypted snapshots stored on an isolated storage cluster in a separate facility—protecting your site against accidental edits, ransomware, or bad plugin updates.
            </p>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="security" pageLabel="Security" id="security-saved" />
    </div>
  )
}
