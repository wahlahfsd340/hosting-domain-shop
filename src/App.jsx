import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './context/StoreContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import IntroPreloader from './components/IntroPreloader'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import LiveChatWidget from './components/LiveChatWidget'
import HomePage from './pages/HomePage'
import DomainsPage from './pages/DomainsPage'
import HostingPage from './pages/HostingPage'
import WordPressPage from './pages/WordPressPage'
import EmailPage from './pages/EmailPage'
import MarketingPage from './pages/MarketingPage'
import SecurityPage from './pages/SecurityPage'
import TransferPage from './pages/TransferPage'
import HelpPage from './pages/HelpPage'
import AccountPage from './pages/AccountPage'
import CheckoutPage from './pages/CheckoutPage'
import {
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/AuthPages'
import PortalPage from './pages/PortalPage'
import AdminPage from './pages/AdminPage'
import PaymentReturnPage from './pages/PaymentReturnPage'
import './styles/portal.css'
import './styles/admin.css'

const PUBLIC_PAGES = {
  home: HomePage,
  domains: DomainsPage,
  hosting: HostingPage,
  wordpress: WordPressPage,
  email: EmailPage,
  marketing: MarketingPage,
  security: SecurityPage,
  transfer: TransferPage,
  help: HelpPage,
  account: AccountPage,
  checkout: CheckoutPage,
  'payment-return': PaymentReturnPage,
}

const AUTH_PAGES = {
  login: LoginPage,
  register: RegisterPage,
  'forgot-password': ForgotPasswordPage,
  'reset-password': ResetPasswordPage,
}

const PORTAL_SECTIONS = {
  dashboard: 'overview',
  'my-services': 'services',
  'my-hosting': 'hosting',
  'my-domains': 'domains',
  orders: 'orders',
  invoices: 'invoices',
  payments: 'payments',
  support: 'support',
  profile: 'profile',
  notifications: 'notifications',
}

const ALL_PAGE_IDS = new Set([
  ...Object.keys(PUBLIC_PAGES),
  ...Object.keys(AUTH_PAGES),
  ...Object.keys(PORTAL_SECTIONS),
  'admin',
])

const PROTECTED_IDS = new Set([...Object.keys(PORTAL_SECTIONS), 'admin', 'checkout'])

function readHashRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase()
  const id = ALL_PAGE_IDS.has(raw) ? raw : 'home'
  return { id, section: PORTAL_SECTIONS[id] || null }
}

function AppShell() {
  const [route, setRoute] = useState(readHashRoute)
  const { toast, notify } = useStore()
  const { user, loading: authLoading } = useAuth()

  useEffect(() => {
    const onHash = () => setRoute(readHashRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // When auth resolves, kick anonymous visitors out of protected hash URLs.
  useEffect(() => {
    if (authLoading) return
    const current = readHashRoute()
    if (PROTECTED_IDS.has(current.id) && !user) {
      sessionStorage.setItem('ni_redirect_after_login', current.id === 'admin' ? 'dashboard' : current.id)
      window.location.hash = '#/login'
      setRoute({ id: 'login', section: null })
    }
  }, [authLoading, user])

  const handleNavigate = (pageId, sectionId = null) => {
    let target = ALL_PAGE_IDS.has(pageId) ? pageId : 'home'

    if (PROTECTED_IDS.has(target) && !user) {
      sessionStorage.setItem('ni_redirect_after_login', target === 'admin' ? 'dashboard' : target)
      notify('Please log in to continue →')
      target = 'login'
    }

    // Resume the page the customer was trying to reach before login.
    if (target === 'dashboard') {
      const pending = sessionStorage.getItem('ni_redirect_after_login')
      if (pending && pending !== 'dashboard' && ALL_PAGE_IDS.has(pending)) {
        sessionStorage.removeItem('ni_redirect_after_login')
        target = pending
      }
    }

    setRoute({ id: target, section: PORTAL_SECTIONS[target] || null })
    window.location.hash = `#/${target}`

    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        else window.scrollTo({ top: 0, behavior: 'smooth' })
      }, 90)
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  let ActiveComponent = PUBLIC_PAGES[route.id] || AUTH_PAGES[route.id] || HomePage
  let componentKey = route.id
  if (PORTAL_SECTIONS[route.id]) {
    ActiveComponent = PortalPage
    componentKey = route.section
  }
  if (route.id === 'admin') {
    ActiveComponent = AdminPage
  }

  const isImmersive = Boolean(AUTH_PAGES[route.id]) || PORTAL_SECTIONS[route.id] || route.id === 'admin'

  return (
    <div className="app-shell" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!isImmersive && <Navbar activePage={route.id} onNavigate={handleNavigate} />}
      <main style={{ flex: 1 }}>
        <ActiveComponent
          key={componentKey}
          onNavigate={handleNavigate}
          section={route.section || undefined}
        />
      </main>
      {!isImmersive && <Footer onNavigate={handleNavigate} />}
      {!isImmersive && <CartDrawer onNavigate={handleNavigate} />}
      {!isImmersive && <LiveChatWidget onNavigate={handleNavigate} />}

      {toast && !isImmersive && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#14151e',
            border: '1px solid #ff6a1a',
            color: '#fff',
            padding: '10px 18px',
            borderRadius: 99,
            fontSize: 13.5,
            fontWeight: 600,
            zIndex: 300,
            boxShadow: '0 14px 34px rgba(0,0,0,0.65)',
          }}
        >
          <span style={{ color: '#ff6a1a', marginRight: 8 }}>●</span>
          {toast}
        </div>
      )}
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AuthProvider>
        {/* Cinematic intro preloader — plays on every full page load. */}
        <IntroPreloader />
        <AppShell />
      </AuthProvider>
    </StoreProvider>
  )
}
