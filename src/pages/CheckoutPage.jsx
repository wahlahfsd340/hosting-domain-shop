import { useRef, useState } from 'react'
import { LiquidCheckout } from '@/components/ui/liquid-glass-checkout'
import { useStore } from '../context/StoreContext'
import { useAuth } from '../context/AuthContext'
import { api, ApiError } from '../services/api'
import { CURRENCIES } from '../data/siteData'
import { useGsapPageAnimations } from '../utils/gsapAnimations'

const PAYMENT_METHODS = [
  {
    id: 'card',
    icon: '💳',
    title: 'Credit / Debit Card',
    desc: 'Visa, Mastercard, AMEX with 3D Liquid Glass verification',
    badge: 'RECOMMENDED',
  },
  {
    id: 'wallet',
    icon: '📱',
    title: 'Saved Card Wallet',
    desc: 'Tap & pay from your stacked NextPay glass cards',
    badge: '1-TAP',
  },
  {
    id: 'paypal',
    icon: '⚡',
    title: 'PayPal / Stripe Link',
    desc: 'Instant express authorization via encrypted token',
    badge: null,
  },
  {
    id: 'local',
    icon: '🏦',
    title: 'JazzCash / EasyPaisa / Bank',
    desc: 'Local mobile wallet or IBAN instant verification',
    badge: 'PKR / INTL',
  },
]

