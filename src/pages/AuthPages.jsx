import { useRef, useState } from 'react'
import DeviceConnectionAnimation from '../components/DeviceConnectionAnimation'
import ServerUserNetworkAnimation from '../components/ServerUserNetworkAnimation'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../services/api'
import { useGsapPageAnimations } from '../utils/gsapAnimations'
import '../styles/portal.css'

/** Shared, reusable field wrapper so inline API errors render consistently. */
function Field({ label, error, hint, children }) {
  return (
    <label className={`auth-field ${error ? 'has-error' : ''}`}>
      <span className="auth-label">{label}</span>
      {children}
      {error ? <span className="auth-error">⚠ {error}</span> : hint ? <span className="auth-hint">{hint}</span> : null}
    </label>
  )
}

function SetupNotice() {
  const { backendOnline } = useAuth()
  if (backendOnline !== false) return null
  return (
    <div className="auth-notice auth-notice--warn" role="status">
      <strong>Backend not running.</strong> Start the API first — see README / run <code>npm run dev:server</code>.
    </div>
  )
}

function AuthLayout({ scopeRef, onNavigate, eyebrow, title, subtitle, children, footer, visual = 'devices' }) {
  const goHome = () => (onNavigate ? onNavigate('home') : (window.location.hash = '#/home'))
  return (
    <div ref={scopeRef} className={`auth-shell ${visual === 'server-users' ? 'auth-shell--server-users' : ''}`}>
      <div className="auth-orb-layer">
        {visual === 'server-users' ? <ServerUserNetworkAnimation /> : <DeviceConnectionAnimation />}
      </div>
      <div className="auth-grid-glow" aria-hidden="true" />
      <div className="auth-wrap">
        <section className="auth-card card gsap-reveal">
          <button type="button" className="auth-back gsap-hero" onClick={goHome}>← Back to website</button>
          <div className="auth-brand gsap-hero">
            <span className="auth-mark">N<span>I</span></span>
            <span className="auth-brand-text">
              <strong>Next Innovations</strong>
              <small>CLIENT PORTAL</small>
            </span>
          </div>
          <span className="section-kicker gsap-hero">{eyebrow}</span>
          <h1 className="auth-title gsap-hero">{title}</h1>
          <p className="auth-subtitle gsap-hero">{subtitle}</p>
          <SetupNotice />
          <div className="auth-form gsap-hero">{children}</div>
          {footer ? <div className="auth-footer gsap-hero">{footer}</div> : null}
        </section>
        <aside className="auth-aside gsap-reveal" aria-hidden="true">
          <span className="section-kicker">BUILT FOR SPEED</span>
          <h2>Your infrastructure, <em>one clean view.</em></h2>
          <p>Provisioned services, live billing and support — no noise, no guesswork.</p>
          <ul className="auth-feature-list gsap-stagger-group">
            {[
              ['01', 'Real-time service health', 'Hosting, domains and renewals in sync.'],
              ['02', 'Transparent billing', 'Invoices and payment history, always current.'],
              ['03', 'Human support', 'Tickets thread directly with our engineers.'],
            ].map(([n, t, d]) => (
              <li key={n} className="auth-feature gsap-item">
                <span className="auth-feature-n">{n}</span>
                <span><strong>{t}</strong><small>{d}</small></span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <span className="auth-corner auth-corner--tl" aria-hidden="true" />
      <span className="auth-corner auth-corner--br" aria-hidden="true" />
    </div>
  )
}

function PasswordInput({ value, onChange, placeholder, autoComplete, shown, onToggle }) {
  return (
    <div className="auth-input-wrap">
      <input
        className="input-dark"
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button type="button" className="auth-eye" onClick={onToggle} aria-label={shown ? 'Hide password' : 'Show password'}>
        {shown ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

export function LoginPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { login, backendOnline } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [remember, setRemember] = useState(true)
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const [banner, setBanner] = useState('')
  useGsapPageAnimations(scopeRef, [])

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (backendOnline === false) {
      setBanner('Backend not running — see README / run npm run dev:server.')
      return
    }
    const next = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.'
    if (!form.password) next.password = 'Enter your password.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    setBanner('')
    try {
      await login(form.email.trim(), form.password)
      // Email is a UI preference only — never store account/payment data here.
      try {
        if (remember) localStorage.setItem('ni_remember_email', form.email.trim())
        else localStorage.removeItem('ni_remember_email')
      } catch { /* storage disabled */ }
      onNavigate ? onNavigate('dashboard') : (window.location.hash = '#/dashboard')
    } catch (err) {
      const fields = err instanceof ApiError && err.fields ? err.fields : {}
      setErrors({ ...fields, form: err.message || 'Unable to sign in.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      scopeRef={scopeRef}
      onNavigate={onNavigate}
      eyebrow="SECURE SIGN IN"
      title={<>Welcome <em>back.</em></>}
      subtitle="Sign in to manage hosting, domains, invoices and support tickets."
      visual="server-users"
      footer={<>New to Next Innovations? <a href="#/register">Create an account →</a></>}
    >
      {banner ? <div className="auth-notice auth-notice--warn" role="status">{banner}</div> : null}
      <form onSubmit={submit} noValidate>
        <Field label="Email address" error={errors.email}>
          <input className="input-dark" type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" />
        </Field>
        <Field label="Password" error={errors.password}>
          <PasswordInput value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="current-password" shown={shown} onToggle={() => setShown((s) => !s)} />
        </Field>
        <div className="auth-row">
          <label className="auth-check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Remember my email</span>
          </label>
          <a className="auth-link" href="#/forgot-password">Forgot password?</a>
        </div>
        {errors.form ? <div className="auth-notice auth-notice--error" role="alert">{errors.form}</div> : null}
        <button className="btn auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in →'}</button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { register } = useAuth()
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [terms, setTerms] = useState(false)
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  useGsapPageAnimations(scopeRef, [])

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const validate = () => {
    const next = {}
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.'
    if (!/^[+\d][\d\s()-]{6,}$/.test(form.phone.trim())) next.phone = 'Enter a valid phone number.'
    if (form.password.length < 8) next.password = 'Use at least 8 characters.'
    if (form.confirmPassword !== form.password || !form.confirmPassword) next.confirmPassword = 'Passwords do not match.'
    if (!terms) next.terms = 'Please accept the terms to continue.'
    return next
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      })
      onNavigate ? onNavigate('dashboard') : (window.location.hash = '#/dashboard')
    } catch (err) {
      const fields = err instanceof ApiError && err.fields ? err.fields : {}
      setErrors({ ...fields, form: err.message || 'Registration failed.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      scopeRef={scopeRef}
      onNavigate={onNavigate}
      eyebrow="CREATE YOUR ACCOUNT"
      title={<>Let’s get <em>started.</em></>}
      subtitle="One account for every service, invoice and support request."
      footer={<>Already have an account? <a href="#/login">Sign in →</a></>}
    >
      <form onSubmit={submit} noValidate>
        <Field label="Full name" error={errors.fullName}>
          <input className="input-dark" value={form.fullName} onChange={set('fullName')} placeholder="Alex Morgan" autoComplete="name" />
        </Field>
        <div className="auth-two-col">
          <Field label="Email address" error={errors.email}>
            <input className="input-dark" type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" />
          </Field>
          <Field label="Phone number" error={errors.phone}>
            <input className="input-dark" type="tel" value={form.phone} onChange={set('phone')} placeholder="+1 555 000 1234" autoComplete="tel" />
          </Field>
        </div>
        <div className="auth-two-col">
          <Field label="Password" error={errors.password} hint="Minimum 8 characters">
            <PasswordInput value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="new-password" shown={shown} onToggle={() => setShown((s) => !s)} />
          </Field>
          <Field label="Confirm password" error={errors.confirmPassword}>
            <input className="input-dark" type={shown ? 'text' : 'password'} value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="••••••••" autoComplete="new-password" />
          </Field>
        </div>
        <label className={`auth-check auth-terms ${errors.terms ? 'has-error' : ''}`}>
          <input type="checkbox" checked={terms} onChange={(e) => { setTerms(e.target.checked); setErrors((p) => ({ ...p, terms: '' })) }} />
          <span>I agree to the <a href="#/help" onClick={(e) => e.stopPropagation()}>Terms of Service</a> and Privacy Policy.</span>
        </label>
        {errors.terms ? <div className="auth-error auth-error--standalone">⚠ {errors.terms}</div> : null}
        {errors.form ? <div className="auth-notice auth-notice--error" role="alert">{errors.form}</div> : null}
        <button className="btn auth-submit" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account →'}</button>
      </form>
    </AuthLayout>
  )
}

export function ForgotPasswordPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { forgotPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [devToken, setDevToken] = useState('')
  useGsapPageAnimations(scopeRef, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const data = await forgotPassword(email.trim())
      setSent(true)
      setDevToken(data?.devToken || '')
    } catch (err) {
      setError(err.message || 'Could not send reset instructions.')
    } finally {
      setBusy(false)
    }
  }

  const resetLink = `#/reset-password?token=${encodeURIComponent(devToken)}`

  return (
    <AuthLayout
      scopeRef={scopeRef}
      onNavigate={onNavigate}
      eyebrow="ACCOUNT RECOVERY"
      title={<>Reset your <em>password.</em></>}
      subtitle="We’ll send a secure reset link to your registered email address."
      footer={<>Remembered it? <a href="#/login">Back to sign in →</a></>}
    >
      {sent ? (
        <div className="auth-success-box">
          <span className="auth-success-icon">✓</span>
          <strong>Check your inbox</strong>
          <p>If an account exists for that email, reset instructions are on their way.</p>
          {devToken ? (
            <div className="auth-notice auth-notice--info">
              <strong>DEV_MODE reset link</strong>
              <p>Email delivery is not configured. Open <a href={resetLink}>{resetLink}</a></p>
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <Field label="Email address" error={error}>
            <input className="input-dark" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="you@company.com" autoComplete="email" />
          </Field>
          <button className="btn auth-submit" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link →'}</button>
        </form>
      )}
    </AuthLayout>
  )
}

function tokenFromHash() {
  const hash = window.location.hash || ''
  const marker = hash.indexOf('?')
  if (marker === -1) return ''
  return new URLSearchParams(hash.slice(marker + 1)).get('token') || ''
}

export function ResetPasswordPage({ onNavigate }) {
  const scopeRef = useRef(null)
  const { resetPassword } = useAuth()
  const [form, setForm] = useState(() => ({ token: tokenFromHash(), password: '', confirmPassword: '' }))
  const [shown, setShown] = useState(false)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  useGsapPageAnimations(scopeRef, [])

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.token.trim()) next.token = 'A reset token is required.'
    if (form.password.length < 8) next.password = 'Use at least 8 characters.'
    if (form.confirmPassword !== form.password || !form.confirmPassword) next.confirmPassword = 'Passwords do not match.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await resetPassword(form.token.trim(), form.password, form.confirmPassword)
      setDone(true)
    } catch (err) {
      const fields = err instanceof ApiError && err.fields ? err.fields : {}
      setErrors({ ...fields, form: err.message || 'Could not reset password.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      scopeRef={scopeRef}
      onNavigate={onNavigate}
      eyebrow="CHOOSE A NEW PASSWORD"
      title={<>Secure your <em>account.</em></>}
      subtitle="Enter the token from your reset link and choose a strong new password."
      footer={<>Need a new link? <a href="#/forgot-password">Request another →</a></>}
    >
      {done ? (
        <div className="auth-success-box">
          <span className="auth-success-icon">✓</span>
          <strong>Password updated</strong>
          <p>You can now sign in with your new password.</p>
          <a className="btn auth-submit" href="#/login">Continue to sign in →</a>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <Field label="Reset token" error={errors.token} hint="Prefilled from your reset link">
            <input className="input-dark auth-mono" value={form.token} onChange={set('token')} placeholder="Paste token" />
          </Field>
          <Field label="New password" error={errors.password} hint="Minimum 8 characters">
            <PasswordInput value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="new-password" shown={shown} onToggle={() => setShown((s) => !s)} />
          </Field>
          <Field label="Confirm new password" error={errors.confirmPassword}>
            <input className="input-dark" type={shown ? 'text' : 'password'} value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="••••••••" autoComplete="new-password" />
          </Field>
          {errors.form ? <div className="auth-notice auth-notice--error" role="alert">{errors.form}</div> : null}
          <button className="btn auth-submit" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Set new password →'}</button>
        </form>
      )}
    </AuthLayout>
  )
}
