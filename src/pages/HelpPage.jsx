import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { DATACENTERS, FAQS, GUIDES } from '../data/siteData'

export default function HelpPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addPageRecord, notify } = useStore()
  const [openFaq, setOpenFaq] = useState(-1)
  const [subject, setSubject] = useState('')
  const [details, setDetails] = useState('')

  useGsapPageAnimations(scopeRef, ['help'])

  const submitTicket = (e) => {
    e.preventDefault()
    if (!subject.trim() || !details.trim()) return
    addPageRecord('help', {
      title: `Ticket: ${subject}`,
      category: 'Support Ticket',
      content: details,
    })
    setSubject('')
    setDetails('')
    notify('Support ticket logged and saved!')
  }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Help Center"
        badge="💬 24/7 Cloud Engineering Desk"
        title="Guides, live status &"
        highlight="expert support"
        subtitle="Browse knowledgebase tutorials, check real-time datacenter health across 6 global regions, or open a support ticket."
        onNavigate={onNavigate}
      />

      <section id="help-guides" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Documentation</span>
            <h2>Hosting &amp; Domain Guides</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {GUIDES.map((g) => (
              <div key={g.title} className="card gsap-item">
                <span className="hud-pill orange" style={{ marginBottom: 10, display: 'inline-block' }}>{g.readTime}</span>
                <h3 style={{ fontSize: 19, marginBottom: 8 }}>{g.title}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 14 }}>{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="help-status" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">System Telemetry</span>
            <h2>Live Datacenter Status</h2>
          </div>
          <div className="grid-3 gsap-stagger-group">
            {DATACENTERS.map((dc) => (
              <div key={dc.id} className="dc-card gsap-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{dc.city}</strong>
                  <span className="tag-avail">Operational</span>
                </div>
                <span style={{ fontSize: 12.5, color: '#9aa0ae' }}>{dc.tier} • Uptime {dc.uptime}</span>
                <span className="mono" style={{ color: '#ff6a1a', fontSize: 13 }}>Ping: {dc.basePing}ms</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="help-faq" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">FAQ</span>
            <h2>Frequently Asked Questions</h2>
          </div>
          <div className="faq-list gsap-reveal" style={{ marginBottom: 48 }}>
            {FAQS.map((f, idx) => (
              <div
                key={f.q}
                className={`faq-item ${openFaq === idx ? 'open' : ''}`}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setOpenFaq(idx)
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === 'mouse') setOpenFaq(-1)
                }}
              >
                <button
                  className="faq-trigger"
                  aria-expanded={openFaq === idx}
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                >
                  <span>{f.q}</span>
                  <span style={{ color: '#ff6a1a' }}>{openFaq === idx ? '−' : '+'}</span>
                </button>
                <div className="faq-body">
                  <p>{f.a}</p>
                </div>
              </div>
            ))}
          </div>

          <div id="help-ticket" className="card featured gsap-reveal" style={{ maxWidth: 760, margin: '0 auto' }}>
            <h3 style={{ fontSize: 22, marginBottom: 8 }}>Open a 24/7 Support Ticket</h3>
            <form onSubmit={submitTicket} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                className="input-dark"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g. DNS propagation or PHP version)"
              />
              <textarea
                className="input-dark"
                rows={3}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe your request..."
              />
              <button type="submit" className="btn">Submit Ticket</button>
            </form>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="help" pageLabel="Help Center" id="help-saved" />
    </div>
  )
}
