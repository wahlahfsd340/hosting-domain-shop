import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../context/StoreContext'

export default function CartDrawer({ onNavigate }) {
  const {
    cart,
    cartOpen,
    setCartOpen,
    removeFromCart,
    updateCartQty,
    promoCode,
    setPromoCode,
    checkoutCart,
    formatPrice,
  } = useStore()

  useEffect(() => {
    if (!cartOpen) return undefined

    const previousOverflow = document.body.style.overflow
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setCartOpen(false)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [cartOpen, setCartOpen])

  if (!cartOpen) return null

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const code = promoCode.trim().toUpperCase()
  const discountRate = code === 'NEXT30' ? 0.3 : code === 'HOST50' ? 0.5 : 0
  const discount = subtotal * discountRate
  const total = subtotal - discount

  return createPortal(
    <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
      <aside
        className="cart-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Shopping Cart"
        role="dialog"
        aria-modal="true"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h3 style={{ fontSize: 20 }}>Order Summary</h3>
            <p style={{ fontSize: 12.5, color: '#9aa0ae' }}>Instant provisioning after checkout</p>
          </div>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
          >
            ✕
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 32, marginTop: 20 }}>
            <p style={{ fontSize: 32, marginBottom: 8 }}>🛒</p>
            <h4 style={{ marginBottom: 6 }}>Your cart is empty</h4>
            <p style={{ fontSize: 13.5, color: '#9aa0ae', marginBottom: 16 }}>
              Add a domain name, NVMe hosting plan, or SSL shield to get started.
            </p>
            <button
              className="btn btn-sm"
              onClick={() => {
                setCartOpen(false)
                onNavigate('hosting')
              }}
            >
              Browse Hosting Plans
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
              {cart.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: '#14151e',
                    border: '1px solid #2b2e3c',
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.name}</div>
                    <div style={{ fontSize: 12, color: '#9aa0ae' }}>{item.cycle || 'Yearly'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px' }}
                        onClick={() => updateCartQty(item.id, -1)}
                      >
                        -
                      </button>
                      <span style={{ fontSize: 13 }}>{item.qty}</span>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ padding: '2px 8px' }}
                        onClick={() => updateCartQty(item.id, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: '#ff6a1a' }}>
                      {formatPrice(item.price * item.qty)}
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      style={{
                        background: 'none',
                        border: 0,
                        color: '#9aa0ae',
                        fontSize: 12,
                        marginTop: 10,
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #2b2e3c' }}>
              <label style={{ fontSize: 12, color: '#9aa0ae', display: 'block', marginBottom: 6 }}>
                Promo Code (Try NEXT30 or HOST50)
              </label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <input
                  className="input-dark"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Enter NEXT30"
                  style={{ padding: '9px 12px', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                <span style={{ color: '#9aa0ae' }}>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6, color: '#4ade80' }}>
                  <span>Promo ({code})</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 700, margin: '10px 0 16px' }}>
                <span>Total</span>
                <span style={{ color: '#ff6a1a' }}>{formatPrice(total)}</span>
              </div>

              <button
                className="btn"
                style={{ width: '100%' }}
                onClick={() => {
                  setCartOpen(false)
                  onNavigate('checkout')
                }}
              >
                Select Payment Method →
              </button>
            </div>
          </>
        )}
      </aside>
    </div>,
    document.body,
  )
}
