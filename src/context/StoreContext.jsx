import { createContext, useContext, useEffect, useState } from 'react'
import { CURRENCIES } from '../data/siteData'

const StoreContext = createContext(null)

const STORAGE_KEYS = {
  cart: 'ni_cart_v1',
  savedData: 'ni_page_saved_data_v1',
  orders: 'ni_orders_v1',
  watchlist: 'ni_domain_watchlist_v1',
  profile: 'ni_account_profile_v1',
  newsletter: 'ni_newsletter_v1',
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function StoreProvider({ children }) {
  const [currency, setCurrency] = useState('USD')
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState(() => readJson(STORAGE_KEYS.cart, []))
  // Orders are server-owned now. This state only exists for the legacy account view.
  const [orders] = useState([])
  const [watchlist, setWatchlist] = useState(() => readJson(STORAGE_KEYS.watchlist, ['nextinnovations.io', 'mybrand.com']))
  const [savedData, setSavedData] = useState(() =>
    readJson(STORAGE_KEYS.savedData, {
      home: [{ id: 'h-1', title: 'Launch Promo Note', category: 'Offer', content: 'Highlight 30-day free trial with NEXT30 promo code.' }],
      domains: [{ id: 'd-1', title: 'Primary Brand Domain', category: 'DNS / TLD', content: 'Register .com + .io bundle with WHOIS privacy.' }],
      hosting: [{ id: 'ho-1', title: 'Production Cluster Spec', category: 'NVMe Plan', content: 'Business plan in Frankfurt EU-Central datacenter.' }],
      wordpress: [{ id: 'wp-1', title: 'WooCommerce Stack', category: 'Plugin', content: 'LiteSpeed Cache + Object Cache + Staging enabled.' }],
      email: [{ id: 'em-1', title: 'Company Mailboxes', category: 'MX Record', content: 'admin@, billing@, support@ custom domain routing.' }],
      marketing: [{ id: 'mk-1', title: 'Q4 Launch Discount', category: 'Campaign', content: '50% off first year bundle + SEO audit report.' }],
      security: [{ id: 'sc-1', title: 'TLS & WAF Policy', category: 'SSL / WAF', content: 'Force HTTPS TLS 1.3 + Strict Anycast DDoS filter.' }],
      transfer: [{ id: 'tr-1', title: 'Legacy Host Migration', category: 'Checklist', content: 'EPP code unlocked, TTL lowered to 300s before cutover.' }],
      help: [{ id: 'hp-1', title: 'Nameserver Quick Ref', category: 'Guide', content: 'ns1.nextinnovations.net / ns2.nextinnovations.net' }],
      account: [{ id: 'ac-1', title: 'Billing Preferences', category: 'Portal', content: 'Auto-renew enabled for critical domains & SSL.' }],
    }),
  )
  const [profile, setProfile] = useState(() =>
    readJson(STORAGE_KEYS.profile, {
      name: 'Next Innovations Client',
      email: 'admin@nextinnovations.com',
      company: 'Next Innovations Studio',
      region: 'Frankfurt (EU-Central)',
    }),
  )
  const [promoCode, setPromoCode] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(cart)) } catch {}
  }, [cart])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist)) } catch {}
  }, [watchlist])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.savedData, JSON.stringify(savedData)) } catch {}
  }, [savedData])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile)) } catch {}
  }, [profile])

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200)
  }

  const formatPrice = (usdAmount) => {
    const { symbol, rate } = CURRENCIES[currency] || CURRENCIES.USD
    const val = usdAmount * rate
    return currency === 'PKR' ? `${symbol}${Math.round(val).toLocaleString()}` : `${symbol}${val.toFixed(2)}`
  }

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((x) => x.id === item.id)
      if (existing) {
        return prev.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x))
      }
      return [...prev, { ...item, qty: 1 }]
    })
    notify(`Added "${item.name}" to cart`)
  }

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((x) => x.id !== id))
  }

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((x) => (x.id === id ? { ...x, qty: Math.max(1, x.qty + delta) } : x))
        .filter((x) => x.qty > 0),
    )
  }

  const toggleWatchlist = (domainName) => {
    setWatchlist((prev) => {
      const exists = prev.includes(domainName)
      notify(exists ? `Removed ${domainName} from watchlist` : `Saved ${domainName} to watchlist`)
      return exists ? prev.filter((d) => d !== domainName) : [domainName, ...prev]
    })
  }

  const addPageRecord = (pageId, record) => {
    const newEntry = {
      id: `${pageId}-${Date.now()}`,
      title: record.title.trim(),
      category: record.category.trim() || 'Custom',
      content: record.content.trim(),
      updatedAt: new Date().toLocaleDateString(),
    }
    setSavedData((prev) => ({
      ...prev,
      [pageId]: [newEntry, ...(prev[pageId] || [])],
    }))
    notify(`Saved record to "${pageId}" page`)
  }

  const deletePageRecord = (pageId, recordId) => {
    setSavedData((prev) => ({
      ...prev,
      [pageId]: (prev[pageId] || []).filter((r) => r.id !== recordId),
    }))
    notify('Record deleted')
  }

  // Purchases are created only by the backend after verified payment.
  // The old checkoutCart() fake-order function was intentionally removed.

  return (
    <StoreContext.Provider
      value={{
        currency,
        setCurrency,
        formatPrice,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        removeFromCart,
        updateCartQty,
        promoCode,
        setPromoCode,
        orders,
        watchlist,
        toggleWatchlist,
        savedData,
        addPageRecord,
        deletePageRecord,
        profile,
        setProfile,
        toast,
        notify,
      }}
    >
      {children}
    </StoreContext.Provider>
  )
}

export function useStore() {
  return useContext(StoreContext)
}
