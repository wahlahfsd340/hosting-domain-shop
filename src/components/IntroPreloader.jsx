import { useEffect, useRef } from 'react'
import '../styles/intro-fonts.css'
import '../styles/intro-preloader.css'

/* ==========================================================================
   NEXT INNOVATION — Cinematic Intro Preloader (React port)
   ~3.9s choreography:
     0.00 – 0.80s  laser draws · counter 00 → 100
     0.80 – 2.06s  NEXT (white) + INNOVATION (orange glow) rise letter by letter,
                   tagline fades in
     2.06 – 2.82s  brand locked · shimmer sweep · laser pulse
     2.82 – 2.98s  stage + HUD fade, orange seam ignites
     2.98 – 3.88s  curtains split with cubic-bezier(0.77, 0, 0.175, 1), site revealed
     3.88s         preloader hidden (display:none) · scroll unlocked
   Public API: window.NextInnovationIntro.{ play(), skip(), isPlaying(), timeline }
   Events:     window "nextinnovation:introstart" / "nextinnovation:introcomplete"
   Replay:     any element with [data-replay-intro]
   ========================================================================== */

/* Master timeline (milliseconds). CSS animation delays mirror these values. */
const TIMELINE = {
  init: 800, // laser draws · counter 00 → 100
  hold: 2060, // brand locked · light sweep + laser pulse
  exit: 2820, // stage + HUD fade, seam ignites
  split: 2980, // curtain panels split with cubic-bezier(0.77, 0, 0.175, 1)
  complete: 3880, // preloader hidden, scroll unlocked, site revealed
}

const STATES = ['is-running', 'is-holding', 'is-exiting', 'is-splitting', 'is-done']
const SEEN_KEY = 'ni-intro-seen'

/* Brand words + letter stagger indices (one extra beat between the words).
   Rendered declaratively so React owns the markup; the shimmer overlay is a
   second <BrandRow /> that CSS masks with a moving diagonal light band. */
const BRAND_WORDS = (() => {
  const words = [
    { text: 'NEXT', className: 'ni-word ni-word--next' },
    { text: 'INNOVATION', className: 'ni-word ni-word--innovation' },
  ]
  let index = 0
  return words.map((word, wordIndex) => {
    const letters = word.text.split('').map((char) => {
      const item = { char, index }
      index += 1
      return item
    })
    if (wordIndex < words.length - 1) index += 1
    return { ...word, letters }
  })
})()

