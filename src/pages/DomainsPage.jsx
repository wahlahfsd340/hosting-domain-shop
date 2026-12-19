import { useRef, useState } from 'react'
import PageHero from '../components/PageHero'
import PageDataSaver from '../components/PageDataSaver'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import { useStore } from '../context/StoreContext'
import { TLD_LIST } from '../data/siteData'

export default function DomainsPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { addToCart, formatPrice, watchlist, toggleWatchlist } = useStore()
  const [search, setSearch] = useState('nextinnovations')
  const [cat, setCat] = useState('All')
  const [whoisInput, setWhoisInput] = useState('nextinnovations.com')
  const [whoisResult, setWhoisResult] = useState(null)

  useGsapPageAnimations(scopeRef, ['domains'])

  const clean = (search.trim().toLowerCase().split('.')[0] || 'yourbrand').replace(/[^a-z0-9-]/g, '')
  const filtered = cat === 'All' ? TLD_LIST : TLD_LIST.filter((t) => t.category === cat)

  const checkWhois = (e) => {
    e.preventDefault()
    if (!whoisInput.trim()) return
    const domain = whoisInput.trim().toLowerCase()
    setWhoisResult({
      domain,
      registrar: 'Next Innovations Registrar LLC',
      status: domain.includes('google') ? 'Registered (Protected)' : 'Available for Registration',
      dnssec: 'Supported (Signed)',
      nameservers: 'ns1.nextinnovations.net, ns2.nextinnovations.net',
    })
  }

  return (
    <div ref={scopeRef}>
      <PageHero
        pageName="Domains"
        badge="🔍 Instant Domain Studio"
        title="Claim your perfect"
        highlight="domain name"
        subtitle="Search 12+ popular, tech, and business extensions with free lifetime WHOIS privacy, DNSSEC, and instant DNS propagation."
        onNavigate={onNavigate}
      />

      <section id="domain-search" className="section">
        <div className="container">
          <div className="search-bar gsap-reveal">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your perfect domain name..."
              aria-label="Search domain name"
            />
            <button className="btn" type="button" onClick={() => document.getElementById('tld-pricing')?.scrollIntoView({ behavior: 'smooth' })}>
              Search Domains
            </button>
            {search && (
              <button className="btn btn-outline" type="button" onClick={() => setSearch('')}>
                Clear
              </button>
            )}
          </div>

          <div className="pill-tabs gsap-reveal">
            {['All', 'Popular', 'Tech', 'Business', 'Country'].map((c) => (
              <button
                key={c}
                type="button"
                className={`pill-tab ${cat === c ? 'active' : ''}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <p className="domain-preview-note gsap-reveal">
            Domain names below are previews. Availability is not verified until a registrar API is connected.
          </p>
          {filtered.length > 0 ? (
            <div id="tld-pricing" className="domain-card-grid domain-studio-flow">
              <span className="domain-center-line" aria-hidden="true" />
              {filtered.map((item, index) => {
                const full = `${clean}${item.tld}`
                const saved = watchlist.includes(full)
                return (
                  <article
                    className={`domain-extension-card domain-card-from-${index % 2 === 0 ? 'left' : 'right'}`}
                    key={item.tld}
                  >
                    <div className="domain-card-top">
                      <span className="domain-extension">{item.tld}</span>
                      <span className="domain-status-badge">{item.badge}</span>
                    </div>
                    <div>
                      <span className="domain-category">{item.category}</span>
                      <h3>{full}</h3>
                    </div>
                    <div className="domain-card-pricing">
                      <div>
                        <span>First year</span>
                        <strong>{formatPrice(item.register)}</strong>
                      </div>
                      <div>
                        <span>Renewal</span>
                        <strong>{formatPrice(item.renew)}/year</strong>
                      </div>
                    </div>
                    <div className="domain-privacy">✓ Free WHOIS privacy</div>
                    <div className="domain-card-actions">
                      <button
                        className="btn btn-sm"
                        onClick={() =>
                          addToCart({
                            id: `dom-${full}`,
                            name: `Domain: ${full}`,
                            price: item.register,
                            cycle: '1 Year + Free Privacy',
                          })
                        }
                      >
                        Add to Cart
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => toggleWatchlist(full)}>
                        {saved ? '★ Saved' : '☆ Watchlist'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="domain-empty-state">
              <strong>No matching domain category</strong>
              <button type="button" className="btn btn-outline" onClick={() => setCat('All')}>Reset Filter</button>
            </div>
          )}
        </div>
      </section>

      <section id="whois-lookup" className="section section-white">
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card gsap-reveal">
              <span className="section-kicker">DNS &amp; Ownership</span>
              <h3 style={{ fontSize: 24, marginBottom: 8 }}>WHOIS &amp; DNS Lookup</h3>
              <p style={{ color: '#4b5563', marginBottom: 16 }}>
                Verify registration status, DNSSEC readiness, and nameserver defaults before buying or transferring.
              </p>
              <form onSubmit={checkWhois} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <input
                  value={whoisInput}
                  onChange={(e) => setWhoisInput(e.target.value)}
                  placeholder="example.com"
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: '1px solid #d1d5db',
                    color: '#0b0c10',
                  }}
                />
                <button type="submit" className="btn btn-sm">
                  Lookup
                </button>
              </form>
              {whoisResult && (
                <div style={{ background: '#0b0c10', color: '#fff', padding: 16, borderRadius: 12, fontSize: 13.5 }}>
                  <div><b>Domain:</b> {whoisResult.domain}</div>
                  <div><b>Status:</b> <span style={{ color: '#ff6a1a' }}>{whoisResult.status}</span></div>
                  <div><b>Registrar:</b> {whoisResult.registrar}</div>
                  <div><b>DNSSEC:</b> {whoisResult.dnssec}</div>
                  <div><b>Nameservers:</b> {whoisResult.nameservers}</div>
                </div>
              )}
            </div>

            <div className="card gsap-reveal">
              <span className="section-kicker">Saved Watchlist</span>
              <h3 style={{ fontSize: 24, marginBottom: 8 }}>Your Domain Watchlist ({watchlist.length})</h3>
              <p style={{ color: '#4b5563', marginBottom: 16 }}>
                Domains you star across search tables are persisted automatically here.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {watchlist.map((d) => (
                  <div
                    key={d}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid #e5e7eb',
                    }}
                  >
                    <strong style={{ overflowWrap: 'anywhere' }}>{d}</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => addToCart({ id: `dom-${d}`, name: `Domain: ${d}`, price: 11.99, cycle: '1 Year' })}
                      >
                        Register
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ color: '#0b0c10', borderColor: '#d1d5db' }}
                        onClick={() => toggleWatchlist(d)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <PageDataSaver pageId="domains" pageLabel="Domains" id="domain-saved" />
    </div>
  )
}
