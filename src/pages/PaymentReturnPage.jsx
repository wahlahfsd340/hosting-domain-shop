import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useGsapPageAnimations } from '../utils/gsapAnimations'

/**
 * Stripe sends the customer back here with ?session_id=...
 * The browser NEVER decides success: only /payments/verify-session (which
 * re-fetches the session from Stripe) can finalise an order.
 */
export default function PaymentReturnPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { user, loading: authLoading } = useAuth()
  const [state, setState] = useState('verifying')
  const [order, setOrder] = useState(null)
  const [message, setMessage] = useState('')

  useGsapPageAnimations(scopeRef, [state])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      sessionStorage.setItem('ni_redirect_after_login', 'payment-return')
      setState('login-required')
      return
    }

    const sessionId =
      new URLSearchParams(window.location.hash.split('?')[1] || '').get('session_id') ||
      new URLSearchParams(window.location.search).get('session_id')

    if (!sessionId) {
      setState('error')
      setMessage('No payment session was found in the return URL.')
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const data = await api.post('/payments/verify-session', { sessionId })
        if (cancelled) return
        setOrder(data.order)
        setState('success')
      } catch (err) {
        if (cancelled) return
        setMessage(
          err instanceof ApiError
            ? err.message
            : 'We could not confirm your payment yet. Please contact support with your payment reference.',
        )
        setState('error')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user, authLoading])

  const statusCard = (icon, title, text, tone) => (
    <div className="card featured gsap-reveal" style={{ textAlign: 'center', padding: '44px 28px', maxWidth: 760, margin: '0 auto' }}>
      <div
        style={{
          width: 68,
          height: 68,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 30,
          margin: '0 auto 18px',
          background: tone === 'success' ? 'rgba(24,178,107,0.16)' : 'rgba(255,106,26,0.14)',
          border: `2px solid ${tone === 'success' ? '#18B26B' : '#ff6a1a'}`,
        }}
      >
        {icon}
      </div>
      <span className="nav-badge">{tone === 'success' ? 'SERVER VERIFIED PAYMENT' : 'PAYMENT CHECK'}</span>
      <h1 style={{ fontSize: 30, margin: '12px 0 8px' }}>{title}</h1>
      <p style={{ color: '#9aa0ae', fontSize: 14.5, maxWidth: 540, margin: '0 auto 22px' }}>{text}</p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
        {tone === 'success' ? (
          <>
            <button className="btn" onClick={() => onNavigate('dashboard')}>Go to Client Portal →</button>
            <button className="btn btn-outline" onClick={() => onNavigate('orders')}>View Orders</button>
          </>
        ) : (
          <>
            <button className="btn" onClick={() => onNavigate('login')}>Login</button>
            <button className="btn btn-outline" onClick={() => onNavigate('support')}>Contact Support</button>
          </>
        )}
      </div>
    </div>
  )

  return (
    <div ref={scopeRef} className="section">
      <div className="container">
        {state === 'verifying' && statusCard('⏳', 'Verifying your payment…', 'We are confirming the payment directly with the gateway. Your services will be activated only after the server confirms it.', 'pending')}
        {state === 'login-required' && statusCard('🔒', 'Login to see your order', 'Your payment session is saved. Please log in with the account you used at checkout so we can attach the order to it.', 'pending')}
        {state === 'error' && statusCard('⚠️', 'Payment not confirmed', message, 'pending')}
        {state === 'success' && (
          <>
            {statusCard('✓', 'Payment confirmed — order created', `Order ${order?.id || ''} has been created and provisioning has been queued. Track it live in your Client Portal.`, 'success')}
            <div className="card gsap-reveal" style={{ maxWidth: 760, margin: '20px auto 0', padding: 22 }}>
              <span className="section-kicker">Order Snapshot</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px,1fr))', gap: 14, marginTop: 12 }}>
                <div><small style={{ color: '#9aa0ae' }}>Order ID</small><div style={{ color: '#ff6a1a', fontWeight: 700 }}>{order?.id}</div></div>
                <div><small style={{ color: '#9aa0ae' }}>Status</small><div>{order?.status}</div></div>
                <div><small style={{ color: '#9aa0ae' }}>Items</small><div>{(order?.items || []).map((i) => i.name).join(', ')}</div></div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
