export default function PageHero({ badge, title, highlight, subtitle, pageName, onNavigate }) {
  const visualKey = (pageName || 'Home').toLowerCase().replace(/\s+/g, '-')
  const pageImages = {
    domains: '/domains-search-hero.png',
    hosting: '/hosting-hero-page.png',
    wordpress: '/wordpress-hero.png',
    email: '/email-hero.png',
    marketing: '/marketing-hero.png',
    'marketing-tools': '/marketing-hero.png',
    security: '/security-hero.png',
    transfer: '/transfer-hero.png',
    'transfer-to-us': '/transfer-hero.png',
    'help-center': '/help-hero.png',
    account: '/account-hero.png',
  }
  const pageImage = pageImages[visualKey]
  const fullBackgroundPages = [
    'domains',
    'hosting',
    'wordpress',
    'email',
    'marketing',
    'marketing-tools',
    'security',
    'transfer',
    'transfer-to-us',
    'help-center',
  ]
  const useFullBackground = fullBackgroundPages.includes(visualKey) && Boolean(pageImage)
  const visualGlyph = {
    domains: '◎',
    hosting: '▦',
    wordpress: 'W',
    email: '@',
    security: '◇',
    marketing: '↗',
    transfer: '⇄',
    'help-center': '?',
    account: '◉',
  }[visualKey] || '∞'
  return (
    <section className={`page-hero ${useFullBackground ? 'page-hero-full-background' : ''}`}>
      {useFullBackground && (
        <div className={`page-hero-background page-hero-media-${visualKey}`} aria-hidden="true">
          <img className="hero-image page-hero-image" src={pageImage} alt="" />
        </div>
      )}
      <div className="container page-hero-grid">
        <div>
          <div className="breadcrumb gsap-hero">
            <button type="button" onClick={() => onNavigate('home')}>
              Home
            </button>
            <span>/</span>
            <span>{pageName}</span>
          </div>
          <div className="hero-eyebrow gsap-hero">{badge}</div>
          <h1 className="gsap-hero">
            {title} {highlight && <span style={{ color: '#ff6a1a' }}>{highlight}</span>}
          </h1>
          <p className="gsap-hero">{subtitle}</p>
        </div>

        {!useFullBackground && (
          <div className={`three-stage hero-image-stage page-hero-media gsap-hero page-hero-media-${visualKey}`}>
            {pageName === 'Home' ? (
              <img
                className="hero-image"
                src="/hosting-hero.png"
                alt="Powerful web hosting with secure servers, cloud storage, and global network"
              />
            ) : pageImage ? (
              <img
                className="hero-image page-hero-image"
                src={pageImage}
                alt={visualKey === 'domains'
                  ? 'Domain search illustration with secure servers and global network'
                  : `${pageName} hosting and cloud infrastructure`}
              />
            ) : (
              <div className={`page-visual page-visual-${visualKey}`} role="img" aria-label={`${pageName} visual`}>
                <span className="page-visual-orbit orbit-one" />
                <span className="page-visual-orbit orbit-two" />
                <div className="page-visual-core">{visualGlyph}</div>
                <span className="page-visual-node node-one" />
                <span className="page-visual-node node-two" />
                <span className="page-visual-node node-three" />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
