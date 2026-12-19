import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import HostingPlanCard from '../components/HostingPlanCard'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { HOSTING_TYPES, SIMPLE_PLANS } from '../data/siteData'

export default function HostingPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice } = useStore()
  const [selectedType, setSelectedType] = useState('Shared Hosting')
  const [sitesNeeded, setSitesNeeded] = useState('1-3')
  const [traffic, setTraffic] = useState('Medium')
  const [rootAccess, setRootAccess] = useState(false)
  const [showMorePlans, setShowMorePlans] = useState(false)

  useGsapPageAnimations(scopeRef, ['hosting'])

  const recommended = rootAccess
    ? { name: 'VPS Cloud KVM 4GB', price: 8.99, reason: 'Dedicated vCPU and full root SSH access requested.' }
    : sitesNeeded === 'Unlimited' || traffic === 'High'
    ? { name: 'Pro Cloud Plan', price: 11.99, reason: 'Best for high traffic, unlimited sites & priority support.' }
    : sitesNeeded === '4-20'
    ? { name: 'Business Plan', price: 5.99, reason: 'Unmetered NVMe SSD & unlimited sites with daily backups.' }
    : { name: 'Starter Plan', price: 2.99, reason: 'Ideal entry point for 1–3 websites with 20 GB NVMe.' }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Hosting"
        badge="🚀 NVMe Cloud & Bare Metal"
        title="High-velocity hosting"
        highlight="built to scale"
        subtitle="Choose from Shared NVMe, Managed WordPress, KVM VPS, or Dedicated Bare Metal servers with 99.99% uptime SLA."
        onNavigate={onNavigate}
      />

      <section id="hosting-types" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Server Tiers</span>
            <h2>Compare Hosting Architectures</h2>
          </div>

          <div className="pill-tabs gsap-reveal">
            {Object.keys(HOSTING_TYPES).map((k) => (
              <button
                key={k}
                type="button"
                className={`pill-tab ${k === selectedType ? 'active' : ''}`}
                onClick={() => setSelectedType(k)}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="card featured gsap-reveal" key={selectedType} style={{ maxWidth: 940, margin: '0 auto' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
              <div style={{ flex: '1 1 380px' }}>
                <h3 style={{ fontSize: 26, marginBottom: 8 }}>{HOSTING_TYPES[selectedType].title}</h3>
                <p style={{ color: '#9aa0ae', marginBottom: 16 }}>{HOSTING_TYPES[selectedType].desc}</p>
                <ul className="feature-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
                  {HOSTING_TYPES[selectedType].specs.map((s) => (
                    <li key={s}>
                      <span className="check-icon">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div style={{ textAlign: 'center', minWidth: 210 }}>
                <div className="price-figure" style={{ color: '#ff6a1a' }}>
                  {formatPrice(HOSTING_TYPES[selectedType].price)}
                </div>
                <div className="price-sub">/month</div>
                <button
                  className="btn"
                  onClick={() =>
                    addToCart({
                      id: `host-${selectedType}`,
                      name: selectedType,
                      price: HOSTING_TYPES[selectedType].price,
                      cycle: 'Monthly',
                    })
                  }
                >
                  Select {selectedType}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="hosting-plans" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Plans</span>
            <h2>Shared &amp; Cloud Hosting Packages</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {SIMPLE_PLANS.slice(0, showMorePlans ? SIMPLE_PLANS.length : 3).map((plan) => (
              <HostingPlanCard
                key={plan.id}
                plan={plan}
                formatPrice={formatPrice}
                onAddToCart={addToCart}
                cartIdPrefix="hosting"
                actionLabel={`Order ${plan.name}`}
                badgeLabel={plan.popular ? 'Best Value' : ''}
              />
            ))}
          </div>
          {SIMPLE_PLANS.length > 3 && (
            <div className="plans-expand-row">
              <button
                type="button"
                className="btn btn-outline"
                aria-expanded={showMorePlans}
                onClick={() => setShowMorePlans((value) => !value)}
              >
                {showMorePlans ? 'Show Less ↑' : 'See More Plans ↓'}
              </button>
            </div>
          )}
        </div>
      </section>

      <section id="hosting-wizard" className="section section-white">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Interactive Configurator</span>
            <h2>Help Me Choose the Right Server</h2>
            <p>Answer 3 quick questions to get an instant hardware recommendation.</p>
          </div>

          <div className="card gsap-reveal" style={{ maxWidth: 900, margin: '0 auto' }}>
            <div className="grid-2" style={{ alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <strong style={{ display: 'block', marginBottom: 8 }}>1. How many websites?</strong>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['1-3', '4-20', 'Unlimited'].map((v) => (
                      <button
                        key={v}
                        className={`pill-tab ${sitesNeeded === v ? 'active' : ''}`}
                        onClick={() => setSitesNeeded(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <strong style={{ display: 'block', marginBottom: 8 }}>2. Expected monthly visitors?</strong>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['Starter (<10k)', 'Medium (10k-100k)', 'High (100k+)'].map((v) => {
                      const key = v.split(' ')[0]
                      return (
                        <button
                          key={v}
                          className={`pill-tab ${traffic === key ? 'active' : ''}`}
                          onClick={() => setTraffic(key)}
                        >
                          {v}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={rootAccess}
                    onChange={() => setRootAccess((r) => !r)}
                    style={{ accentColor: '#ff6a1a' }}
                  />
                  <span>Need full root SSH / Docker / isolated KVM?</span>
                </label>
              </div>

              <div style={{ background: '#0b0c10', color: '#fff', borderRadius: 16, padding: 24 }}>
                <span className="nav-badge">Recommended Match</span>
                <h3 style={{ fontSize: 24, marginTop: 10 }}>{recommended.name}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 13.5, margin: '8px 0 14px' }}>{recommended.reason}</p>
                <div className="price-figure" style={{ color: '#ff6a1a' }}>
                  {formatPrice(recommended.price)}
                </div>
                <div className="price-sub">/month</div>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() =>
                    addToCart({
                      id: `rec-${recommended.name}`,
                      name: recommended.name,
                      price: recommended.price,
                      cycle: 'Monthly',
                    })
                  }
                >
                  Add Recommended Plan
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="hosting-specs" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Hardware Matrix</span>
            <h2>Technical Specifications</h2>
          </div>
          <div className="table-wrap gsap-reveal">
            <table className="host-table">
              <thead>
                <tr>
                  <th>Spec</th>
                  <th>Starter</th>
                  <th>Business</th>
                  <th>Pro Cloud</th>
                  <th>KVM VPS</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>NVMe Storage</td><td>20 GB</td><td>Unmetered</td><td>50 GB Cloud</td><td>80–320 GB</td></tr>
                <tr><td>CPU &amp; RAM</td><td>1 vCPU / 1 GB</td><td>2 vCPU / 2 GB</td><td>4 vCPU / 4 GB</td><td>4–16 vCPU Dedicated</td></tr>
                <tr><td>Backups</td><td>Weekly</td><td>Daily Cloud</td><td>Real-Time + Snapshots</td><td>Off-site Snapshots</td></tr>
                <tr><td>Control Panel</td><td>cPanel / DirectAdmin</td><td>cPanel / DirectAdmin</td><td>cPanel + Staging</td><td>Root SSH / CyberPanel</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="hosting" pageLabel="Hosting" id="hosting-saved" />
    </div>
  )
}
