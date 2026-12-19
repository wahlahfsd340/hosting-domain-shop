import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/** Lightweight wireframe globe with orange nodes for portal + auth backgrounds. */
export default function PortalOrb({ className = '', accent = 0xff6a1a }) {
  const mountRef = useRef(null)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      return // No WebGL: the surrounding CSS gradients still carry the design.
    }
    const size = () => ({ w: el.clientWidth || 420, h: el.clientHeight || 420 })
    let { w, h } = size()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h)
    renderer.setClearColor(0x000000, 0)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100)
    camera.position.z = 6.4
    const globe = new THREE.Group()
    scene.add(globe)

    const sphereGeo = new THREE.IcosahedronGeometry(2.08, 2)
    const wireGeo = new THREE.WireframeGeometry(sphereGeo)
    const wireMat = new THREE.LineBasicMaterial({ color: 0x9aa0ae, transparent: true, opacity: 0.28 })
    const shell = new THREE.LineSegments(wireGeo, wireMat)
    globe.add(shell)

    const coreGeo = new THREE.IcosahedronGeometry(1.34, 1)
    const coreMat = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.5 })
    const core = new THREE.Mesh(coreGeo, coreMat)
    globe.add(core)

    const count = 88
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const orange = new THREE.Color(accent)
    const white = new THREE.Color(0xffffff)
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * i) / (count - 1)
      const ring = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = Math.PI * (3 - Math.sqrt(5)) * i
      const r = 2.1
      pos[i * 3] = Math.cos(theta) * ring * r
      pos[i * 3 + 1] = y * r
      pos[i * 3 + 2] = Math.sin(theta) * ring * r
      const c = i % 4 === 0 ? orange : white
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
    }
    const ptsGeo = new THREE.BufferGeometry()
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const ptsMat = new THREE.PointsMaterial({ size: 0.085, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })
    globe.add(new THREE.Points(ptsGeo, ptsMat))

    const pointer = { x: 0, y: 0 }
    const onMove = (e) => {
      const rect = el.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    }
    if (!reduced) window.addEventListener('pointermove', onMove)

    const onResize = () => {
      const s = size()
      camera.aspect = s.w / s.h
      camera.updateProjectionMatrix()
      renderer.setSize(s.w, s.h)
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null
    if (ro) ro.observe(el)
    window.addEventListener('resize', onResize)

    let raf = 0
    const render = () => {
      raf = requestAnimationFrame(render)
      globe.rotation.y += 0.0017
      core.rotation.y -= 0.003
      globe.rotation.x += (pointer.y * 0.2 - globe.rotation.x) * 0.04
      globe.rotation.z += (pointer.x * 0.15 - globe.rotation.z) * 0.04
      renderer.render(scene, camera)
    }
    if (reduced) renderer.render(scene, camera)
    else render()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
      sphereGeo.dispose()
      wireGeo.dispose()
      wireMat.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      ptsGeo.dispose()
      ptsMat.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
    }
  }, [accent])

  return <div ref={mountRef} className={`portal-orb ${className}`} aria-hidden="true" />
}