export default function CheckoutPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const {
    cart,
    currency,
    formatPrice,
    promoCode,
    setPromoCode,
    removeFromCart,
    notify,
  } = useStore()
  const { user, backendOnline } = useAuth()

  const [method, setMethod] = useState('card')
  const [expressEmail, setExpressEmail] = useState('')
  const [localWalletType, setLocalWalletType] = useState('JazzCash')
  const [localAccount, setLocalAccount] = useState('')
  const [txRef, setTxRef] = useState('')
  const [processingAlt, setProcessingAlt] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')

  useGsapPageAnimations(scopeRef, ['checkout'])

  const subtotalUsd = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const code = promoCode.trim().toUpperCase()
  const discountRate = code === 'NEXT30' ? 0.3 : code === 'HOST50' ? 0.5 : 0
  const discountUsd = subtotalUsd * discountRate
  const totalUsd = subtotalUsd - discountUsd

  const curRate = (CURRENCIES[currency] || CURRENCIES.USD).rate
  const checkoutAmount = Number((totalUsd * curRate).toFixed(currency === 'PKR' ? 0 : 2))

  /**
   * Real payment flow: the browser only asks the backend for a hosted Stripe
   * Checkout session. No order is "activated" here — the server verifies the
   * payment via webhook / session lookup before creating anything.
   */
  const startGatewayCheckout = async (gatewayMethod = 'card') => {
    if (!cart.length) return false
    if (!user) {
      sessionStorage.setItem('ni_redirect_after_login', 'checkout')
      onNavigate('login')
      return false
    }
    setCheckoutError('')
    try {
      const items = cart.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty,
        cycle: item.cycle || 'Yearly',
      }))
      const data = await api.post('/checkout/session', {
        items,
        promoCode,
        currency,
        method: gatewayMethod,
        email: expressEmail || user.email,
      })
      if (!data.url) throw new ApiError('The payment gateway did not return a checkout URL.', 502)
      window.location.assign(data.url)
      return true
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PAYMENTS_NOT_CONFIGURED') {
        setCheckoutError(
          'Payments are not configured yet. Add STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET) to server/.env, restart the backend, then try again. No fake order was created.',
        )
      } else if (err instanceof ApiError && err.status === 401) {
        sessionStorage.setItem('ni_redirect_after_login', 'checkout')
        onNavigate('login')
      } else {
        setCheckoutError(err.message || 'We could not start a secure payment session.')
      }
      throw err
    }
  }

  const handleLiquidPay = async (details) => {
    // Card and saved-card wallet both use the same official Stripe Checkout.
    const started = await startGatewayCheckout('card')
    if (!started) throw new Error('Login required before checkout')
    // Redirect happens above; this resolves the liquid-glass animation.
    await new Promise((resolve) => setTimeout(resolve, 900))
  }

  const handleAltPay = async (e) => {
    e.preventDefault()
    if (!cart.length) return
    if (method === 'local') {
      setCheckoutError(
        'JazzCash / EasyPaisa / Bank checkout requires a configured local gateway. It is not enabled yet — use the Stripe card checkout above. No payment was taken.',
      )
      return
    }
    setProcessingAlt(true)
    try {
      await startGatewayCheckout(method === 'paypal' ? 'paypal' : 'card')
    } catch {
      // Error is already displayed in the banner.
    } finally {
      setProcessingAlt(false)
    }
  }

  return (
    <div ref={scopeRef}>
      <section className="page-hero" style={{ padding: '42px 0 34px' }}>
        <div className="container">
          <div className="breadcrumb gsap-hero">
            <button type="button" onClick={() => onNavigate('home')}>Home</button>
            <span>/</span>
            <span>Secure Checkout</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div className="hero-eyebrow gsap-hero">🔐 256-Bit Encrypted Payment Desk</div>
              <h1 className="gsap-hero">
                Select Payment Method &amp; <span style={{ color: '#ff6a1a' }}>Complete Order</span>
              </h1>
            </div>
            <div className="gsap-hero" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className="hud-pill orange">1. Review Cart</span>
              <span className="hud-pill orange">2. Choose Payment</span>
              <span className="hud-pill">3. Server-Verified Activation</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {!backendOnline && (
            <div className="card gsap-reveal" style={{ borderColor: '#ff6a1a', marginBottom: 20, padding: 18 }}>
              <strong style={{ color: '#ff6a1a' }}>Checkout is offline</strong>
              <p style={{ color: '#9aa0ae', fontSize: 13.5, margin: '6px 0 0' }}>
                The backend server is not running. Start it with <code>npm run dev:server</code> and create your
                account before paying. No payment or order can be processed right now.
              </p>
            </div>
          )}

          {backendOnline && !user && (
            <div className="card featured gsap-reveal" style={{ textAlign: 'center', marginBottom: 20, padding: '26px 20px' }}>
              <span className="nav-badge">Account Required</span>
              <h2 style={{ fontSize: 22, margin: '10px 0 6px' }}>Create your account before checkout</h2>
              <p style={{ color: '#9aa0ae', fontSize: 14, maxWidth: 560, margin: '0 auto 16px' }}>
                After payment you will be able to view your hosting, domains, invoices and cPanel access inside your Client Portal.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => onNavigate('register')}>Create Account</button>
                <button className="btn btn-outline" onClick={() => onNavigate('login')}>I already have an account</button>
              </div>
            </div>
          )}

          {checkoutError && (
            <div className="card gsap-reveal" role="alert" style={{ borderColor: '#ff6a1a', background: 'rgba(255,106,26,0.07)', marginBottom: 20, padding: 16 }}>
              <strong style={{ color: '#ff6a1a' }}>⚠️ Payment not started</strong>
              <p style={{ color: '#d8dae2', fontSize: 13.5, margin: '6px 0 0' }}>{checkoutError}</p>
            </div>
          )}

          {cart.length === 0 ? (
            <div className="card gsap-reveal" style={{ textAlign: 'center', maxWidth: 620, margin: '0 auto', padding: 42 }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>🛒</div>
              <h2 style={{ marginBottom: 8 }}>Your checkout cart is empty</h2>
              <p style={{ color: '#9aa0ae', marginBottom: 20 }}>
                Add a domain name, NVMe hosting plan, or SSL certificate first to unlock the payment methods.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => onNavigate('hosting')}>Browse Hosting Plans</button>
                <button className="btn btn-outline" onClick={() => onNavigate('domains')}>Search Domains</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(290px, 0.85fr)', gap: 28, alignItems: 'start' }} className="checkout-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {/* Step 1: Payment Method Selection */}
                <div className="card gsap-reveal">
                  <span className="section-kicker">Step 1</span>
                  <h2 style={{ fontSize: 22, marginBottom: 16 }}>Select Payment Method</h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                    {PAYMENT_METHODS.map((pm) => {
                      const active = method === pm.id
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setMethod(pm.id)}
                          className={`dc-card ${active ? 'selected' : ''}`}
                          style={{ textAlign: 'left', cursor: 'pointer' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                            <span style={{ fontSize: 22 }}>{pm.icon}</span>
                            {pm.badge && (
                              <span className={`nav-badge ${active ? '' : 'white'}`}>{pm.badge}</span>
                            )}
                          </div>
                          <strong style={{ fontSize: 15, color: '#fff', marginTop: 4 }}>{pm.title}</strong>
                          <span style={{ fontSize: 12.5, color: '#9aa0ae' }}>{pm.desc}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Step 2: Payment Entry with Liquid Glass Checkout */}
                <div className="card featured gsap-reveal" style={{ padding: '28px 22px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
                    <div>
                      <span className="section-kicker">Step 2 • Interactive Payment</span>
                      <h2 style={{ fontSize: 22 }}>
                        {method === 'card'
                          ? 'Enter Card Details (Liquid Glass 3D)'
                          : method === 'wallet'
                          ? 'Tap Saved Glass Card to Pay'
                          : method === 'paypal'
                          ? 'PayPal / Stripe Express'
                          : 'JazzCash / EasyPaisa / Bank Transfer'}
                      </h2>
                    </div>
                    {(method === 'card' || method === 'wallet') && (
                      <span className="hud-pill orange">Hover card • Type CVC to flip</span>
                    )}
                  </div>

                  {(method === 'card' || method === 'wallet') && (
                    <div
                      style={{
                        background: 'radial-gradient(circle at 30% 25%, rgba(255,106,26,0.14), rgba(5,5,7,0.95) 70%)',
                        border: '1px solid #2b2e3c',
                        borderRadius: 20,
                        padding: '28px 16px',
                      }}
                    >
                      <LiquidCheckout
                        key={method}
                        layout={method === 'wallet' ? 'wallet' : 'form'}
                        tone="dark"
                        amount={checkoutAmount}
                        currency={currency}
                        merchant="Next Innovations"
                        onPay={handleLiquidPay}
                        resetAfter={0}
                        note={
                          method === 'card'
                            ? 'Starts with 4 = Orange Visa · 5 = White Mastercard · 34 = Black AMEX'
                            : 'Click any stacked card to bring it forward, then pay'
                        }
                      />
                    </div>
                  )}

                  {method === 'paypal' && (
                    <form onSubmit={handleAltPay} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 480 }}>
                      <p style={{ color: '#9aa0ae', fontSize: 14 }}>
                        Authorize instant payment for <strong style={{ color: '#ff6a1a' }}>{formatPrice(totalUsd)}</strong> via PayPal or Stripe Link.
                      </p>
                      <label style={{ fontSize: 13 }}>
                        PayPal / Link Account Email
                        <input
                          type="email"
                          required
                          className="input-dark"
                          style={{ width: '100%', marginTop: 6 }}
                          value={expressEmail}
                          onChange={(e) => setExpressEmail(e.target.value)}
                        />
                      </label>
                      <button type="submit" className="btn" disabled={processingAlt}>
                        {processingAlt ? 'Authorizing...' : `Authorize & Pay ${formatPrice(totalUsd)}`}
                      </button>
                    </form>
                  )}

                  {method === 'local' && (
                    <form onSubmit={handleAltPay} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 520 }}>
                      <div className="pill-tabs" style={{ justifyContent: 'flex-start', marginBottom: 4 }}>
                        {['JazzCash', 'EasyPaisa', 'Bank IBAN'].map((w) => (
                          <button
                            key={w}
                            type="button"
                            className={`pill-tab ${localWalletType === w ? 'active' : ''}`}
                            onClick={() => setLocalWalletType(w)}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                      <div className="saved-entry">
                        <small style={{ color: '#ff6a1a' }}>Merchant Transfer Account ({localWalletType})</small>
                        <strong>Next Innovations Cloud Ltd • 0300-555-0199 / PK36MEZN000192837465</strong>
                        <span style={{ fontSize: 12.5, color: '#9aa0ae' }}>
                          Send {formatPrice(totalUsd)} and enter your mobile/account number &amp; TID below.
                        </span>
                      </div>
                      <input
                        className="input-dark"
                        required
                        value={localAccount}
                        onChange={(e) => setLocalAccount(e.target.value)}
                        placeholder={`Your ${localWalletType} mobile / account number`}
                      />
                      <input
                        className="input-dark"
                        required
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                        placeholder="Transaction Reference / TID (e.g. TXN-984210)"
                      />
                      <button type="submit" className="btn" disabled={processingAlt}>
                        {processingAlt ? 'Verifying Transfer...' : `Confirm ${localWalletType} Payment`}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Right Column: Order Summary */}
              <aside className="card gsap-reveal" style={{ position: 'sticky', top: 96 }}>
                <span className="section-kicker">Order Summary</span>
                <h3 style={{ fontSize: 20, marginBottom: 14 }}>Your Hosting &amp; Domains ({cart.length})</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        paddingBottom: 10,
                        borderBottom: '1px solid #2b2e3c',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.name} ×{item.qty}</div>
                        <div style={{ fontSize: 12, color: '#9aa0ae' }}>{item.cycle || 'Yearly'}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <strong style={{ color: '#ff6a1a', fontSize: 14 }}>{formatPrice(item.price * item.qty)}</strong>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          style={{ display: 'block', marginLeft: 'auto', background: 'none', border: 0, color: '#6f7585', fontSize: 11.5 }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <label style={{ fontSize: 12, color: '#9aa0ae', display: 'block', marginBottom: 6 }}>
                  Promo Code (NEXT30 or HOST50)
                </label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <input
                    className="input-dark"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="NEXT30"
                    style={{ padding: '8px 12px', fontSize: 13 }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setPromoCode('NEXT30')
                      notify('Applied 30% promo code NEXT30!')
                    }}
                  >
                    Apply
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                  <span style={{ color: '#9aa0ae' }}>Subtotal</span>
                  <span>{formatPrice(subtotalUsd)}</span>
                </div>
                {discountUsd > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6, color: '#4ade80' }}>
                    <span>Promo ({code})</span>
                    <span>-{formatPrice(discountUsd)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6, color: '#9aa0ae' }}>
                  <span>Tax (if applicable)</span>
                  <span>Calculated by gateway</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 800, paddingTop: 12, borderTop: '1px solid #2b2e3c' }}>
                  <span>Total Due</span>
                  <span style={{ color: '#ff6a1a' }}>{formatPrice(totalUsd)}</span>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
