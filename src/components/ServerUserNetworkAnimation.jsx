import { useEffect, useState } from 'react'

export default function ServerUserNetworkAnimation() {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  return (
    <div className="server-user-network" aria-hidden="true">
      <svg viewBox="0 0 900 600" role="presentation">
        <defs>
          <linearGradient id="server-panel" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#1c1e28" />
            <stop offset="1" stopColor="#090a0e" />
          </linearGradient>
          <radialGradient id="server-hub-glow">
            <stop offset="0" stopColor="#ff6a1a" stopOpacity=".4" />
            <stop offset="1" stopColor="#ff6a1a" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path className="server-network-link" d="M342 290 C386 290 408 290 444 290" />
        <path className="server-network-branch" d="M470 276 C545 240 620 174 738 174" />
        <path className="server-network-branch" d="M472 284 C560 264 642 250 738 250" />
        <path className="server-network-branch" d="M472 296 C560 316 642 332 738 332" />
        <path className="server-network-branch" d="M470 304 C545 340 620 412 738 412" />

        <circle className="server-network-glow" cx="458" cy="290" r="73" />
        <circle className="server-network-hub" cx="458" cy="290" r="23" />
        <path className="server-network-hub-mark" d="M448 290h20m-10-10v20" />

        <circle className="server-network-packet" r="5">
          {!reducedMotion ? <animateMotion dur="3.3s" repeatCount="indefinite" path="M342 290 C386 290 408 290 444 290" /> : null}
        </circle>
        <circle className="server-network-packet" r="4">
          {!reducedMotion ? <animateMotion dur="4.1s" begin="-1.7s" repeatCount="indefinite" path="M470 276 C545 240 620 174 738 174" /> : null}
        </circle>
        <circle className="server-network-packet server-network-packet--light" r="4">
          {!reducedMotion ? <animateMotion dur="4.8s" begin="-2.5s" repeatCount="indefinite" path="M470 304 C545 340 620 412 738 412" /> : null}
        </circle>

        <g className="server-rack">
          <rect className="server-rack-frame" x="125" y="185" width="220" height="210" rx="14" />
          <rect className="server-unit" x="141" y="202" width="188" height="54" rx="7" />
          <rect className="server-unit" x="141" y="263" width="188" height="54" rx="7" />
          <rect className="server-unit" x="141" y="324" width="188" height="54" rx="7" />
          <path className="server-vent" d="M160 220h48m-48 12h48m-48 12h48m-48 49h48m-48 12h48m-48 12h48m-48 49h48m-48 12h48m-48 12h48" />
          <circle className="server-light" cx="290" cy="229" r="4" />
          <circle className="server-light server-light--alt" cx="306" cy="229" r="4" />
          <circle className="server-light" cx="290" cy="290" r="4" />
          <circle className="server-light server-light--alt" cx="306" cy="290" r="4" />
          <circle className="server-light" cx="290" cy="351" r="4" />
          <circle className="server-light server-light--alt" cx="306" cy="351" r="4" />
        </g>

        <g className="server-user server-user--one">
          <circle className="user-avatar-bg" cx="775" cy="174" r="31" />
          <circle className="user-head" cx="775" cy="166" r="8" />
          <path className="user-body" d="M760 189c2-9 7-13 15-13s13 4 15 13" />
        </g>
        <g className="server-user server-user--two">
          <circle className="user-avatar-bg" cx="775" cy="250" r="31" />
          <circle className="user-head" cx="775" cy="242" r="8" />
          <path className="user-body" d="M760 265c2-9 7-13 15-13s13 4 15 13" />
        </g>
        <g className="server-user server-user--three">
          <circle className="user-avatar-bg" cx="775" cy="332" r="31" />
          <circle className="user-head" cx="775" cy="324" r="8" />
          <path className="user-body" d="M760 347c2-9 7-13 15-13s13 4 15 13" />
        </g>
        <g className="server-user server-user--four">
          <circle className="user-avatar-bg" cx="775" cy="412" r="31" />
          <circle className="user-head" cx="775" cy="404" r="8" />
          <path className="user-body" d="M760 427c2-9 7-13 15-13s13 4 15 13" />
        </g>
      </svg>
    </div>
  )
}
