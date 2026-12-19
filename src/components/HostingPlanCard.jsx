import { useState } from 'react'

const BILLING_OPTIONS = [
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Yearly', label: 'Yearly' },
  { value: '2 Years', label: 'Bi-yearly' },
]

const BILLING_MULTIPLIERS = { Monthly: 1.3, Yearly: 1, '2 Years': 0.85 }

export default function HostingPlanCard({
  plan,
  formatPrice,
  onAddToCart,
  cartIdPrefix,
  actionLabel,
  badgeLabel,
}) {
  const [billingPeriod, setBillingPeriod] = useState('2 Years')
  const [trialEnabled, setTrialEnabled] = useState(true)
  const ratePrice = plan.price * BILLING_MULTIPLIERS[billingPeriod]

  const addPlanToCart = () => {
    onAddToCart({
      id: `${cartIdPrefix}-${plan.id}-${billingPeriod}`,
      name: `${plan.name} Hosting (${billingPeriod})`,
      price: ratePrice,
      cycle: trialEnabled ? `30-Day Free Trial -> ${billingPeriod}` : billingPeriod,
    })
  }

  return (
    <article className={`card plan-card gsap-item ${plan.popular ? 'featured' : ''}`}>
      {badgeLabel && <span className="card-badge">{badgeLabel}</span>}
      <div className="plan-card-heading">
        <span className="plan-card-tag">{plan.tag}</span>
        <h3>{plan.name}</h3>
      </div>
      <p className="plan-card-description">{plan.description}</p>

      <button
        type="button"
        className="plan-trial-toggle"
        role="switch"
        aria-checked={trialEnabled}
        onClick={() => setTrialEnabled((enabled) => !enabled)}
      >
        <span className={`plan-switch ${trialEnabled ? 'active' : ''}`} aria-hidden="true">
          <span />
        </span>
        <span>Free trial</span>
      </button>

      <div className="plan-purchase-price">
        <strong>{formatPrice(trialEnabled ? 0 : ratePrice)}</strong>
        <span>{trialEnabled ? 'for 30 days' : '/mo'}</span>
      </div>
      <p className="plan-renewal-price">
        {trialEnabled ? `Then ${formatPrice(ratePrice)}/mo` : `Billed ${billingPeriod}`}
      </p>

      <div className="plan-billing-options" role="group" aria-label={`${plan.name} billing period`}>
        {BILLING_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={billingPeriod === option.value ? 'active' : ''}
            aria-pressed={billingPeriod === option.value}
            onClick={() => setBillingPeriod(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <button type="button" className="btn plan-card-action" onClick={addPlanToCart}>
        {trialEnabled ? 'Try 30 days free' : actionLabel}
      </button>
      {trialEnabled && <div className="plan-account-note">1 per account</div>}

      <ul className="feature-list">
        {plan.features.map((feature) => (
          <li key={feature}>
            <span className="check-icon">✓</span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="plan-card-feature-group">
        <div className="plan-card-feature-label">Build with</div>
        <ul className="feature-list">
          {plan.buildWith.map((feature) => (
            <li key={feature}>
              <span className="check-icon">✓</span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      {plan.alsoIncluded.length > 0 && (
        <div className="plan-card-feature-group">
          <div className="plan-card-feature-label">Also included</div>
          <ul className="feature-list">
            {plan.alsoIncluded.map((feature) => (
              <li key={feature}>
                <span className="check-icon">✓</span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}
