import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { isLandAt } from '../data/worldLandMask'
import '../styles/global-network-globe.css'

/* ============================================================================
   GLOBAL NETWORK GLOBE — premium Three.js datacenter visual
   ----------------------------------------------------------------------------
   • Dot-matrix Earth built from an offline Natural Earth land mask (no assets)
   • Fresnel atmosphere + HDR bloom (UnrealBloomPass) for a cinematic glow
   • 6 datacenter beacons with pulse rings, light beams and projected HUD labels
   • Animated great-circle arcs with comet packets from the active hub
   • Drag to rotate (with inertia), hover + click hubs/labels to focus a region
   • Ping wave (pulseSignal prop) sweeps across the globe and super-charges arcs
   • Pauses off-screen, respects prefers-reduced-motion, full WebGL fallback
   ========================================================================== */

const ORANGE = 0xff6a1a
const CAMERA_FOV = 35
const CAMERA_Z = 5.35
const GLOBE_RADIUS = 1.16
const GLOBE_Y = 0.2
const FOCUS_YAW_OFFSET = 0.09
const DRAG_YAW = 0.0052
const DRAG_PITCH = 0.0044
const BLOOM_STRENGTH = 0.32
const BLOOM_RADIUS = 0.46
const BLOOM_THRESHOLD = 0.44

export const DEFAULT_GLOBE_HUBS = [
  { id: 'nyc', code: 'NYC', city: 'New York', region: 'US-East', lat: 40.71, lon: -74.0, basePing: 14 },
  { id: 'lon', code: 'LON', city: 'London', region: 'UK-Core', lat: 51.5, lon: -0.12, basePing: 22 },
  { id: 'fra', code: 'FRA', city: 'Frankfurt', region: 'EU-Central', lat: 50.11, lon: 8.68, basePing: 19 },
  { id: 'dxb', code: 'DXB', city: 'Dubai', region: 'ME-Hub', lat: 25.2, lon: 55.27, basePing: 28 },
  { id: 'sgp', code: 'SGP', city: 'Singapore', region: 'AP-South', lat: 1.35, lon: 103.82, basePing: 34 },
  { id: 'tyo', code: 'TYO', city: 'Tokyo', region: 'AP-East', lat: 35.68, lon: 139.69, basePing: 38 },
]

/* ------------------------------ tiny helpers ------------------------------ */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const fract = (v) => v - Math.floor(v)
const degToRad = THREE.MathUtils.degToRad
const radToDeg = THREE.MathUtils.radToDeg
const shortestAngle = (a) => {
  const twoPi = Math.PI * 2
  return ((((a + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI
}
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Geographic (lat, lon) → position on a sphere of radius r (lon 0 faces +Z). */
function latLonToVec3(lat, lon, r) {
  const la = degToRad(lat)
  const lo = degToRad(lon)
  const c = Math.cos(la)
  return new THREE.Vector3(r * c * Math.sin(lo), r * Math.sin(la), r * c * Math.cos(lo))
}

/** Soft radial glow texture used by every additive sprite (halos, comets, beacons). */
function createGlowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.16, 'rgba(255,255,255,0.88)')
  g.addColorStop(0.38, 'rgba(255,255,255,0.36)')
  g.addColorStop(0.68, 'rgba(255,255,255,0.08)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/* ------------------------------- shaders ---------------------------------- */

const BG_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 1.0, 1.0);
  }
`

const BG_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uAspect;
  uniform float uHeat;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec2 p = vUv - 0.5;
    p.x *= uAspect;
    float d = length(p);

    // Deep space base with a cool steel-blue nebula
    vec3 col = vec3(0.0045, 0.006, 0.012);
    col += vec3(0.018, 0.036, 0.078) * exp(-d * 2.6) * 0.62;

    // Warm core glow behind the globe (reacts to ping wave)
    col += vec3(0.80, 0.235, 0.04) * exp(-d * 4.6) * (0.085 + uHeat * 0.045);

    // Vignette frames the stage
    col *= 1.0 - smoothstep(0.42, 1.0, d) * 0.55;

    // Dithering to kill banding on dark gradients
    col += (hash(gl_FragCoord.xy + fract(uTime) * 13.0) - 0.5) * 0.0042;

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);
    vColor = aColor;
    vAlpha = twinkle;
    gl_PointSize = aSize * uScale / max(0.5, -mv.z);
  }
`

const STAR_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.08, d);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`

const SPHERE_VERT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vLocal = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const SPHERE_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uActive;
  uniform float uHeat;
  varying vec3 vLocal;
  varying vec3 vNormalV;
  varying vec3 vViewDir;

  void main() {
    float ndv = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 3.0);

    // Deep ocean: almost black with a soft top light
    float up = smoothstep(-0.9, 0.95, vLocal.y);
    vec3 col = mix(vec3(0.0025, 0.0038, 0.009), vec3(0.011, 0.018, 0.04), up);

    // Cool rim separates the sphere from the backdrop
    col += vec3(0.06, 0.12, 0.27) * fres * 0.32;

    // Warm "network heat" hugging the active hub
    float ang = acos(clamp(dot(vLocal, normalize(uActive)), -1.0, 1.0));
    float heat = smoothstep(1.05, 0.0, ang);
    col += vec3(0.95, 0.28, 0.045) * heat * (0.036 + uHeat * 0.04);

    // Orange fresnel kiss on the limb
    col += vec3(1.0, 0.28, 0.05) * pow(1.0 - ndv, 5.4) * 0.16;

    gl_FragColor = vec4(col, 1.0);
  }
`

const DOTS_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uScale;
  uniform vec3 uActiveWorld;
  uniform float uPulseR;
  uniform float uPulse;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;

    vec3 wn = normalize(mat3(modelMatrix) * normalize(position));
    float ang = acos(clamp(dot(wn, uActiveWorld), -1.0, 1.0));
    float near = smoothstep(0.95, 0.0, ang);

    // Expanding ping wave measured in radians around the active hub
    float wave = smoothstep(0.18, 0.0, abs(ang - uPulseR)) * uPulse;

    vec3 c = mix(aColor, vec3(1.0, 0.3, 0.05), near * 0.85);
    c *= 0.44 + near * 0.95 + wave * 1.35;
    c += vec3(1.0, 0.36, 0.085) * wave * 0.85;

    vColor = c;
    vAlpha = clamp(0.72 + near * 0.24 + wave * 0.3, 0.0, 1.0);

    // Tiny breathing so the matrix feels alive
    float breathe = 1.0 + 0.07 * sin(uTime * 1.6 + position.y * 7.0 + position.x * 5.0);
    gl_PointSize = aSize * uScale * breathe * (1.0 + near * 0.42 + wave * 0.6) / max(0.1, -mv.z);
  }
