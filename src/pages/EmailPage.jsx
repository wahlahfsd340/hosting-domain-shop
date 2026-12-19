import { useRef } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'

const EMAIL_PLANS = [
  { name: 'Starter Mail', price: 1.49, box: '10 GB Mailbox', features: ['you@yourdomain.com', 'Webmail + IMAP/SMTP', 'Anti-Spam & Antivirus', 'Calendar & Contacts'] },
  { name: 'Business Mail Pro', price: 3.49, box: '50 GB Mailbox', popular: true, features: ['Unlimited Aliases & Forwarding', 'SPF, DKIM & DMARC Wizard', 'Shared Team Folders', '99.99% Mail SLA'] },
  { name: 'Enterprise Suite', price: 6.99, box: '150 GB Archiving', features: ['10-Year Email Archiving', 'Priority Outbound Relay', 'Dedicated IP Reputation', '24/7 Migration Assistance'] },
]

export default function EmailPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice } = useStore()

  useGsapPageAnimations(scopeRef, ['email'])

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Email"
        badge="✉️ Encrypted Domain Email"
        title="Professional email matching"
        highlight="your domain"
        subtitle="Build instant customer trust with custom domain mailboxes protected by SPF, DKIM, DMARC, and AI anti-phishing filters."
        onNavigate={onNavigate}
      />

      <section id="email-plans" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Mail Hosting</span>
            <h2>Business Email Plans</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {EMAIL_PLANS.map((p) => (
              <div key={p.name} className={`card gsap-item ${p.popular ? 'featured' : ''}`}>
                {p.popular && <span className="card-badge">Best Seller</span>}
                <h3>{p.name}</h3>
                <div style={{ color: '#ff6a1a', fontSize: 13, fontWeight: 600 }}>{p.box}</div>
                <div className="price-figure">{formatPrice(p.price)}</div>
                <div className="price-sub">/mailbox/mo</div>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => addToCart({ id: `mail-${p.name}`, name: p.name, price: p.price, cycle: 'Monthly / Seat' })}
                >
                  Add Mailbox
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

      <section id="email-security" className="section section-white">
        <div className="container">
          <div className="grid-2">
            <div className="card gsap-reveal" id="email-migration">
              <span className="section-kicker">Zero Downtime</span>
              <h3 style={{ fontSize: 22, marginBottom: 8 }}>Free IMAP Email Migration</h3>
              <p style={{ color: '#4b5563', fontSize: 14.5 }}>
                Moving from Google Workspace, Zoho, or cPanel Webmail? Sync historical folders and attachments seamlessly without losing a single message.
              </p>
            </div>
            <div className="card gsap-reveal">
              <span className="section-kicker">Deliverability</span>
              <h3 style={{ fontSize: 22, marginBottom: 8 }}>1-Click SPF, DKIM &amp; DMARC</h3>
              <p style={{ color: '#4b5563', fontSize: 14.5 }}>
                Auto-configured DNS authentication records ensure your invoices and newsletters land in the primary inbox, never spam.
              </p>
            </div>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="email" pageLabel="Email" id="email-saved" />
    </div>
  )
}
