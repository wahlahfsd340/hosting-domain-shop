import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

export default function ThreeHeroCanvas({ accentHex = 0xff6a1a, variant = 'cloud' }) {
  const mountRef = useRef(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setFallback(true)
      return
    }

    const width = container.clientWidth || 520
    const height = container.clientHeight || 420
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100)
    camera.position.set(0, 0.4, 7.2)

    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // Outer geodesic server lattice
    const icoGeo = new THREE.IcosahedronGeometry(variant === 'shield' ? 1.9 : 1.75, 1)
    const icoWire = new THREE.WireframeGeometry(icoGeo)
    const icoMat = new THREE.LineBasicMaterial({ color: 0x9aa0ae, transparent: true, opacity: 0.45 })
    const outerMesh = new THREE.LineSegments(icoWire, icoMat)
    rootGroup.add(outerMesh)

    // Inner glowing orange core
    const coreGeo = new THREE.OctahedronGeometry(0.92, 0)
    const coreMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    rootGroup.add(coreMesh)

    // Solid dark inner heart for contrast
    const heartGeo = new THREE.OctahedronGeometry(0.65, 0)
    const heartMat = new THREE.MeshBasicMaterial({ color: 0x0b0c10 })
    rootGroup.add(new THREE.Mesh(heartGeo, heartMat))

    // Orbital rings (orange + white + grey)
    const ringConfigs = [
      { r: 2.35, tube: 0.018, color: accentHex, rx: 1.1, ry: 0.35, speed: 0.008 },
      { r: 2.65, tube: 0.012, color: 0xffffff, rx: -0.75, ry: 0.65, speed: -0.006 },
      { r: 2.95, tube: 0.01, color: 0x4b5563, rx: 0.4, ry: -0.9, speed: 0.004 },
    ]
    const rings = ringConfigs.map((cfg) => {
      const geo = new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 96)
      const mat = new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.78 })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.rotation.set(cfg.rx, cfg.ry, 0)
      mesh.userData.speed = cfg.speed
      rootGroup.add(mesh)
      return mesh
    })

    // Orbiting server nodes on the lattice
    const nodeCount = 46
    const nodePositions = new Float32Array(nodeCount * 3)
    const nodeColors = new Float32Array(nodeCount * 3)
    const cOrange = new THREE.Color(accentHex)
    const cWhite = new THREE.Color(0xffffff)

    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount)
      const theta = Math.PI * (1 + Math.sqrt(5)) * i
      const rad = 2.1 + (i % 3) * 0.45
      nodePositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta)
      nodePositions[i * 3 + 1] = rad * Math.sin(phi) * Math.sin(theta)
      nodePositions[i * 3 + 2] = rad * Math.cos(phi)
      const col = i % 3 === 0 ? cOrange : cWhite
      nodeColors[i * 3] = col.r
      nodeColors[i * 3 + 1] = col.g
      nodeColors[i * 3 + 2] = col.b
    }

    const ptsGeo = new THREE.BufferGeometry()
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3))
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3))
    const ptsMat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.95 })
    const points = new THREE.Points(ptsGeo, ptsMat)
    rootGroup.add(points)

    // Floating background star/packet particles
    const bgCount = 140
    const bgPos = new Float32Array(bgCount * 3)
    for (let i = 0; i < bgCount; i++) {
      bgPos[i * 3] = (Math.random() - 0.5) * 14
      bgPos[i * 3 + 1] = (Math.random() - 0.5) * 10
      bgPos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2
    }
    const bgGeo = new THREE.BufferGeometry()
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3))
    const bgMat = new THREE.PointsMaterial({ color: accentHex, size: 0.045, transparent: true, opacity: 0.55 })
    const bgPoints = new THREE.Points(bgGeo, bgMat)
    scene.add(bgPoints)

    const pointer = { x: 0, y: 0 }
    const onMove = (e) => {
      const rect = container.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    }
    container.addEventListener('pointermove', onMove)

    const onResize = () => {
      if (!container) return
      const w = container.clientWidth || 520
      const h = container.clientHeight || 420
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(container)

    let raf = 0
    const clock = new THREE.Clock()
    const animate = () => {
      raf = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()

      outerMesh.rotation.y = t * 0.18
      outerMesh.rotation.x = Math.sin(t * 0.25) * 0.15
      coreMesh.rotation.y = -t * 0.45
      coreMesh.rotation.z = t * 0.25
      points.rotation.y = t * 0.14

      rings.forEach((ring) => {
        ring.rotation.z += ring.userData.speed
      })

      bgPoints.rotation.y = t * 0.03
      rootGroup.rotation.y += (pointer.x * 0.45 - rootGroup.rotation.y) * 0.05
      rootGroup.rotation.x += (-pointer.y * 0.3 - rootGroup.rotation.x) * 0.05

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      container.removeEventListener('pointermove', onMove)
      icoGeo.dispose()
      icoWire.dispose()
      icoMat.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      heartGeo.dispose()
      heartMat.dispose()
      ptsGeo.dispose()
      ptsMat.dispose()
      bgGeo.dispose()
      bgMat.dispose()
      rings.forEach((r) => {
        r.geometry.dispose()
        r.material.dispose()
      })
      renderer.dispose()
    }
  }, [accentHex, variant])

  if (fallback) {
    return (
      <div className="three-canvas-wrap" style={{ display: 'grid', placeItems: 'center', color: '#ff6a1a' }}>
        <div style={{ textAlign: 'center', padding: 24 }}>
          <strong style={{ fontSize: 22, display: 'block' }}>NVMe Cloud Mesh</strong>
          <span style={{ color: '#9aa0ae', fontSize: 13 }}>6 Global Regions • 99.99% Uptime</span>
        </div>
      </div>
    )
  }

  return <div ref={mountRef} className="three-canvas-wrap" aria-hidden="true" />
}
