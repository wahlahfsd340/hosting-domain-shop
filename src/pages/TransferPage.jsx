import { useRef, useState } from 'react'
import ThreeGlobeCanvas from '../components/ThreeGlobeCanvas'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { COMPARISON_ROWS } from '../data/siteData'

export default function TransferPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { formatPrice, addPageRecord, notify } = useStore()
  const [domain, setDomain] = useState('')
  const [currentHost, setCurrentHost] = useState('')
  const [epp, setEpp] = useState('')

  useGsapPageAnimations(scopeRef, ['transfer'])

  const submitMigration = (e) => {
    e.preventDefault()
    if (!domain.trim()) return
    addPageRecord('transfer', {
      title: `Transfer: ${domain}`,
      category: currentHost || 'Migration',
      content: `EPP/Auth: ${epp ? 'Provided' : 'Site-only'} • Zero-downtime queue requested`,
    })
    setDomain('')
    setCurrentHost('')
    setEpp('')
    notify('Migration request queued in your Transfer workspace!')
  }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Transfer to Us"
        badge="🚚 Zero-Downtime Migration"
        title="Move your site & domains"
        highlight="for free"
        subtitle="Switch from legacy hosts with zero downtime. Our engineers handle full cPanel, WordPress, database, and email transfers."
        onNavigate={onNavigate}
      />

      <section id="transfer-wizard" className="section">
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div className="card featured gsap-reveal" id="transfer-epp">
              <span className="nav-badge">FREE EXPERT SERVICE</span>
              <h3 style={{ fontSize: 24, margin: '10px 0 8px' }}>Request Free Migration / Domain Transfer</h3>
              <p style={{ color: '#9aa0ae', fontSize: 14, marginBottom: 16 }}>
                Submit your domain and current host details below. Your request is saved instantly to your migration queue.
              </p>
              <form onSubmit={submitMigration} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input
                  className="input-dark"
                  required
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="Domain to move (e.g. myshop.com)"
                />
                <input
                  className="input-dark"
                  value={currentHost}
                  onChange={(e) => setCurrentHost(e.target.value)}
                  placeholder="Current host (e.g. GoDaddy, Bluehost, Hostinger)"
                />
                <input
                  className="input-dark"
                  value={epp}
                  onChange={(e) => setEpp(e.target.value)}
                  placeholder="EPP / Auth code (optional for domain transfer)"
                />
                <button type="submit" className="btn">
                  Queue Free Migration
                </button>
              </form>
            </div>

            <div className="three-stage gsap-reveal" style={{ height: 360 }}>
              <ThreeGlobeCanvas />
              <div className="three-hud-top">
                <span className="hud-pill orange">ZERO DOWNTIME</span>
              </div>
              <div className="three-hud">
                <span>Average migration completed in 45 mins</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="transfer-compare" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Savings Breakdown</span>
            <h2>Why Teams Switch to Next Innovations</h2>
          </div>
          <div className="table-wrap gsap-reveal">
            <table className="host-table">
              <thead>
                <tr>
                  <th>Plan Tier</th>
                  <th>Infrastructure</th>
                  <th>Next Innovations</th>
                  <th>Typical Host</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((r) => (
                  <tr key={r.plan}>
                    <td><strong style={{ color: '#fff' }}>{r.plan}</strong></td>
                    <td>{r.storage}</td>
                    <td><strong style={{ color: '#ff6a1a' }}>{formatPrice(r.ours)}/mo</strong></td>
                    <td style={{ textDecoration: 'line-through', color: '#6f7585' }}>{formatPrice(r.typical)}/mo</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="transfer" pageLabel="Transfer to Us" id="transfer-saved" />
    </div>
  )
}