`

const DOTS_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.14, d);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`

const ATMO_VERT = /* glsl */ `
  varying vec3 vViewPos;
  varying vec3 vNormalV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    vNormalV = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`

const ATMO_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uColorWarm;
  uniform vec3 uColorCool;
  uniform float uIntensity;
  uniform float uSilhouette;
  varying vec3 vViewPos;
  varying vec3 vNormalV;

  void main() {
    // Radial shell glow: a tight luminous ring hugging the silhouette.
    float r = length(vViewPos.xy) / ${(GLOBE_RADIUS * 1.17).toFixed(4)};
    float glow = smoothstep(uSilhouette - 0.05, uSilhouette + 0.008, r) * (1.0 - smoothstep(uSilhouette + 0.012, 1.0, r));
    glow = pow(clamp(glow, 0.0, 1.0), 2.1);

    // Cool upper rim, warm orange lower rim -> premium two-tone atmosphere
    float warmMix = smoothstep(-0.45, 0.4, glow) * (0.82 + 0.18 * clamp(vViewPos.y * 0.4 + 0.5, 0.0, 1.0));
    vec3 col = mix(uColorCool, uColorWarm, warmMix);

    gl_FragColor = vec4(col * glow * 0.62 * uIntensity, 1.0);
  }
`

const ARC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const ARC_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uProgress;
  uniform float uBoost;
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float x = vUv.x;
    float reveal = 1.0 - smoothstep(uProgress - 0.07, uProgress, x);
    if (reveal <= 0.001) discard;

    float speed = 0.34 + uBoost * 0.5;

    // Comet 1 — bright head with a fading tail riding the arc
    float c1 = fract(x - uTime * speed + uSeed + 10.0);
    float comet1 = smoothstep(0.72, 1.0, c1);
    comet1 = comet1 * comet1 * comet1;

    // Comet 2 — smaller, slightly faster echo
    float c2 = fract(x - uTime * speed * 1.18 + uSeed + 10.48);
    float comet2 = smoothstep(0.80, 1.0, c2);
    comet2 = comet2 * comet2;

    float comet = max(comet1, comet2 * 0.68);

    float base = (0.42 + 0.1 * sin(x * 3.14159265)) * (0.85 + uBoost * 0.75);
    float intensity = base + comet * (1.9 + uBoost * 1.45);

    vec3 col = mix(uColorA, uColorB, clamp(comet * 1.3 + 0.06, 0.0, 1.0));

    float endFade = 1.0 - smoothstep(0.955, 1.0, x) * 0.6;
    gl_FragColor = vec4(col * intensity * reveal * endFade, 1.0);
  }
`

/* ================================ component ================================ */