function BrandRow() {
  return (
    <span className="ni-brand__row" aria-hidden="true">
      {BRAND_WORDS.map((word) => (
        <span key={word.text} className={word.className} data-text={word.text}>
          {word.letters.map((letter) => (
            <span key={letter.index} className="ni-letter" style={{ '--i': letter.index }}>
              <span className="ni-letter__inner">{letter.char}</span>
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

export default function IntroPreloader({ oncePerSession = false }) {
  const preloaderRef = useRef(null)
  const counterRef = useRef(null)
  const barRef = useRef(null)
  const statusRef = useRef(null)

  useEffect(() => {
    const preloader = preloaderRef.current
    if (!preloader) return undefined

    const html = document.documentElement
    const body = document.body
    const counterEl = counterRef.current
    const barEl = barRef.current
    const statusEl = statusRef.current
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const once = oncePerSession || preloader.hasAttribute('data-once-per-session')

    const timers = []
    let rafId = 0
    let playing = false
    let disposed = false

    /* ----------------------------------------------------------------------
       Helpers
       ---------------------------------------------------------------------- */

    const later = (fn, ms) => {
      const id = window.setTimeout(fn, ms)
      timers.push(id)
      return id
    }

    const clearTimers = () => {
      timers.forEach((id) => window.clearTimeout(id))
      timers.length = 0
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const emit = (name) => {
      try {
        window.dispatchEvent(new CustomEvent(name, { detail: { timeline: TIMELINE } }))
      } catch {
        /* CustomEvent is supported in every modern browser — fail silently. */
      }
    }

    /* ----------------------------------------------------------------------
       Counter + progress bar
       ---------------------------------------------------------------------- */

    const setProgress = (value) => {
      const clamped = Math.max(0, Math.min(100, value))
      if (counterEl) counterEl.textContent = String(Math.round(clamped)).padStart(2, '0')
      if (barEl) barEl.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`
    }

    const runCounter = (duration) => {
      if (rafId) window.cancelAnimationFrame(rafId)
      setProgress(0)

      let startTime = null

      const tick = (now) => {
        if (disposed) return
        if (startTime === null) startTime = now
        const t = Math.min(1, (now - startTime) / duration)
        const eased = 1 - Math.pow(1 - t, 3) // easeOutCubic — fast, then settles at 100
        setProgress(eased * 100)

        if (t < 1) {
          rafId = window.requestAnimationFrame(tick)
        } else {
          rafId = 0
          setProgress(100)
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    /* ----------------------------------------------------------------------
       Status line
       ---------------------------------------------------------------------- */

    const setStatus = (text, animate) => {
      if (!statusEl || statusEl.textContent === text) return
      statusEl.classList.remove('is-swap')
      statusEl.textContent = text

      if (animate !== false) {
        /* Force a reflow so the small swap animation can restart */
        void statusEl.offsetWidth
        statusEl.classList.add('is-swap')
      }
    }

    /* ----------------------------------------------------------------------
       Scroll lock + reveal state
       ---------------------------------------------------------------------- */

    const lockScroll = () => {
      html.classList.add('ni-loading')
      body.classList.add('ni-loading')
      body.classList.remove('ni-loaded')
    }

    const unlockScroll = () => {
      html.classList.remove('ni-loading')
      body.classList.remove('ni-loading')
      body.classList.add('ni-loaded')
    }

    /* Hide completely so the preloader can never block clicks */
    const hideInstantly = () => {
      preloader.classList.add('is-done')
      preloader.hidden = true
      preloader.style.display = 'none'
      preloader.setAttribute('aria-hidden', 'true')
      unlockScroll()
    }

    /* ----------------------------------------------------------------------
       Finish / Play / Skip
       ---------------------------------------------------------------------- */

    const finish = () => {
      clearTimers()
      playing = false
      hideInstantly()
      emit('nextinnovation:introcomplete')
    }

    const play = () => {
      if (playing) return

      clearTimers()
      playing = true

      /* Reset to frame zero (instant jump even though the site uses smooth scroll) */
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      } catch {
        window.scrollTo(0, 0)
      }

      preloader.hidden = false
      preloader.removeAttribute('hidden')
      preloader.style.display = ''
      preloader.setAttribute('aria-hidden', 'false')
      preloader.classList.remove(...STATES)

      lockScroll()
      setProgress(0)
      setStatus('INITIALIZING CORE', false)

      emit('nextinnovation:introstart')

      /* Accessibility: respectfully skip the cinematic sequence */
      if (reducedMotion.matches) {
        setProgress(100)
        setStatus('SYSTEM READY', false)
        finish()
        return
      }

      /* Force the browser to paint the reset frame before starting */
      void preloader.offsetWidth

      preloader.classList.add('is-running')
      runCounter(TIMELINE.init)

      later(() => setStatus('RENDERING INTERFACE', true), 840)

      later(() => {
        preloader.classList.add('is-holding')
        setStatus('SYSTEM READY', true)
      }, TIMELINE.hold)

      later(() => {
        preloader.classList.add('is-exiting')
        setStatus('DEPLOYING', true)
      }, TIMELINE.exit)

      later(() => {
        preloader.classList.add('is-splitting')
        /* Reveal the website while the curtain opens (scroll stays locked until finish) */
        body.classList.add('ni-loaded')
      }, TIMELINE.split)

      later(finish, TIMELINE.complete)
    }

    const skip = () => {
      if (playing) finish()
    }

    /* ----------------------------------------------------------------------
       Replay button delegation + public API
       ---------------------------------------------------------------------- */

    const onDocumentClick = (event) => {
      const trigger = event.target && event.target.closest ? event.target.closest('[data-replay-intro]') : null
      if (!trigger) return
      event.preventDefault()
      play()
    }
    document.addEventListener('click', onDocumentClick)

    const api = {
      play,
      skip,
      isPlaying: () => playing,
      timeline: TIMELINE,
    }
    window.NextInnovationIntro = api

    /* ----------------------------------------------------------------------
       Boot — optional once-per-session skip, wait for fonts, then play
       ---------------------------------------------------------------------- */

    const hasSeenIntro = () => {
      if (!once) return false
      try {
        return window.sessionStorage.getItem(SEEN_KEY) === '1'
      } catch {
        return false
      }
    }

    const markIntroSeen = () => {
      if (!once) return
      try {
        window.sessionStorage.setItem(SEEN_KEY, '1')
      } catch {
        /* Private mode / storage disabled — just play the intro normally. */
      }
    }

    const waitForFonts = () => {
      if (!document.fonts || !document.fonts.ready) return Promise.resolve()

      const fontLoad = Promise.all([
        document.fonts.load('700 1em "Space Grotesk"'),
        document.fonts.load('500 1em "JetBrains Mono"'),
      ]).then(() => document.fonts.ready)

      const timeout = new Promise((resolve) => {
        window.setTimeout(resolve, 500)
      })

      return Promise.race([fontLoad, timeout]).catch(() => {})
    }

    if (hasSeenIntro()) {
      hideInstantly()
    } else {
      markIntroSeen()
      lockScroll()
      waitForFonts().then(() => {
        if (disposed) return
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!disposed) play()
          })
        })
      })
    }

    /* ----------------------------------------------------------------------
       Cleanup (safe under React StrictMode / HMR)
       ---------------------------------------------------------------------- */

    return () => {
      disposed = true
      clearTimers()
      document.removeEventListener('click', onDocumentClick)
      if (window.NextInnovationIntro === api) delete window.NextInnovationIntro
      html.classList.remove('ni-loading')
      body.classList.remove('ni-loading')
    }
    // oncePerSession is the only prop; the timeline is driven imperatively.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oncePerSession])

  return (
    <div
      className="ni-preloader"
      id="ni-preloader"
      ref={preloaderRef}
      role="status"
      aria-live="polite"
      aria-label="Loading Next Innovation"
      {...(oncePerSession ? { 'data-once-per-session': '' } : {})}
    >
      {/* Top curtain */}
      <div className="ni-panel ni-panel--top">
        <div className="ni-bg ni-bg--top">
          <div className="ni-grid" />
          <div className="ni-glow" />
          <div className="ni-grain" />
        </div>

        <div className="ni-hud ni-hud--tl">
          <span className="ni-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M4.6 19V5h2.5l9.4 9.45V5h2.9v14h-2.5L7.5 9.55V19H4.6Z" fill="currentColor" />
              <circle cx="19.4" cy="5.2" r="1.8" fill="currentColor" />
            </svg>
          </span>
          <span className="ni-hud__stack">
            <span className="ni-hud__title">NEXT INNOVATION</span>
            <span className="ni-hud__sub">AI &amp; SOFTWARE STUDIO</span>
          </span>
        </div>

        <div className="ni-hud ni-hud--tr">
          <span className="ni-live-dot" />
          <span>AI × SOFTWARE</span>
          <span className="ni-hud__sep">/</span>
          <span className="ni-hud__dim ni-hud__optional">EST. 2026</span>
        </div>

        <div className="ni-panel__edge" />
      </div>

      {/* Bottom curtain */}
      <div className="ni-panel ni-panel--bottom">
        <div className="ni-bg ni-bg--bottom">
          <div className="ni-grid" />
          <div className="ni-glow" />
          <div className="ni-grain" />
        </div>

        <div className="ni-hud ni-hud--bl">
          <span className="ni-status">
            <span className="ni-status__dot" />
            <span className="ni-status__prefix">SYS.01</span>
            <span className="ni-status__text" id="ni-status-text" ref={statusRef}>
              INITIALIZING CORE
            </span>
            <span className="ni-status__cursor" />
          </span>
        </div>

        <div className="ni-hud ni-hud--br">
          <div className="ni-counter">
            <div className="ni-counter__meta">
              <span>LOADING</span>
              <span>NI—26</span>
            </div>
            <div className="ni-counter__value" aria-hidden="true">
              <span id="ni-progress-value" ref={counterRef}>
                00
              </span>
              <span className="ni-counter__unit">%</span>
            </div>
            <div className="ni-progress" aria-hidden="true">
              <span className="ni-progress__bar" id="ni-progress-bar" ref={barRef} />
            </div>
          </div>
        </div>

        <div className="ni-panel__edge" />
      </div>

      {/* Center stage */}
      <div className="ni-stage">
        <div className="ni-brand-wrap">
          <h1 className="ni-brand" aria-label="Next Innovation">
            <BrandRow />
            <span className="ni-brand__shine" aria-hidden="true">
              <BrandRow />
            </span>
          </h1>
        </div>

        <div className="ni-laser" aria-hidden="true">
          <span className="ni-laser__aura" />
          <span className="ni-laser__beam" />
          <span className="ni-laser__node" />
          <span className="ni-laser__end ni-laser__end--l" />
          <span className="ni-laser__end ni-laser__end--r" />
        </div>

        <div className="ni-tagline" aria-hidden="true">
          <span className="ni-tagline__rule ni-tagline__rule--l" />
          <span className="ni-tagline__text">
            <span>Building</span>
            <i className="ni-tagline__spark" />
            <span>The Future</span>
          </span>
          <span className="ni-tagline__rule ni-tagline__rule--r" />
        </div>
      </div>
    </div>
  )
}
