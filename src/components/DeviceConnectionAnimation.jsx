import { useEffect, useState } from 'react'

export default function DeviceConnectionAnimation() {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', updatePreference)
    return () => preference.removeEventListener('change', updatePreference)
  }, [])

  return (
    <div className="device-connection" aria-hidden="true">
      <svg viewBox="0 0 900 600" role="presentation">
        <defs>
          <linearGradient id="device-screen" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#1c1e28" />
            <stop offset="1" stopColor="#090a0e" />
          </linearGradient>
          <radialGradient id="device-hub">
            <stop offset="0" stopColor="#ff6a1a" stopOpacity=".34" />
            <stop offset="1" stopColor="#ff6a1a" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path className="device-link device-link--outer" d="M302 276 C365 157 535 157 600 276" />
        <path className="device-link device-link--inner" d="M302 276 C365 157 535 157 600 276" />
        <path className="device-link device-link--return" d="M600 292 C535 410 365 410 302 292" />
        <circle className="device-hub-glow" cx="451" cy="266" r="82" />
        <circle className="device-hub" cx="451" cy="266" r="27" />
        <path className="device-hub-mark" d="M443 266h16m-8-8v16" />
        <circle className="device-packet" cx="302" cy="276" r="5">
          {!reducedMotion ? <animateMotion dur="3.8s" repeatCount="indefinite" path="M302 276 C365 157 535 157 600 276" /> : null}
        </circle>
        <circle className="device-packet device-packet--secondary" cx="600" cy="292" r="4">
          {!reducedMotion ? <animateMotion dur="4.6s" begin="-2.1s" repeatCount="indefinite" path="M600 292 C535 410 365 410 302 292" /> : null}
        </circle>

        <g className="device-laptop">
          <rect x="112" y="214" width="207" height="139" rx="12" fill="url(#device-screen)" />
          <rect x="120" y="222" width="191" height="123" rx="7" />
          <path className="device-screen-line" d="M137 245h61m-61 13h36m-36 35h72m-72 13h48" />
          <circle className="device-screen-dot" cx="277" cy="246" r="5" />
          <path className="device-laptop-base" d="M98 361h235l-16 17H115z" />
          <path className="device-laptop-detail" d="M204 362h25" />
        </g>

        <g className="device-desktop">
          <rect x="581" y="198" width="212" height="157" rx="12" fill="url(#device-screen)" />
          <rect x="590" y="207" width="194" height="139" rx="7" />
          <path className="device-screen-line" d="M610 230h63m-63 13h39m-39 35h72m-72 13h49" />
          <circle className="device-screen-dot" cx="750" cy="231" r="5" />
          <path className="device-monitor-stand" d="M678 356v29m-36 6h72" />
          <path className="device-monitor-base" d="M635 391h86" />
        </g>

        <circle className="device-node" cx="302" cy="276" r="7" />
        <circle className="device-node" cx="600" cy="276" r="7" />
        <circle className="device-spark" cx="450" cy="121" r="3" />
        <circle className="device-spark device-spark--two" cx="454" cy="433" r="3" />
      </svg>
    </div>
  )
}