export default function GlobalNetworkGlobe({
  hubs = DEFAULT_GLOBE_HUBS,
  activeHubId = null,
  onSelectHub = null,
  pulseSignal = 0,
  latencyById = null,
  showLabels = true,
  interactive = true,
  autoCycle = true,
  className = '',
}) {
  const mountRef = useRef(null)
  const labelEls = useRef({})
  const liveRef = useRef(null)
  const apiRef = useRef(null)
  const [fallback, setFallback] = useState(false)

  // Always expose the latest props to the render loop without re-initialising WebGL.
  liveRef.current = { hubs, activeHubId, onSelectHub, pulseSignal, latencyById, showLabels, interactive, autoCycle }

  const hubSignature = hubs.map((h) => `${h.id}:${h.lat}:${h.lon}`).join('|')

  useEffect(() => {
    const container = mountRef.current
    const root = container ? container.parentElement : null
    if (!container || !root) return undefined

    const currentHubs = (liveRef.current.hubs && liveRef.current.hubs.length ? liveRef.current.hubs : DEFAULT_GLOBE_HUBS).filter(
      (h) => Number.isFinite(h.lat) && Number.isFinite(h.lon),
    )
    if (!currentHubs.length) return undefined

    /* ----------------------------- renderer ------------------------------ */
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false })
    } catch {
      setFallback(true)
      return undefined
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lowPower = typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4
    const maxDpr = lowPower ? 1.35 : 2

    let width = Math.max(1, container.clientWidth || 560)
    let height = Math.max(1, container.clientHeight || 420)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr))
    renderer.setSize(width, height, false)
    renderer.setClearColor(0x05070c, 1)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06
    renderer.outputColorSpace = THREE.SRGBColorSpace

    const canvas = renderer.domElement
    canvas.className = 'gng-webgl'
    canvas.setAttribute('aria-hidden', 'true')
    container.appendChild(canvas)

    /* ------------------------- post-processing --------------------------- */
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, width / height, 0.1, 80)
    camera.position.set(0, 0.06, CAMERA_Z)
    camera.lookAt(0, 0.02, 0)

    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD)
    composer.addPass(bloomPass)
    composer.addPass(new OutputPass())

    /* --------------------------- shared assets --------------------------- */
    const glowTex = createGlowTexture()
    const ORANGE_LINEAR = new THREE.Color(ORANGE)
    const WHITE_WARM = new THREE.Color(0xffbe8a)

    /* --------------------------- backdrop quad --------------------------- */
    const bgGeo = new THREE.PlaneGeometry(1, 1)
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: BG_VERT,
      fragmentShader: BG_FRAG,
      uniforms: { uTime: { value: 0 }, uAspect: { value: width / height }, uHeat: { value: 0 } },
      depthTest: false,
      depthWrite: false,
    })
    const bgMesh = new THREE.Mesh(bgGeo, bgMat)
    bgMesh.frustumCulled = false
    bgMesh.renderOrder = -100
    scene.add(bgMesh)

    /* ------------------------------ starfield ---------------------------- */
    const starCount = 190
    const starPositions = new Float32Array(starCount * 3)
    const starColors = new Float32Array(starCount * 3)
    const starSizes = new Float32Array(starCount)
    const starPhases = new Float32Array(starCount)
    const starSpeeds = new Float32Array(starCount)
    const starCool = new THREE.Color(0x9fc0ff)
    const starWarm = new THREE.Color(0xffa25a)
    for (let i = 0; i < starCount; i += 1) {
      const behind = i < starCount * 0.82
      starPositions[i * 3] = (Math.random() - 0.5) * 15
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 9
      starPositions[i * 3 + 2] = behind ? -1.6 - Math.random() * 7.5 : 0.6 + Math.random() * 2.6
      const isWarm = Math.random() < 0.22
      const c = isWarm ? starWarm : starCool
      const b = 0.22 + Math.random() * 0.48
      starColors[i * 3] = c.r * b
      starColors[i * 3 + 1] = c.g * b
      starColors[i * 3 + 2] = c.b * b
      starSizes[i] = 0.018 + Math.random() * 0.044
      starPhases[i] = Math.random() * Math.PI * 2
      starSpeeds[i] = 0.35 + Math.random() * 1.5
    }
    const starsGeo = new THREE.BufferGeometry()
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
    starsGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3))
    starsGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1))
    starsGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1))
    starsGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeeds, 1))
    const starsMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const stars = new THREE.Points(starsGeo, starsMat)
    stars.frustumCulled = false
    const starGroup = new THREE.Group()
    starGroup.add(stars)
    scene.add(starGroup)

    /* ------------------------------ globe root --------------------------- */
    const globeRoot = new THREE.Group()
    globeRoot.position.y = GLOBE_Y
    scene.add(globeRoot)

    const globeGroup = new THREE.Group() // rotated by focus / drag (Euler XYZ: Ry then Rx)
    globeRoot.add(globeGroup)

    // Wide orange aura behind the sphere
    const auraMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(0.95, 0.3, 0.065),
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const aura = new THREE.Sprite(auraMat)
    aura.scale.set(4.9, 4.9, 1)
    aura.position.set(0, 0, -0.35)
    globeRoot.add(aura)

    /* ------------------------------ ocean sphere ------------------------- */
    const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 72)
    const sphereMat = new THREE.ShaderMaterial({
      vertexShader: SPHERE_VERT,
      fragmentShader: SPHERE_FRAG,
      uniforms: { uActive: { value: new THREE.Vector3(0, 0, 1) }, uHeat: { value: 0 } },
    })
    const ocean = new THREE.Mesh(sphereGeo, sphereMat)
    globeGroup.add(ocean)

    /* ------------------------------ graticule ---------------------------- */
    const graticulePositions = []
    const GRAT_R = GLOBE_RADIUS + 0.002
    const GRAT_SEG = 96
    ;[-60, -30, 0, 30, 60].forEach((lat) => {
      const y = GRAT_R * Math.sin(degToRad(lat))
      const r = GRAT_R * Math.cos(degToRad(lat))
      for (let i = 0; i < GRAT_SEG; i += 1) {
        const a0 = (i / GRAT_SEG) * Math.PI * 2
        const a1 = ((i + 1) / GRAT_SEG) * Math.PI * 2
        graticulePositions.push(r * Math.sin(a0), y, r * Math.cos(a0), r * Math.sin(a1), y, r * Math.cos(a1))
      }
    })
    for (let lon = -180; lon < 180; lon += 30) {
      const HALF = 48
      for (let i = 0; i < HALF; i += 1) {
        const la0 = -90 + (i / HALF) * 180
        const la1 = -90 + ((i + 1) / HALF) * 180
        const p0 = latLonToVec3(la0, lon, GRAT_R)
        const p1 = latLonToVec3(la1, lon, GRAT_R)
        graticulePositions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z)
      }
    }
    const graticuleGeo = new THREE.BufferGeometry()
    graticuleGeo.setAttribute('position', new THREE.Float32BufferAttribute(graticulePositions, 3))
    const graticuleMat = new THREE.LineBasicMaterial({
      color: 0x8fa2c6,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const graticule = new THREE.LineSegments(graticuleGeo, graticuleMat)
    globeGroup.add(graticule)

    /* ------------------------- dotted land matrix ------------------------ */
    const hubDirs = currentHubs.map((h) => latLonToVec3(h.lat, h.lon, 1))
    const dotCandidates = 12000
    const dotPositions = []
    const dotColors = []
    const dotSizes = []
    const dotBase = new THREE.Color(0xb9c5dc)
    const dotWarm = new THREE.Color(0xff7c2e)
    const minLatSin = Math.sin(degToRad(-58))
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < dotCandidates; i += 1) {
      const y = 1 - (2 * (i + 0.5)) / dotCandidates
      if (y < minLatSin) continue
      const rad = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = goldenAngle * i
      const x = Math.cos(theta) * rad
      const z = Math.sin(theta) * rad
      const lat = radToDeg(Math.asin(y))
      const lon = radToDeg(Math.atan2(x, z))
      if (!isLandAt(lat, lon)) continue

      const r = GLOBE_RADIUS + 0.007
      dotPositions.push(x * r, y * r, z * r)

      let minAng = Math.PI
      for (let h = 0; h < hubDirs.length; h += 1) {
        const d = hubDirs[h]
        const ang = Math.acos(clamp(x * d.x + y * d.y + z * d.z, -1, 1))
        if (ang < minAng) minAng = ang
      }
      const heat = smoothstep(0.66, 0.05, minAng)
      const col = dotBase.clone().lerp(dotWarm, Math.min(1, heat * 0.9 + 0.04))
      const intensity = 0.82 + Math.random() * 0.32
      dotColors.push(col.r * intensity, col.g * intensity, col.b * intensity)
      const big = Math.random() < 0.055 ? 1.42 : 1
      dotSizes.push((0.0145 + Math.random() * 0.0105) * big)
    }
    const dotsGeo = new THREE.BufferGeometry()
    dotsGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3))
    dotsGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(dotColors, 3))
    dotsGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(dotSizes, 1))
    const dotsMat = new THREE.ShaderMaterial({
      vertexShader: DOTS_VERT,
      fragmentShader: DOTS_FRAG,
      uniforms: {
        uScale: { value: 1000 },
        uActiveWorld: { value: new THREE.Vector3(0, 0, 1) },
        uPulseR: { value: 99 },
        uPulse: { value: 0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    })
    const dots = new THREE.Points(dotsGeo, dotsMat)
    globeGroup.add(dots)

    /* ---------------------------- atmosphere ----------------------------- */
    const atmoRadius = GLOBE_RADIUS * 1.17
    const atmoGeo = new THREE.SphereGeometry(atmoRadius, 72, 54)
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: {
        uColorWarm: { value: new THREE.Color(1.0, 0.28, 0.055) },
        uColorCool: { value: new THREE.Color(0.16, 0.32, 0.8) },
        uIntensity: { value: 1 },
        uSilhouette: { value: GLOBE_RADIUS / atmoRadius },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const atmosphere = new THREE.Mesh(atmoGeo, atmoMat)
    globeRoot.add(atmosphere)

    /* --------------------------- orbit rings + dial ---------------------- */
    const ringsGroup = new THREE.Group()
    globeRoot.add(ringsGroup)

    function makeRingPivot(tiltX, tiltZ, radius, tube, color, opacity) {
      const pivot = new THREE.Group()
      pivot.rotation.order = 'YXZ'
      pivot.rotation.x = tiltX
      pivot.rotation.z = tiltZ
      ringsGroup.add(pivot)
      const geo = new THREE.TorusGeometry(radius, tube, 8, 256)
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(geo, mat)
      pivot.add(mesh)
      return { pivot, mesh, radius, mat }
    }

    const ringA = makeRingPivot(1.3, -0.22, GLOBE_RADIUS * 1.42, 0.0036, new THREE.Color(0.98, 0.33, 0.09), 0.74)
    const ringB = makeRingPivot(1.39, 0.3, GLOBE_RADIUS * 1.61, 0.0024, new THREE.Color(0.4, 0.54, 0.88), 0.34)

    // Instrument dial: 120 ticks (every 10th is a long orange marker)
    const dialPivot = new THREE.Group()
    dialPivot.rotation.order = 'YXZ'
    dialPivot.rotation.x = 1.44
    dialPivot.rotation.z = 0.06
    ringsGroup.add(dialPivot)
    const dialRadius = GLOBE_RADIUS * 1.76
    const tickCount = 120
    const tickGeo = new THREE.BoxGeometry(0.0085, 1, 0.0085)
    const tickMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, tickCount)
    const dummy = new THREE.Object3D()
    const tickMinor = new THREE.Color(0.085, 0.115, 0.19)
    const tickMajor = new THREE.Color(0.95, 0.32, 0.085)
    for (let i = 0; i < tickCount; i += 1) {
      const a = (i / tickCount) * Math.PI * 2
      const major = i % 10 === 0
      dummy.position.set(Math.cos(a) * dialRadius, Math.sin(a) * dialRadius, 0)
      dummy.rotation.set(0, 0, a - Math.PI / 2)
      dummy.scale.set(1, major ? 0.11 : 0.04, 1)
      dummy.updateMatrix()
      ticks.setMatrixAt(i, dummy.matrix)
      ticks.setColorAt(i, major ? tickMajor : tickMinor)
    }
    ticks.instanceMatrix.needsUpdate = true
    if (ticks.instanceColor) ticks.instanceColor.needsUpdate = true
    ticks.frustumCulled = false
    dialPivot.add(ticks)

    /* ---------------------------- satellites ----------------------------- */
    function makeSatellite(ringMesh, radius, speed, phase, tintCore, tintHalo, size) {
      const coreMat = new THREE.MeshBasicMaterial({ color: tintCore })
      const core = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 12), coreMat)
      ringMesh.add(core)
      const haloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: tintHalo,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const halo = new THREE.Sprite(haloMat)
      halo.scale.setScalar(size * 10)
      ringMesh.add(halo)
      const trail = []
      for (let k = 1; k <= 3; k += 1) {
        const tm = new THREE.SpriteMaterial({
          map: glowTex,
          color: tintHalo,
          transparent: true,
          opacity: 0.32 / k,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const sp = new THREE.Sprite(tm)
        sp.scale.setScalar(size * (9.4 - k * 1.9))
        ringMesh.add(sp)
        trail.push({ sp, tm, offset: k * 0.06, baseOpacity: 0.34 / k })
      }
      return { core, halo, haloMat, trail, radius, speed, phase, size }
    }

    const satA = makeSatellite(ringA.mesh, ringA.radius, 0.5, 0.6, new THREE.Color(2.1, 0.86, 0.28), new THREE.Color(1.15, 0.42, 0.13), 0.015)
    const satB = makeSatellite(ringB.mesh, ringB.radius, -0.36, 2.1, new THREE.Color(1.2, 1.5, 2.2), new THREE.Color(0.38, 0.55, 0.95), 0.0105)

    /* --------------------------- hub beacons ----------------------------- */
    const hubEntries = []
    const hitMeshes = []
    const hubCoreGeo = new THREE.SphereGeometry(0.026, 16, 16)
    const pulseRingGeo = new THREE.RingGeometry(0.042, 0.056, 44)
    const beamGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 1, 6, 1, true)
    beamGeo.translate(0, 0.5, 0)
    beamGeo.rotateX(Math.PI / 2) // unit beam along +Z (outward from the surface)
    const hitGeo = new THREE.SphereGeometry(0.09, 8, 8)
    const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: true })

    currentHubs.forEach((hub, index) => {
      const dir = latLonToVec3(hub.lat, hub.lon, 1)
      const pos = dir.clone().multiplyScalar(GLOBE_RADIUS)
      const marker = new THREE.Group()
      marker.position.copy(pos)
      marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)
      globeGroup.add(marker)

      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(1.15, 0.4, 0.12),
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const glow = new THREE.Sprite(glowMat)
      glow.position.z = 0.04
      glow.scale.setScalar(0.25)
      marker.add(glow)

      const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.74, 0.22) })
      const core = new THREE.Mesh(hubCoreGeo, coreMat)
      core.position.z = 0.02
      marker.add(core)

      const pulses = []
      for (let k = 0; k < 2; k += 1) {
        const pMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(1.2, 0.4, 0.11),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
        const pMesh = new THREE.Mesh(pulseRingGeo, pMat)
        pMesh.position.z = 0.014
        marker.add(pMesh)
        pulses.push({ mesh: pMesh, mat: pMat, phase: k * 0.5 + index * 0.19 })
      }

      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.15, 0.39, 0.105),
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.position.z = 0.012
      marker.add(beam)

      const hit = new THREE.Mesh(hitGeo, hitMat)
      hit.position.z = 0.03
      hit.userData.hubId = hub.id
      marker.add(hit)
      hitMeshes.push(hit)

      hubEntries.push({ hub, dir, pos, marker, glow, glowMat, core, coreMat, pulses, beam, beamMat, activeMix: 0, hoverMix: 0, index })
    })

    /* ------------------------------ data arcs ---------------------------- */
    const arcsGroup = new THREE.Group()
    globeGroup.add(arcsGroup)
    let arcs = []

    function slerpDir(a, b, t, omega) {
      if (omega < 1e-4) return a.clone()
      const s = Math.sin(omega)
      const w1 = Math.sin((1 - t) * omega) / s
      const w2 = Math.sin(t * omega) / s
      return a.clone().multiplyScalar(w1).add(b.clone().multiplyScalar(w2)).normalize()
    }

    function buildArcCurve(from, to) {
      const start = latLonToVec3(from.lat, from.lon, GLOBE_RADIUS + 0.012)
      const end = latLonToVec3(to.lat, to.lon, GLOBE_RADIUS + 0.012)
      const u0 = start.clone().normalize()
      const u1 = end.clone().normalize()
      const omega = Math.acos(clamp(u0.dot(u1), -1, 1))
      // Peak lift scales with distance: short hops stay sleek, long haul arcs soar.
      const peak = 0.13 + 0.48 * Math.pow(omega / Math.PI, 0.85)
      const controlRadius = GLOBE_RADIUS + peak / 0.75
      const c1 = slerpDir(u0, u1, 1 / 3, omega).multiplyScalar(controlRadius)
      const c2 = slerpDir(u0, u1, 2 / 3, omega).multiplyScalar(controlRadius)
      return new THREE.CubicBezierCurve3(start, c1, c2, end)
    }

    function disposeArcs() {
      arcs.forEach((arc) => {
        arcsGroup.remove(arc.mesh)
        arc.mesh.geometry.dispose()
        arc.mat.dispose()
        arc.sprites.forEach((sp) => {
          arcsGroup.remove(sp)
          sp.material.dispose()
        })
      })
      arcs = []
    }

    function buildArcs(sourceId, animateIn) {
      disposeArcs()
      const source = currentHubs.find((h) => h.id === sourceId) || currentHubs[0]
      if (!source) return
      currentHubs
        .filter((h) => h.id !== source.id)
        .forEach((target, i) => {
          const curve = buildArcCurve(source, target)
          const geo = new THREE.TubeGeometry(curve, 96, 0.0098, 6, false)
          const mat = new THREE.ShaderMaterial({
            vertexShader: ARC_VERT,
            fragmentShader: ARC_FRAG,
            uniforms: {
              uTime: { value: 0 },
              uProgress: { value: animateIn ? 0 : 1 },
              uBoost: { value: 0 },
              uSeed: { value: fract(i * 0.193 + 0.11) },
              uColorA: { value: ORANGE_LINEAR },
              uColorB: { value: WHITE_WARM },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
          const mesh = new THREE.Mesh(geo, mat)
          arcsGroup.add(mesh)

          const sprites = []
          for (let s = 0; s < 2; s += 1) {
            const sm = new THREE.SpriteMaterial({
              map: glowTex,
              color: s === 0 ? new THREE.Color(1.6, 0.82, 0.38) : new THREE.Color(1.3, 0.52, 0.2),
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
            const sp = new THREE.Sprite(sm)
            sp.scale.setScalar(s === 0 ? 0.13 : 0.085)
            sp.visible = false
            arcsGroup.add(sp)
            sprites.push(sp)
          }

          arcs.push({
            targetId: target.id,
            curve,
            mesh,
            mat,
            sprites,
            seed: mat.uniforms.uSeed.value,
            delay: i * 0.07,
            age: animateIn ? 0 : 10,
          })
        })
    }

    /* --------------------------- state + helpers ------------------------- */
    const clock = new THREE.Clock()
    let elapsed = 0
    let raf = 0
    let onScreen = true
    let destroyed = false
    let activeId = null
    let pulseStart = reducedMotion ? -100 : 0 // wake-up ripple on first paint
    let hoveredId = null

    const internalActive = { id: currentHubs[0].id }
    const state = { yaw: 0, pitch: 0.2, velYaw: 0, velPitch: 0, dragging: false, lastInteract: -10, lastPulse: liveRef.current.pulseSignal, lastCycle: 0 }
    const focus = { yaw: 0, pitch: 0.2 }

    const tmpA = new THREE.Vector3()
    const tmpB = new THREE.Vector3()
    const tmpC = new THREE.Vector3()
    const activeWorld = new THREE.Vector3(0, 0, 1)
    let activeDir = new THREE.Vector3(0, 0, 1)

    const labelSizes = {}
    function measureLabels() {
      currentHubs.forEach((hub) => {
        const el = labelEls.current[hub.id]
        if (el) {
          labelSizes[hub.id] = { w: el.offsetWidth || 84, h: el.offsetHeight || 22 }
        }
      })
    }

    function effectiveActive() {
      const live = liveRef.current
      if (live.activeHubId != null && typeof live.onSelectHub === 'function') return live.activeHubId
      return internalActive.id ?? live.activeHubId ?? currentHubs[0].id
    }

    function selectHub(id, fromUser) {
      if (!currentHubs.some((h) => h.id === id)) return
      const live = liveRef.current
      if (typeof live.onSelectHub === 'function') live.onSelectHub(id, { source: fromUser ? 'user' : 'auto' })
      if (!(live.activeHubId != null && typeof live.onSelectHub === 'function')) {
        internalActive.id = id
      }
    }

    function setFocus(id, snap) {
      const entry = hubEntries.find((e) => e.hub.id === id) || hubEntries[0]
      let targetYaw = -degToRad(entry.hub.lon) + FOCUS_YAW_OFFSET
      const targetPitch = clamp(degToRad(entry.hub.lat) * 0.64 - 0.03, -0.62, 0.62)
      while (targetYaw - state.yaw > Math.PI) targetYaw -= Math.PI * 2
      while (targetYaw - state.yaw < -Math.PI) targetYaw += Math.PI * 2
      focus.yaw = targetYaw
      focus.pitch = targetPitch
      if (snap) {
        state.yaw = targetYaw
        state.pitch = targetPitch
        state.velYaw = 0
        state.velPitch = 0
      }
    }

    function syncActive(nextId, first) {
      if (!nextId || nextId === activeId) return
      activeId = nextId
      const entry = hubEntries.find((e) => e.hub.id === activeId) || hubEntries[0]
      activeDir = entry ? entry.dir : new THREE.Vector3(0, 0, 1)
      sphereMat.uniforms.uActive.value.copy(activeDir)
      setFocus(activeId, first || reducedMotion)
      buildArcs(activeId, !(first || reducedMotion))
      if (!first && !reducedMotion) {
        // Gentle ripple while the globe flies to the newly selected hub
        pulseStart = elapsed - 0.62
      }
      state.lastInteract = -10
    }

    /* ------------------------- labels + hover raycast -------------------- */
    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()

    function pickHub(clientX, clientY) {
      if (!hitMeshes.length) return null
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(hitMeshes, false)
      for (let i = 0; i < hits.length; i += 1) {
        const id = hits[i].object.userData.hubId
        const entry = hubEntries.find((e) => e.hub.id === id)
        if (!entry) continue
        tmpA.copy(entry.pos).applyMatrix4(globeGroup.matrixWorld)
        tmpB.copy(tmpA).normalize()
        tmpC.copy(camera.position).sub(tmpA).normalize()
        if (tmpB.dot(tmpC) > 0.12) return id
      }
      return null
    }

    function updateLabels(currentActiveId) {
      const live = liveRef.current
      const cx = width / 2
      const cy = height / 2
      const uScaleCss = height / (2 * Math.tan(degToRad(CAMERA_FOV) / 2))
      const radiusPx = (GLOBE_RADIUS * uScaleCss) / camera.position.z
      const push = radiusPx * 0.2 + 18
      const topPad = 46
      const bottomPad = 78
      const sidePad = 8
      const items = []

      hubEntries.forEach((entry) => {
        const el = labelEls.current[entry.hub.id]
        if (!el) return
        tmpA.copy(entry.pos).applyMatrix4(globeGroup.matrixWorld)
        tmpB.copy(tmpA).normalize()
        tmpC.copy(camera.position).sub(tmpA).normalize()
        const facing = tmpB.dot(tmpC)
        const visible = facing > 0.02
        let sx = 0
        let sy = 0
        if (visible) {
          tmpA.project(camera)
          sx = (tmpA.x * 0.5 + 0.5) * width
          sy = (1 - (tmpA.y * 0.5 + 0.5)) * height
        }
        items.push({ entry, el, facing, visible, sx, sy, isActive: entry.hub.id === currentActiveId })
      })

      // Active hub gets first pick of label space, then the most camera-facing hubs.
      items.sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.facing - a.facing)
      const placed = []
      const overlaps = (r) => placed.some((p) => !(r.x1 + 5 < p.x0 || r.x0 - 5 > p.x1 || r.y1 + 3 < p.y0 || r.y0 - 3 > p.y1))
      const offsets = [
        [0, 0],
        [0, -27],
        [0, 27],
        [0, -54],
        [0, 54],
        [-54, -26],
        [54, -26],
        [-54, 26],
        [54, 26],
        [0, -81],
        [0, 81],
        [-72, 0],
        [72, 0],
      ]

      items.forEach((it) => {
        const id = it.entry.hub.id
        const el = it.el
        el.classList.toggle('is-active', it.isActive)
        el.classList.toggle('is-hover', hoveredId === id)
        if (!it.visible || !live.showLabels) {
          el.classList.add('is-hidden')
          return
        }
        const opacity = clamp((it.facing - 0.035) / 0.2, 0, 1)
        if (opacity <= 0.02) {
          el.classList.add('is-hidden')
          return
        }
        const size = labelSizes[id] || { w: 84, h: 22 }
        const halfW = size.w / 2
        const halfH = size.h / 2
        let dx = it.sx - cx
        let dy = it.sy - cy
        const dist = Math.hypot(dx, dy)
        if (dist < 14) {
          const a = -Math.PI * 0.72 + it.entry.index * 1.02
          dx = Math.cos(a)
          dy = Math.sin(a)
        } else {
          dx /= dist
          dy /= dist
        }
        const baseX = it.sx + dx * push
        const baseY = it.sy + dy * push
        const clampX = (v) => clamp(v, halfW + sidePad, width - halfW - sidePad)
        const clampY = (v) => clamp(v, topPad + halfH, height - bottomPad - halfH)

        let px = clampX(baseX)
        let py = clampY(baseY)
        let found = false
        for (let o = 0; o < offsets.length; o += 1) {
          const tx = clampX(baseX + offsets[o][0])
          const ty = clampY(baseY + offsets[o][1])
          const rect = { x0: tx - halfW, y0: ty - halfH, x1: tx + halfW, y1: ty + halfH }
          if (!overlaps(rect)) {
            px = tx
            py = ty
            placed.push(rect)
            found = true
            break
          }
        }
        if (!found) {
          placed.push({ x0: px - halfW, y0: py - halfH, x1: px + halfW, y1: py + halfH })
        }
        el.classList.remove('is-hidden')
        el.style.opacity = opacity.toFixed(3)
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`
        el.style.zIndex = String(100 - Math.round(it.facing * 80) + (it.isActive ? 60 : 0))
      })
    }

    /* ---------------------------- pointer input -------------------------- */
    let drag = null

    const onPointerDown = (event) => {
      if (!liveRef.current.interactive) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        t: performance.now(),
        lastT: performance.now(),
        moved: 0,
        vx: 0,
        vy: 0,
      }
      state.dragging = true
      state.velYaw = 0
      state.velPitch = 0
      state.lastInteract = elapsed
      root.classList.add('is-dragging')
      try {
        canvas.setPointerCapture(event.pointerId)
      } catch {
        /* pointer capture is optional */
      }
    }

    const onPointerMove = (event) => {
      if (!liveRef.current.interactive) return
      if (drag && event.pointerId === drag.id) {
        const now = performance.now()
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        drag.x = event.clientX
        drag.y = event.clientY
        drag.moved += Math.abs(dx) + Math.abs(dy)
        const dtm = Math.max(4, now - drag.lastT) / 1000
        drag.lastT = now
        state.yaw += dx * DRAG_YAW
        state.pitch = clamp(state.pitch + dy * DRAG_PITCH, -1.05, 1.05)
        const k = 0.55
        drag.vx = drag.vx * (1 - k) + (dx * DRAG_YAW / dtm) * k
        drag.vy = drag.vy * (1 - k) + (dy * DRAG_PITCH / dtm) * k
        state.lastInteract = elapsed
        return
      }
      if (event.pointerType === 'mouse' || event.pointerType === 'pen' || event.pointerType === 'touch') {
        const id = pickHub(event.clientX, event.clientY)
        if (id !== hoveredId) {
          hoveredId = id
          canvas.style.cursor = id ? 'pointer' : 'grab'
          root.classList.toggle('is-hovering', Boolean(id))
        }
      }
    }

    const finishDrag = (event, cancelled) => {
      if (!drag || (event && event.pointerId !== drag.id)) return
      const wasClick = !cancelled && drag.moved < 8 && performance.now() - drag.t < 480
      const vx = drag.vx
      const vy = drag.vy
      drag = null
      state.dragging = false
      state.lastInteract = elapsed
      root.classList.remove('is-dragging')
      if (event) {
        try {
          canvas.releasePointerCapture(event.pointerId)
        } catch {
          /* ignore */
        }
      }
      if (wasClick && event) {
        const id = pickHub(event.clientX, event.clientY)
        if (id) selectHub(id, true)
        return
      }
      if (!cancelled) {
        state.velYaw = clamp(vx, -5, 5)
        state.velPitch = clamp(vy, -3, 3)
      }
    }

    const onPointerUp = (event) => finishDrag(event, false)
    const onPointerCancel = (event) => finishDrag(event, true)
    const onPointerLeave = () => {
      if (!drag && hoveredId) {
        hoveredId = null
        canvas.style.cursor = 'grab'
        root.classList.remove('is-hovering')
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)
    canvas.addEventListener('pointerleave', onPointerLeave)

    /* ------------------------------ sizing ------------------------------- */
    function applySize() {
      if (destroyed) return
      width = Math.max(1, container.clientWidth || 1)
      height = Math.max(1, container.clientHeight || 1)
      const aspect = width / height
      camera.aspect = aspect
      const widthFit = clamp(aspect / 1.27, 0.5, 1)
      camera.position.z = CAMERA_Z / widthFit
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      composer.setSize(width, height)
      bgMat.uniforms.uAspect.value = aspect
      const uScale = (height * renderer.getPixelRatio()) / (2 * Math.tan(degToRad(CAMERA_FOV) / 2))
      dotsMat.uniforms.uScale.value = uScale
      starsMat.uniforms.uScale.value = uScale
      measureLabels()
    }

    const resizeObserver = new ResizeObserver(() => applySize())
    resizeObserver.observe(container)

    let onScreenObserver = null
    if (typeof IntersectionObserver !== 'undefined') {
      onScreenObserver = new IntersectionObserver(
        (entries) => {
          onScreen = entries[0] ? entries[0].isIntersecting : true
        },
        { rootMargin: '140px 0px' },
      )
      onScreenObserver.observe(container)
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!destroyed) measureLabels()
      }).catch(() => {})
    }

    /* ------------------------------ main loop ---------------------------- */
    function updateSatellite(sat, time, boost) {
      const a = time * sat.speed + sat.phase
      const cx = Math.cos(a) * sat.radius
      const cy = Math.sin(a) * sat.radius
      sat.core.position.set(cx, cy, 0)
      sat.halo.position.set(cx, cy, 0)
      sat.halo.scale.setScalar(sat.size * (10.5 + Math.sin(time * 5 + sat.phase) * 0.8 + boost * 2.6))
      sat.haloMat.opacity = 0.82 + boost * 0.18
      const dir = Math.sign(sat.speed)
      sat.trail.forEach((t) => {
        const ta = a - dir * t.offset
        t.sp.position.set(Math.cos(ta) * sat.radius, Math.sin(ta) * sat.radius, 0)
        t.tm.opacity = t.baseOpacity * (0.85 + boost * 0.55)
      })
    }

    function tick() {
      raf = requestAnimationFrame(tick)
      if (destroyed || !onScreen) return

      const dt = Math.min(clock.getDelta(), 0.05)
      if (!reducedMotion) elapsed += dt
      const live = liveRef.current

      /* --- active hub (prop / internal / auto-cycle) --- */
      const nextActive = effectiveActive()
      if (nextActive && nextActive !== activeId) syncActive(nextActive, false)
      if (!reducedMotion && live.activeHubId == null && live.autoCycle !== false && currentHubs.length > 1) {
        if (elapsed - state.lastCycle > 5.6) {
          state.lastCycle = elapsed
          const idx = Math.max(0, currentHubs.findIndex((h) => h.id === effectiveActive()))
          selectHub(currentHubs[(idx + 1) % currentHubs.length].id, false)
        }
      }

      /* --- pulse wave --- */
      if (live.pulseSignal !== state.lastPulse) {
        state.lastPulse = live.pulseSignal
        if (!reducedMotion) pulseStart = elapsed
      }
      const sincePulse = elapsed - pulseStart
      const waveT = sincePulse >= 0 && sincePulse <= 1.95 ? sincePulse / 1.95 : -1
      const boost = !reducedMotion && sincePulse >= 0 ? Math.exp(-sincePulse * 1.65) : 0

      /* --- globe orientation --- */
      if (!reducedMotion) {
        if (!state.dragging) {
          if (Math.abs(state.velYaw) > 0.002 || Math.abs(state.velPitch) > 0.002) {
            state.yaw += state.velYaw * dt
            state.pitch = clamp(state.pitch + state.velPitch * dt, -1.05, 1.05)
            const decay = Math.exp(-dt * 3.1)
            state.velYaw *= decay
            state.velPitch *= decay
          }
          if (elapsed - state.lastInteract > 1.15) {
            // Idle drift: the focused hub stays in view while the globe breathes
            const driftYaw = focus.yaw + Math.sin(elapsed * 0.21) * 0.16
            const driftPitch = focus.pitch + Math.sin(elapsed * 0.17) * 0.045
            const k = 1 - Math.exp(-dt * 1.4)
            state.yaw += shortestAngle(driftYaw - state.yaw) * k
            state.pitch += (driftPitch - state.pitch) * k
          }
        }
      } else {
        state.yaw = focus.yaw
        state.pitch = focus.pitch
      }
      globeGroup.rotation.set(state.pitch, state.yaw, 0)
      globeRoot.updateMatrixWorld(true)

      /* --- shader + post uniforms --- */
      activeWorld.copy(activeDir).applyQuaternion(globeGroup.quaternion)
      dotsMat.uniforms.uActiveWorld.value.copy(activeWorld)
      dotsMat.uniforms.uPulse.value = waveT >= 0 ? Math.pow(1 - waveT, 1.2) : 0
      dotsMat.uniforms.uPulseR.value = waveT >= 0 ? waveT * Math.PI * 1.03 : 99
      dotsMat.uniforms.uTime.value = elapsed
      starsMat.uniforms.uTime.value = elapsed
      bgMat.uniforms.uTime.value = elapsed
      bgMat.uniforms.uHeat.value = boost
      sphereMat.uniforms.uHeat.value = boost
      atmoMat.uniforms.uIntensity.value = 1 + boost * 0.32 + Math.sin(elapsed * 1.25) * 0.03
      bloomPass.strength = BLOOM_STRENGTH + boost * 0.2
      auraMat.opacity = 0.19 + Math.sin(elapsed * 0.8) * 0.025 + boost * 0.06
      starGroup.rotation.z = elapsed * 0.006
      starGroup.rotation.y = elapsed * 0.009

      /* --- orbit rings, dial, satellites --- */
      ringA.pivot.rotation.y = elapsed * 0.11
      ringB.pivot.rotation.y = -elapsed * 0.075
      dialPivot.rotation.y = elapsed * 0.045
      ringA.mat.opacity = 0.62 + Math.sin(elapsed * 1.4) * 0.06
      updateSatellite(satA, elapsed, boost)
      updateSatellite(satB, elapsed, boost)

      /* --- hub beacons --- */
      for (let i = 0; i < hubEntries.length; i += 1) {
        const entry = hubEntries[i]
        const isActive = entry.hub.id === activeId
        const isHover = hoveredId === entry.hub.id
        entry.activeMix += ((isActive ? 1 : 0) - entry.activeMix) * (1 - Math.exp(-dt * 5.5))
        entry.hoverMix += ((isHover ? 1 : 0) - entry.hoverMix) * (1 - Math.exp(-dt * 9))
        const am = entry.activeMix
        const hm = entry.hoverMix

        const pulseSpeed = 0.38 + am * 0.55 + boost * 1.0
        for (let k = 0; k < entry.pulses.length; k += 1) {
          const pulse = entry.pulses[k]
          const p = fract(elapsed * pulseSpeed + pulse.phase)
          const scale = 0.75 + p * (3.1 + am * 2.4 + hm * 1.1)
          pulse.mesh.scale.setScalar(scale)
          pulse.mat.opacity = Math.pow(1 - p, 2.1) * (0.26 + am * 0.44 + hm * 0.2)
        }
        entry.glow.scale.setScalar(0.23 + am * 0.17 + hm * 0.1 + Math.sin(elapsed * 2.4 + entry.index) * 0.014 + boost * 0.04)
        entry.glowMat.opacity = 0.34 + am * 0.3 + hm * 0.18
        entry.core.scale.setScalar(0.85 + am * 0.42 + hm * 0.22 + Math.sin(elapsed * 3.1 + entry.index) * 0.05)
        const beamTarget = 0.06 + am * 0.32 + hm * 0.09 + boost * 0.09
        entry.beam.scale.z += (beamTarget - entry.beam.scale.z) * (1 - Math.exp(-dt * 6))
        entry.beamMat.opacity = 0.13 + am * 0.5 + hm * 0.18
      }

      /* --- data arcs + comet heads --- */
      if (arcs.length) {
        const speed = 0.34 + boost * 0.5
        for (let i = 0; i < arcs.length; i += 1) {
          const arc = arcs[i]
          arc.age += dt
          const t = reducedMotion ? 1 : clamp((arc.age - arc.delay) / 0.85, 0, 1)
          const eased = 1 - Math.pow(1 - t, 3)
          arc.mat.uniforms.uTime.value = elapsed
          arc.mat.uniforms.uBoost.value = boost
          arc.mat.uniforms.uProgress.value = Math.max(0.001, eased)

          const q1 = fract(elapsed * speed - arc.seed)
          const q2 = fract(elapsed * speed * 1.18 - arc.seed + 0.48)
          const heads = [q1, q2]
          for (let s = 0; s < arc.sprites.length; s += 1) {
            const sp = arc.sprites[s]
            const q = heads[s]
            const show = q > 0.018 && q < eased - 0.015
            sp.visible = show
            if (!show) continue
            arc.curve.getPointAt(q, tmpA)
            sp.position.copy(tmpA)
            sp.material.opacity = (s === 0 ? 0.9 : 0.55) * (0.78 + boost * 0.35)
            sp.scale.setScalar((s === 0 ? 0.12 : 0.075) * (1 + boost * 0.28) + Math.sin(elapsed * 6 + s * 2.1) * 0.007)
          }
        }
      }

      /* --- HUD labels --- */
      updateLabels(activeId)

      composer.render()
    }

    /* ------------------------------- boot -------------------------------- */
    applySize()
    syncActive(effectiveActive(), true)
    clock.start()
    tick()

    const api = {
      select: (id) => selectHub(id, true),
      replay: () => {
        if (!reducedMotion) pulseStart = elapsed
      },
    }
    apiRef.current = api

    /* ------------------------------ cleanup ------------------------------ */
    return () => {
      destroyed = true
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      if (onScreenObserver) onScreenObserver.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      root.classList.remove('is-dragging', 'is-hovering')
      if (apiRef.current === api) apiRef.current = null

      disposeArcs()
      scene.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose()
        const materials = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
        materials.forEach((m) => m.dispose())
      })
      glowTex.dispose()
      if (typeof composer.dispose === 'function') composer.dispose()
      if (typeof bloomPass.dispose === 'function') bloomPass.dispose()
      renderer.dispose()
      if (canvas.parentNode === container) container.removeChild(canvas)
    }
    // Re-init only when the hub layout itself changes (normally never).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hubSignature])

  const handleLabelClick = (id) => {
    if (apiRef.current) apiRef.current.select(id)
  }

  return (
    <div className={`gng-root${className ? ` ${className}` : ''}`}>
      <div ref={mountRef} className="gng-canvas-host" />
      <div className="gng-vignette" aria-hidden="true" />

      {!fallback && showLabels && (
        <div className="gng-labels">
          {hubs.map((hub) => {
            const ms = latencyById && latencyById[hub.id] != null ? latencyById[hub.id] : hub.basePing
            return (
              <button
                key={hub.id}
                type="button"
                className="gng-label is-hidden"
                ref={(el) => {
                  if (el) labelEls.current[hub.id] = el
                  else delete labelEls.current[hub.id]
                }}
                onClick={(event) => {
                  event.stopPropagation()
                  handleLabelClick(hub.id)
                }}
                aria-label={`Focus ${hub.city || hub.code || hub.id} datacenter`}
              >
                <span className="gng-label__dot" aria-hidden="true" />
                <span className="gng-label__code">{hub.code || hub.id.toUpperCase()}</span>
                {ms != null && <span className="gng-label__ms">{ms}ms</span>}
              </button>
            )
          })}
        </div>
      )}

      {!fallback && (
        <div className="gng-hint" aria-hidden="true">
          <span className="gng-hint__mouse" />
          <span>Drag to rotate</span>
        </div>
      )}

      {fallback && (
        <div className="gng-fallback" role="img" aria-label="Global network of six Tier-4 datacenters">
          <div>
            <strong>Global Anycast Network</strong>
            <span>6 Tier-4 Regions · 99.99% Uptime</span>
          </div>
        </div>
      )}
    </div>
  )
}
