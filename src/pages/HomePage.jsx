import { useEffect, useRef, useState } from 'react'
import GlobalNetworkGlobe from '../components/GlobalNetworkGlobe'
import HostingPlanCard from '../components/HostingPlanCard'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import {
  BENEFITS,
  COMPARISON_ROWS,
  DATACENTERS,
  DEALS,
  FAQS,
  GUIDES,
  HELP_STAGES,
  HOSTING_TYPES,
  SIMPLE_PLANS,
  TESTIMONIALS,
  TLD_LIST,
} from '../data/siteData'

const GLOBE_HUBS = DATACENTERS.map((dc) => ({
  id: dc.id,
  code: dc.code,
  city: dc.city,
  lat: dc.lat,
  lon: dc.lon,
  basePing: dc.basePing,
}))

export default function HomePage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice, toggleWatchlist, watchlist } = useStore()

  const [query, setQuery] = useState('nextidea')
  const [sortCheap, setSortCheap] = useState(false)
  const [selectedType, setSelectedType] = useState('Shared Hosting')
  const [slide, setSlide] = useState(0)
  const [openFaq, setOpenFaq] = useState(-1)
  const [selectedDc, setSelectedDc] = useState('nyc')
  const [pingTest, setPingTest] = useState({})
  const [pingPulse, setPingPulse] = useState(0)
  const [showMorePlans, setShowMorePlans] = useState(false)

  useGsapPageAnimations(scopeRef, ['home'])

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % TESTIMONIALS.length), 4500)
    return () => clearInterval(t)
  }, [])

  const cleanDomain = (query.trim().toLowerCase().split('.')[0] || 'mybrand').replace(/[^a-z0-9-]/g, '')
  const rows = sortCheap ? [...TLD_LIST].sort((a, b) => a.register - b.register) : TLD_LIST
  const runPingTest = () => {
    const next = {}
    DATACENTERS.forEach((dc) => {
      next[dc.id] = dc.basePing + Math.floor(Math.random() * 7)
    })
    setPingTest(next)
    setPingPulse((n) => n + 1)
  }

  return (
    <div ref={scopeRef}>
      {/* ==================== HERO ==================== */}
      <section className="hero-section home-hero-section" id="top">
        <div className="home-hero-background" aria-hidden="true">
          <img src="/home-hero.png" alt="" />
        </div>
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow gsap-hero">
              <span>⚡</span>
              <span>NVMe Gen4 Cloud • 30-Day Free Trial</span>
            </div>
            <h1 className="hero-title gsap-hero">
              Fast, dependable hosting for your <span>next idea</span>
            </h1>
            <p className="hero-sub gsap-hero">
              Affordable plans for beginners, businesses and growing websites — engineered with dedicated NVMe
              storage and supported by 24/7 live cloud engineers.
            </p>
            <ul className="hero-checklist gsap-hero">
              {['Setup in minutes', 'Round-the-clock support', 'Steady performance', 'Works with WordPress'].map((x) => (
                <li key={x}>
                  <span className="check-icon">✓</span>
                  <span>{x}</span>
                </li>
              ))}
            </ul>
            <div className="hero-cta-row gsap-hero">
              <button
                className="btn"
                onClick={() => document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' })}
              >
                View Plans
              </button>
              <button className="btn btn-white" onClick={() => onNavigate('hosting', 'hosting-wizard')}>
                Help Me Choose
              </button>
              <button className="btn btn-outline" onClick={() => onNavigate('domains')}>
                Search Domains
              </button>
            </div>

            <div className="hero-metrics gsap-hero">
              <div className="metric-box">
                <strong data-count="99.99" data-suffix="%">99.99%</strong>
                <small>Uptime SLA</small>
              </div>
              <div className="metric-box">
                <strong data-count="12" data-suffix="ms">12ms</strong>
                <small>Edge TTFB</small>
              </div>
              <div className="metric-box">
                <strong data-count="45000" data-suffix="+">45,000+</strong>
                <small>Active Sites</small>
              </div>
              <div className="metric-box">
                <strong data-count="6" data-suffix=" Hubs">6 Hubs</strong>
                <small>Global Regions</small>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ==================== DOMAIN FINDER (FROM HOME DATA) ==================== */}
      <section id="domains-section" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Domain Registration</span>
            <h2>Find your domain</h2>
            <p>Type a name to preview availability, promo pricing, and instant registration across extensions.</p>
          </div>

          <div className="search-bar gsap-reveal">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find your new domain name (e.g. mybrand)"
              aria-label="Domain name"
            />
            <button className="btn btn-outline" type="button" onClick={() => setSortCheap((v) => !v)}>
              {sortCheap ? 'Popular First' : 'Cheapest First'}
            </button>
            <button className="btn" type="button" onClick={() => onNavigate('domains')}>
              Full Domain Studio →
            </button>
          </div>

          <div className="domain-result-grid domain-scroll-flow">
            <span className="domain-center-line" aria-hidden="true" />
            {rows.slice(0, 8).map((row, index) => {
              const full = `${cleanDomain}${row.tld}`
              const isTaken = cleanDomain === 'google' && row.tld === '.com'
              const inWatch = watchlist.includes(full)
              return (
                <article
                  className={`domain-result-card domain-card-from-${index % 2 === 0 ? 'left' : 'right'}`}
                  key={row.tld}
                >
                  <div className="domain-result-head">
                    <h3 className="domain-result-name">{full}</h3>
                    <span className={isTaken ? 'tag-taken' : 'tag-avail'}>
                      {isTaken ? 'Registered' : 'Available'}
                    </span>
                  </div>
                  <div className="domain-result-pricing">
                    <div>
                      <span className="domain-price-label">Register</span>
                      <div>
                        <b className="domain-register-price">{formatPrice(row.register)}</b>
                        <span className="tag-sale">{row.badge}</span>
                      </div>
                    </div>
                    <div>
                      <span className="domain-price-label">Renew</span>
                      <strong>{formatPrice(row.renew)}/yr</strong>
                    </div>
                  </div>
                  <div className="domain-result-actions">
                    <button
                      className="btn btn-sm"
                      disabled={isTaken}
                      onClick={() =>
                        addToCart({
                          id: `dom-${full}`,
                          name: `Domain: ${full}`,
                          price: row.register,
                          cycle: '1 Year + Free WHOIS Privacy',
                        })
                      }
                    >
                      Add to Cart
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleWatchlist(full)}>
                      {inWatch ? '★ Saved' : '☆ Save'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ==================== PICK YOUR KIND OF HOSTING (CONTRAST WHITE SECTION) ==================== */}
      <section id="types-section" className="section section-white">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Hosting Architecture</span>
            <h2>Pick your kind of hosting</h2>
            <p>Switch seamlessly between Shared, WordPress, VPS, and Dedicated infrastructure as you scale.</p>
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

          <div className="card gsap-reveal" key={selectedType} style={{ maxWidth: 940, margin: '0 auto' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
              <div style={{ flex: '1 1 360px' }}>
                <span className="nav-badge" style={{ marginBottom: 10, display: 'inline-block' }}>
                  {selectedType}
                </span>
                <h3 style={{ fontSize: 26, marginBottom: 8 }}>{HOSTING_TYPES[selectedType].title}</h3>
                <p style={{ color: '#4b5563', marginBottom: 14 }}>{HOSTING_TYPES[selectedType].desc}</p>
                <ul className="feature-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
                  {HOSTING_TYPES[selectedType].specs.map((sp) => (
                    <li key={sp}>
                      <span className="check-icon">✓</span>
                      <span>{sp}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  background: '#0b0c10',
                  color: '#fff',
                  borderRadius: 16,
                  padding: '24px 28px',
                  minWidth: 240,
                  textAlign: 'center',
                  border: '1px solid #2b2e3c',
                }}
              >
                <div style={{ fontSize: 12, color: '#9aa0ae', textTransform: 'uppercase' }}>Starting at</div>
                <div className="price-figure" style={{ color: '#ff6a1a' }}>
                  {formatPrice(HOSTING_TYPES[selectedType].price)}
                </div>
                <div style={{ fontSize: 13, color: '#9aa0ae', marginBottom: 16 }}>/month</div>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() =>
                    addToCart({
                      id: `type-${selectedType}`,
                      name: selectedType,
                      price: HOSTING_TYPES[selectedType].price,
                      cycle: 'Monthly Starter',
                    })
                  }
                >
                  Deploy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SIMPLE PLANS ==================== */}
      <section id="plans-section" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Transparent Pricing</span>
            <h2>Simple plans</h2>
            <p>Choose a plan, set its billing period, and start with a 30-day free trial.</p>
          </div>

          <div className="grid-3 hosting-plan-grid gsap-stagger-group">
            {SIMPLE_PLANS.slice(0, showMorePlans ? SIMPLE_PLANS.length : 3).map((plan) => (
              <HostingPlanCard
                key={plan.id}
                plan={plan}
                formatPrice={formatPrice}
                onAddToCart={addToCart}
                cartIdPrefix="plan"
                actionLabel="Add Plan to Cart"
                badgeLabel={plan.popular ? 'Most Popular' : ''}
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

      {/* ==================== GLOBAL DATACENTERS & THREE.JS GLOBE ==================== */}
      <section id="datacenters-section" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Global Edge Infrastructure</span>
            <h2>6 Tier-4 Datacenters Worldwide</h2>
            <p>Pick the region closest to your visitors and test live simulated network latency.</p>
          </div>

          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div className="three-stage gng-stage-home gsap-reveal">
              <GlobalNetworkGlobe
                hubs={GLOBE_HUBS}
                activeHubId={selectedDc}
                onSelectHub={setSelectedDc}
                pulseSignal={pingPulse}
                latencyById={pingTest}
              />
              <div className="three-hud-top">
                <span className="hud-pill orange">ANYCAST DNS</span>
                <span className="hud-pill">10 Gbps Backbone</span>
              </div>
              <div className="three-hud">
                <span>Selected: <b style={{ color: '#ff6a1a' }}>{DATACENTERS.find((d) => d.id === selectedDc)?.city}</b></span>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ pointerEvents: 'auto' }}
                  onClick={runPingTest}
                >
                  Run Ping Test
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }} className="gsap-stagger-group">
              {DATACENTERS.map((dc) => {
                const ms = pingTest[dc.id] || dc.basePing
                return (
                  <button
                    type="button"
                    key={dc.id}
                    onClick={() => setSelectedDc(dc.id)}
                    className={`dc-card gsap-item ${selectedDc === dc.id ? 'selected' : ''}`}
                    style={{ textAlign: 'left' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                      <strong style={{ fontSize: 14, color: '#fff' }}>{dc.city}</strong>
                      <span className="mono" style={{ color: '#ff6a1a', fontSize: 12.5 }}>
                        {ms}ms
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: '#9aa0ae' }}>
                      {dc.region} • {dc.tier}
                    </span>
                    <div className="ping-bar-track">
                      <div className="ping-bar-fill" style={{ width: `${Math.max(25, 100 - ms * 1.4)}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== EVERYTHING YOU NEED & DEALS ==================== */}
      <section id="benefits-section" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Core Advantages</span>
            <h2>Everything you need</h2>
            <p>Built from the ground up for reliability, speed, and crystal-clear billing.</p>
          </div>
          <div className="grid-auto advantage-grid advantage-scroll">
            {BENEFITS.map((b) => (
              <div className="card advantage-card" key={b.title}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>{b.icon}</div>
                <h3 style={{ fontSize: 19, marginBottom: 6 }}>{b.title}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 14 }}>{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="deals-section" className="section section-grey">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Special Promotions</span>
            <h2>Grab a deal</h2>
            <p>Ways to save today on domains, hosting bundles, and migrations.</p>
          </div>
          <div className="deals-flow">
            <span className="deals-center-line" aria-hidden="true" />
            {DEALS.map((d, index) => (
              <div className={`card deal-card ${index % 2 === 0 ? 'deal-from-left' : 'deal-from-right'}`} key={d.title}>
                <span className="nav-badge" style={{ marginBottom: 12, display: 'inline-block' }}>
                  CODE: {d.code}
                </span>
                <h3 style={{ fontSize: 20, marginBottom: 8 }}>{d.title}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 14, marginBottom: 16 }}>{d.desc}</p>
                <button className="btn btn-outline btn-sm" onClick={() => onNavigate('marketing')}>
                  Explore Deals →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== SWITCHING IS EASY (COMPARISON) ==================== */}
      <section id="compare-section" className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Transparent Comparison</span>
            <h2>Switching is easy</h2>
            <p>Compare our NVMe hosting prices with typical legacy providers.</p>
          </div>
          <div className="table-wrap comparison-table gsap-reveal">
            <table className="host-table">
              <thead>
                <tr>
                  <th>Plan Tier</th>
                  <th>Storage &amp; Stack</th>
                  <th>Uptime SLA</th>
                  <th>Our Price</th>
                  <th>Typical Elsewhere</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((r) => (
                  <tr className="gsap-scroll-item" key={r.plan}>
                    <td>
                      <strong style={{ color: '#fff' }}>{r.plan}</strong>
                    </td>
                    <td>{r.storage}</td>
                    <td>
                      <span className="tag-avail">{r.uptime}</span>
                    </td>
                    <td>
                      <strong style={{ color: '#ff6a1a' }}>{formatPrice(r.ours)}/mo</strong>
                    </td>
                    <td style={{ textDecoration: 'line-through', color: '#6f7585' }}>{formatPrice(r.typical)}/mo</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ==================== HELP AT EVERY STAGE + TESTIMONIALS ==================== */}
      <section className="section section-white">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">End-to-End Lifecycle</span>
            <h2>Help at every stage</h2>
          </div>
          <div className="grid-3 stage-grid">
            {HELP_STAGES.map((h, index) => (
              <div
                className={`card stage-card ${index % 2 === 0 ? 'stage-from-left' : 'stage-from-right'}`}
                key={h.title}
              >
                <div style={{ fontSize: 34, marginBottom: 12 }}>{h.icon}</div>
                <h3 style={{ fontSize: 19, marginBottom: 6 }}>{h.title}</h3>
                <p style={{ color: '#4b5563', fontSize: 14 }}>{h.desc}</p>
              </div>
            ))}
          </div>

          <div
            className="card gsap-reveal"
            style={{
              maxWidth: 780,
              margin: '44px auto 0',
              textAlign: 'center',
              background: '#0b0c10',
              color: '#fff',
              border: '1px solid #ff6a1a',
            }}
          >
            <div style={{ color: '#ff6a1a', fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
              ★★★★★ {TESTIMONIALS[slide].rating} CUSTOMER RATING
            </div>
            <h3 style={{ fontSize: 22, lineHeight: 1.4, marginBottom: 10 }}>“{TESTIMONIALS[slide].quote}”</h3>
            <p style={{ color: '#9aa0ae', fontSize: 14 }}>{TESTIMONIALS[slide].author}</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
              {TESTIMONIALS.map((_, i) => (
                <button
                  key={i}
                  aria-label={`Review ${i + 1}`}
                  onClick={() => setSlide(i)}
                  style={{
                    width: i === slide ? 28 : 10,
                    height: 10,
                    borderRadius: 99,
                    border: 0,
                    background: i === slide ? '#ff6a1a' : '#3e4254',
                    transition: 'all 0.25s',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== RELATED GUIDES & FAQ ==================== */}
      <section className="section">
        <div className="container">
          <div className="section-head gsap-reveal">
            <span className="section-kicker">Resources</span>
            <h2>Related guides</h2>
          </div>
          <div className="grid-3 gsap-stagger-group" style={{ marginBottom: 56 }}>
            {GUIDES.map((g) => (
              <div className="card gsap-item" key={g.title}>
                <span className="hud-pill orange" style={{ marginBottom: 12, display: 'inline-block' }}>
                  {g.readTime}
                </span>
                <h3 style={{ fontSize: 19, marginBottom: 8 }}>{g.title}</h3>
                <p style={{ color: '#9aa0ae', fontSize: 14, marginBottom: 16 }}>{g.desc}</p>
                <button className="btn btn-outline btn-sm" onClick={() => onNavigate('help', 'help-guides')}>
                  Read Guide →
                </button>
              </div>
            ))}
          </div>

          <div className="section-head gsap-reveal">
            <span className="section-kicker">Answers</span>
            <h2>Frequently asked questions</h2>
          </div>
          <div className="faq-list gsap-reveal">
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
        </div>
      </section>

      <PageDataSaver pageId="home" pageLabel="Home" id="home-saved" />
    </div>
  )
}
