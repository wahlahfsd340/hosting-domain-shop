import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export function useGsapPageAnimations(scopeRef, keyDeps = []) {
  useEffect(() => {
    const scope = scopeRef.current
    if (!scope) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const isNarrowViewport = window.matchMedia('(max-width: 600px)').matches

    const ctx = gsap.context(() => {
      // Hero / Page Header staggered entrance
      const heroTargets = scope.querySelectorAll('.gsap-hero')
      if (heroTargets.length) {
        gsap.from(heroTargets, {
          y: 26,
          opacity: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        })
      }

      // Scroll-triggered reveal cards & blocks
      scope.querySelectorAll('.gsap-stagger-group').forEach((group) => {
        const items = group.querySelectorAll('.gsap-item')
        if (!items.length) return
        gsap.from(items, {
          y: 28,
          opacity: 0,
          duration: 0.6,
          stagger: 0.07,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: group,
            start: 'top 86%',
            once: true,
          },
        })
      })

      // Single reveal elements
      scope.querySelectorAll('.gsap-reveal').forEach((el) => {
        gsap.from(el, {
          y: 24,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        })
      })

      scope.querySelectorAll('.gsap-scroll-item').forEach((el) => {
        gsap.from(el, {
          y: 34,
          scale: 0.96,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 82%',
            once: true,
          },
        })
      })

      // Core advantages: one scroll-linked card reveal after another.
      const advantageGrid = scope.querySelector('.advantage-scroll')
      if (advantageGrid) {
        const cards = [...advantageGrid.querySelectorAll('.advantage-card')]
        gsap.timeline({
          scrollTrigger: {
            trigger: advantageGrid,
            start: 'top 78%',
            end: 'bottom 38%',
            scrub: 1,
          },
        }).from(cards, {
          y: 54,
          scale: 0.94,
          opacity: 0,
          duration: 1,
          stagger: 0.34,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        })
      }

      // Promotional cards travel inward while the center line expands.
      const dealsFlow = scope.querySelector('.deals-flow')
      if (dealsFlow) {
        gsap.timeline({
          scrollTrigger: {
            trigger: dealsFlow,
            start: 'top 82%',
            end: 'bottom 58%',
            scrub: 0.8,
          },
        })
          .fromTo(dealsFlow.querySelector('.deals-center-line'), { scaleX: 0 }, {
            scaleX: 1,
            duration: 0.7,
            ease: 'power2.out',
          })
          .from(dealsFlow.querySelectorAll('.deal-card'), {
            x: (index) => (isNarrowViewport ? 0 : index % 2 === 0 ? -150 : 150),
            y: isNarrowViewport ? 32 : 25,
            opacity: 0,
            scale: 0.96,
            duration: 1,
            stagger: 0.28,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }, 0.12)
      }

      // Domain cards slide in from alternating sides as the center line follows scroll.
      scope.querySelectorAll('.domain-scroll-flow, .domain-studio-flow').forEach((domainFlow) => {
        const domainCards = domainFlow.querySelectorAll('.domain-result-card, .domain-extension-card')
        const domainLine = domainFlow.querySelector('.domain-center-line')
        if (domainCards.length && domainLine) {
          const timeline = gsap.timeline({
            scrollTrigger: {
              trigger: domainFlow,
              start: 'top 82%',
              end: 'bottom 35%',
              scrub: 0.8,
            },
          })

          timeline.fromTo(domainLine, { scaleY: 0 }, {
            scaleY: 1,
            duration: 1,
            ease: 'none',
          })
          timeline.fromTo(domainCards, {
            translate: (index) => (isNarrowViewport ? '0px 0px' : index % 2 === 0 ? '-140px 0px' : '140px 0px'),
            y: isNarrowViewport ? 32 : 25,
            opacity: 0,
          }, {
            translate: '0px 0px',
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.12,
            ease: 'power2.out',
          }, 0.08)
        }
      })

      // Help-stage cards: alternating left/right slide-ins.
      scope.querySelectorAll('.stage-card').forEach((card) => {
        gsap.from(card, {
          x: isNarrowViewport ? 0 : card.classList.contains('stage-from-left') ? -130 : 130,
          y: 22,
          scale: 0.96,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: card,
            start: 'top 88%',
            once: true,
          },
        })
      })

      // Animated metric counters
      scope.querySelectorAll('[data-count]').forEach((el) => {
        const raw = el.getAttribute('data-count') || '0'
        const target = parseFloat(raw)
        const suffix = el.getAttribute('data-suffix') || ''
        const decimals = raw.includes('.') ? 2 : 0
        const obj = { val: 0 }
        gsap.to(obj, {
          val: target,
          duration: 1.4,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent =
              decimals > 0
                ? obj.val.toFixed(decimals) + suffix
                : Math.round(obj.val).toLocaleString() + suffix
          },
        })
      })
    }, scope)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, keyDeps)
}

/**
 * GSAP polish for the WHM/cPanel "Login to cPanel" action in the client area.
 * The Three.js portal orb already provides the ambient 3D layer; this adds
 * tactile hover/press motion and a pulsing status dot to the CTA itself.
 */
export function useCpanelButtonAnimations(scopeRef, keyDeps = []) {
  useEffect(() => {
    const scope = scopeRef.current
    if (!scope || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const buttons = [...scope.querySelectorAll('.portal-cpanel-btn')]
    if (!buttons.length) return undefined

    const cleanups = []
    const tweens = []

    buttons.forEach((button) => {
      const enter = () => tweens.push(gsap.to(button, { y: -2, scale: 1.02, duration: 0.22, ease: 'power2.out' }))
      const leave = () => tweens.push(gsap.to(button, { y: 0, scale: 1, duration: 0.28, ease: 'power2.out' }))
      const press = () => tweens.push(gsap.to(button, { scale: 0.97, duration: 0.1, ease: 'power1.out' }))

      button.addEventListener('mouseenter', enter)
      button.addEventListener('mouseleave', leave)
      button.addEventListener('mousedown', press)
      button.addEventListener('mouseup', enter)
      cleanups.push(() => {
        button.removeEventListener('mouseenter', enter)
        button.removeEventListener('mouseleave', leave)
        button.removeEventListener('mousedown', press)
        button.removeEventListener('mouseup', enter)
      })

      const dot = button.querySelector('.portal-cpanel-dot')
      if (dot) tweens.push(gsap.to(dot, { scale: 1.3, opacity: 0.65, repeat: -1, yoyo: true, duration: 0.9, ease: 'sine.inOut' }))
    })

    return () => {
      cleanups.forEach((fn) => fn())
      tweens.forEach((tween) => tween.kill())
      gsap.set(buttons, { clearProps: 'transform,opacity' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, keyDeps)
}
