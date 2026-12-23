import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TABLE_Y } from '../core/layout'
import { justDragged } from '../core/live'
import type { Theme } from '../core/palette'
import { QUALITY } from '../core/quality'
import { useApp, useTheme } from '../core/store'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { acquireGlow, Builder, disposeSoon, makeBokehTexture, mix, releaseGlow, rng, shade } from './geo'
import { Santa } from './Santa'
import { makeWoodTexture } from './wood'

/** Chạm mặt trăng gọi ông già Noel bay lại; chỉ mở sau khi người dùng đã thấy chuyến đầu. */
const moonTap = {
  onClick: (e: { delta: number; stopPropagation: () => void }) => {
    const s = useApp.getState()
    if (s.phase !== 'explore' || !s.santaSeen || e.delta >= 6 || justDragged()) return
    e.stopPropagation()
    s.callSanta()
  },
  onPointerOver: () => {
    const s = useApp.getState()
    if (s.phase === 'explore' && s.santaSeen) document.body.style.cursor = 'pointer'
  },
  onPointerOut: () => {
    document.body.style.cursor = ''
  },
}

/* Toạ độ phòng: tường sau ở z = WALL_Z, cửa sổ khoét trong tường. */
export const WALL_Z = -10.5
export const WIN = { x0: -4.7, x1: 0.9, y0: -0.45, y1: 7.8 }
const SKY_Z = -40

const _o = new THREE.Object3D()
const _c = new THREE.Color()

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

const css = (c: THREE.ColorRepresentation) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace)

/* ---------------------------------------------------------------- bàn */
function Table({ theme }: { theme: Theme }) {
  const tex = useMemo(() => {
    const t = makeWoodTexture(mix(theme.wood, '#c88a50', 0.5).getStyle(), { planks: 5, seed: 21, size: 512 })
    t.rotation = Math.PI / 2
    t.center.set(0.5, 0.5)
    t.repeat.set(9, 9)
    return t
  }, [theme])
  useEffect(() => () => disposeSoon(tex), [tex])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TABLE_Y, 8]} receiveShadow>
        <planeGeometry args={[90, 60]} />
        <meshStandardMaterial map={tex} roughness={0.55} envMapIntensity={0.5} />
      </mesh>
    </group>
  )
}

/* -------------------------------------------------------------- hậu cảnh */
function Backdrop({ theme }: { theme: Theme }) {
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])

  const wall = useMemo(() => {
    const b = new Builder(61, 0.03)
    const wallC = mix(theme.night, theme.nightDeep, 0.2).multiplyScalar(1.1)
    const wood = mix(theme.wood, theme.nightDeep, 0.45)
    const woodL = mix(theme.wood, theme.night, 0.2)
    const T = 0.6
    const W = 120
    const z = WALL_Z - T / 2
    // bốn khối quanh ô cửa sổ
    b.box(W / 2 + WIN.x0, 60, T, wallC, (-W / 2 + WIN.x0) / 2, 5, z)
    b.box(W / 2 - WIN.x1, 60, T, wallC, (WIN.x1 + W / 2) / 2, 5, z)
    const midW = WIN.x1 - WIN.x0
    const mx = (WIN.x0 + WIN.x1) / 2
    b.box(midW, 40, T, wallC, mx, WIN.y1 + 20, z)
    b.box(midW, 14, T, wallC, mx, WIN.y0 - 7, z)
    // ốp tường gỗ phía dưới
    b.box(W, 1.7, 0.2, wood, 0, TABLE_Y + 0.85, WALL_Z + 0.1)
    b.box(W, 0.14, 0.26, woodL, 0, TABLE_Y + 1.77, WALL_Z + 0.12)
    b.box(W, 0.3, 0.3, woodL, 0, TABLE_Y + 0.15, WALL_Z + 0.15)
    for (let i = -20; i <= 20; i++) b.box(0.06, 1.2, 0.05, shade(wood, 0.78), i * 1.6, TABLE_Y + 0.95, WALL_Z + 0.21)
    // sọc giấy dán tường
    const stripe = mix(wallC, theme.accent, 0.1).multiplyScalar(0.92)
    for (let i = -40; i <= 40; i++) {
      const x = i * 1.2
      if (x > WIN.x0 - 0.8 && x < WIN.x1 + 0.8) continue
      b.box(0.34, 24, 0.02, stripe, x, TABLE_Y + 13.2, WALL_Z + 0.012)
    }
    // khung cửa sổ
    const fr = mix(theme.wood, theme.accentSoft, 0.15).multiplyScalar(0.8)
    const fw = 0.34
    b.box(fw, WIN.y1 - WIN.y0 + fw, 0.5, fr, WIN.x0 - fw / 2 + 0.02, (WIN.y0 + WIN.y1) / 2, WALL_Z + 0.02)
    b.box(fw, WIN.y1 - WIN.y0 + fw, 0.5, fr, WIN.x1 + fw / 2 - 0.02, (WIN.y0 + WIN.y1) / 2, WALL_Z + 0.02)
    b.box(midW + fw * 2, fw, 0.5, fr, mx, WIN.y1 + fw / 2, WALL_Z + 0.02)
    // thanh giằng
    const mullX = -0.3, mullY = 1.4
    b.box(0.1, WIN.y1 - WIN.y0, 0.16, fr, mullX, (WIN.y0 + WIN.y1) / 2, WALL_Z - 0.1)
    b.box(midW, 0.1, 0.16, fr, mx, mullY, WALL_Z - 0.1)
    // bệ cửa sổ
    b.box(midW + 1.4, 0.2, 0.9, woodL, mx, WIN.y0 - 0.1, WALL_Z + 0.4)
    return b.build().geometry
  }, [theme])

  const curtain = useMemo(() => {
    const mk = (w: number, cx: number) => {
      const g = new THREE.PlaneGeometry(w, 9.2, 40, 2)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i)
        const k = y / 9.2 + 0.5
        p.setZ(i, Math.sin((x / w) * Math.PI * 2 * 5) * 0.14 * (0.7 + 0.3 * k))
        p.setX(i, cx + x * (1 - 0.2 * k))
        p.setY(i, y + 3.8)
      }
      g.deleteAttribute('uv')
      return g
    }
    const m = mergeGeometries([mk(1.7, WIN.x0 - 0.45), mk(1.7, WIN.x1 + 0.5)])
    m.computeVertexNormals()
    return m
  }, [])
  useEffect(() => () => { wall.dispose(); curtain.dispose() }, [wall, curtain])

  const sky = useMemo(() => canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256)
    gr.addColorStop(0, css(mix(theme.nightDeep, theme.night, 0.15)))
    gr.addColorStop(0.55, css(mix(theme.night, theme.nightDeep, 0.25)))
    gr.addColorStop(1, css(mix(theme.night, theme.moon, 0.28)))
    g.fillStyle = gr
    g.fillRect(0, 0, 4, 256)
  }), [theme])
  const moonTex = useMemo(() => canvasTex(128, 128, (g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 128, 128)
    const r = rng(8)
    for (let i = 0; i < 14; i++) {
      const x = 20 + r() * 88, y = 20 + r() * 88, rad = 4 + r() * 12
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, 'rgba(120,130,160,0.4)')
      gr.addColorStop(1, 'rgba(120,130,160,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 128, 128)
    }
  }), [])
  const hills = useMemo(() => {
    const mk = (b: Builder, seed: number, base: number, amp: number, z: number, col: THREE.Color) => {
      const s = new THREE.Shape()
      const r = rng(seed)
      const ph = [r() * 6, r() * 6, r() * 6]
      s.moveTo(-90, -30)
      for (let x = -90; x <= 90; x += 3) {
        s.lineTo(x, base + amp * (Math.sin(x * 0.05 + ph[0]) * 0.6 + Math.sin(x * 0.13 + ph[1]) * 0.3 + Math.sin(x * 0.31 + ph[2]) * 0.1))
      }
      s.lineTo(90, -30)
      b.put(new THREE.ShapeGeometry(s), col, 0, 0, z, 0, 0, 0, 1, 1, 1, false, false)
    }
    const b = new Builder(2, 0)
    mk(b, 3, -2, 2.4, -30, mix(theme.night, theme.nightDeep, 0.3).multiplyScalar(0.9))
    mk(b, 9, -5.5, 2.6, -22, mix(theme.nightDeep, theme.night, 0.1))
    return b.build().geometry
  }, [theme])
  const stars = useMemo(() => {
    const r = rng(14)
    const n = 260
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 150
      pos[i * 3 + 1] = -4 + r() * 50
      pos[i * 3 + 2] = SKY_Z + 1
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])
  useEffect(() => () => disposeSoon(sky), [sky])
  useEffect(() => () => disposeSoon(moonTex), [moonTex])
  useEffect(() => () => { hills.dispose() }, [hills])
  useEffect(() => () => { stars.dispose() }, [stars])

  const moonCol = useMemo(() => mix(theme.moon, '#ffffff', 0.35).multiplyScalar(1.25), [theme])
  const curtainCol = useMemo(() => mix(theme.accent, theme.nightDeep, 0.55), [theme])
  const lights = useMemo(() => {
    const r = rng(33)
    return Array.from({ length: 16 }, () => ({ x: (r() - 0.5) * 60, y: -4.2 + r() * 1.4, s: 0.2 + r() * 0.32, c: r() < 0.7 ? theme.glow : theme.bulbs[1] }))
  }, [theme])
  const lightsRef = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    lights.forEach((l, i) => {
      _o.position.set(l.x, l.y, -24.5)
      _o.scale.setScalar(l.s)
      _o.updateMatrix()
      lightsRef.current.setMatrixAt(i, _o.matrix)
      lightsRef.current.setColorAt(i, _c.set(l.c).multiplyScalar(1.6))
    })
    lightsRef.current.instanceMatrix.needsUpdate = true
    lightsRef.current.instanceColor!.needsUpdate = true
  }, [lights])

  return (
    <group>
      <mesh geometry={wall} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
      {/* rèm hai bên cửa sổ */}
      <mesh geometry={curtain} position={[0, 0, WALL_Z + 0.35]}>
        <meshStandardMaterial color={curtainCol} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      {/* bầu trời */}
      <mesh position={[0, 12, SKY_Z]}>
        <planeGeometry args={[170, 90]} />
        <meshBasicMaterial map={sky} fog={false} />
      </mesh>
      <points geometry={stars}>
        <pointsMaterial color={mix(theme.moon, '#ffffff', 0.6)} size={2.2} sizeAttenuation={false} fog={false} />
      </points>
      <mesh position={[-4.9, 4.7, SKY_Z + 10]} {...moonTap}>
        <sphereGeometry args={[1.9, 32, 24]} />
        <meshBasicMaterial map={moonTex} color={moonCol} toneMapped={false} />
      </mesh>
      {/* vùng chạm vô hình rộng hơn mặt trăng, cho ngón tay */}
      <mesh position={[-4.9, 4.7, SKY_Z + 10]} {...moonTap}>
        <sphereGeometry args={[2.8, 12, 8]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <sprite position={[-4.9, 4.7, SKY_Z + 9]} scale={[11, 11, 1]}>
        <spriteMaterial map={glowTex} color={mix(theme.moon, theme.night, 0.3)} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <mesh geometry={hills}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {/* đèn nhà xa */}
      <instancedMesh ref={lightsRef} args={[undefined, undefined, lights.length]} frustumCulled={false}>
        <circleGeometry args={[1, 12]} />
        <meshBasicMaterial map={glowTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <Santa theme={theme} />
    </group>
  )
}

/* ----------------------------------------------- dây đèn và bokeh */
function FairyLights({ theme }: { theme: Theme }) {
  const bokehTex = useMemo(() => makeBokehTexture(), [])
  useEffect(() => () => disposeSoon(bokehTex), [bokehTex])
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])

  const bulbs = useMemo(() => {
    const out: { x: number; y: number; z: number; c: number }[] = []
    const z = WALL_Z + 0.32
    // chạy dọc hai bên khung cửa sổ, rủ xuống theo đường cong
    for (const side of [WIN.x0 - 0.12, WIN.x1 + 0.12]) {
      for (let i = 0; i < 16; i++) {
        const y = WIN.y0 + 0.5 + i * 0.52
        out.push({ x: side + Math.sin(i * 0.9 + side) * 0.07, y, z: z + 0.1, c: out.length })
      }
    }
    // vòng dây dọc bệ cửa
    for (let i = 0; i < 12; i++) {
      const f = i / 11
      out.push({ x: WIN.x0 + f * (WIN.x1 - WIN.x0), y: WIN.y0 + 0.2 - Math.sin(f * Math.PI) * 0.1, z: WALL_Z + 0.88, c: out.length })
    }
    return out
  }, [])
  const bokeh = useMemo(() => {
    const r = rng(57)
    return Array.from({ length: 22 }, (_, i) => ({
      x: (r() - 0.5) * 26, y: -0.6 + r() * 8, z: WALL_Z + 0.5 + r() * 2.5, s: 0.18 + r() * 0.42, c: i, a: 0.16 + r() * 0.24,
    }))
  }, [])
  const bulbMesh = useRef<THREE.InstancedMesh>(null!)
  const bokehMesh = useRef<THREE.InstancedMesh>(null!)
  const haloMesh = useRef<THREE.InstancedMesh>(null!)

  useLayoutEffect(() => {
    bulbs.forEach((b, i) => {
      _o.position.set(b.x, b.y, b.z)
      _o.scale.setScalar(0.06)
      _o.updateMatrix()
      bulbMesh.current.setMatrixAt(i, _o.matrix)
      haloMesh.current.setMatrixAt(i, _o.matrix.makeScale(0.5, 0.5, 1).setPosition(b.x, b.y, b.z + 0.05))
    })
    bulbMesh.current.instanceMatrix.needsUpdate = true
    haloMesh.current.instanceMatrix.needsUpdate = true
    bokeh.forEach((b, i) => {
      _o.position.set(b.x, b.y, b.z)
      _o.scale.setScalar(b.s)
      _o.updateMatrix()
      bokehMesh.current.setMatrixAt(i, _o.matrix)
      bokehMesh.current.setColorAt(i, _c.set(theme.bulbs[b.c % 3]).multiplyScalar(b.a))
    })
    bokehMesh.current.instanceMatrix.needsUpdate = true
    bokehMesh.current.instanceColor!.needsUpdate = true
  }, [bulbs, bokeh, theme])

  const reduced = useApp((s) => s.reducedMotion)
  const bulbCols = useMemo(() => theme.bulbs.map((c) => new THREE.Color(c)), [theme])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    for (let i = 0; i < bulbs.length; i++) {
      const k = reduced ? 1 : 0.75 + 0.25 * Math.sin(t * 1.3 + i * 2.1)
      _c.copy(bulbCols[i % bulbCols.length]).multiplyScalar(2.2 * k)
      bulbMesh.current.setColorAt(i, _c)
      haloMesh.current.setColorAt(i, _c.multiplyScalar(0.09))
    }
    bulbMesh.current.instanceColor!.needsUpdate = true
    haloMesh.current.instanceColor!.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={bulbMesh} args={[undefined, undefined, bulbs.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={haloMesh} args={[undefined, undefined, bulbs.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bokehMesh} args={[undefined, undefined, bokeh.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={bokehTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

/* ---------------------------------------------- đồ trang trí trên bàn */
function Props({ theme }: { theme: Theme }) {
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])
  const detail = QUALITY[useApp((s) => s.quality)].detail

  const geo = useMemo(() => {
    const leaf = new Builder(71, 0.08)
    const ball = new Builder(72, 0.02)
    const misc = new Builder(73, 0.04)
    const pine = new THREE.Color(theme.pine)
    const r = rng(74)
    const sprig = (x: number, z: number, ry: number, k: number, balls: number) => {
      leaf.push(x, TABLE_Y, z, ry)
      ball.push(x, TABLE_Y, z, ry)
      misc.push(x, TABLE_Y, z, ry)
      const arms = Math.round(9 + 4 * detail)
      for (let i = 0; i < arms; i++) {
        const a = -1.25 + (i / (arms - 1)) * 2.5 + (r() - 0.5) * 0.1
        const tilt = 0.08 + r() * 0.35
        const len = (0.75 + r() * 0.35) * k
        const col = mix(pine, theme.nightDeep, r() * 0.25).multiplyScalar(0.8 + r() * 0.5)
        const dx = Math.sin(a) * Math.cos(tilt), dz = Math.cos(a) * Math.cos(tilt), dy = Math.sin(tilt)
        leaf.put(new THREE.ConeGeometry(0.075 * k, len, 5), col, dx * len / 2, 0.09 + dy * len / 2, dz * len / 2, Math.PI / 2 - tilt, a, 0, 1, 1, 0.8, true)
        // nhánh phụ
        for (const f of [0.4, 0.62]) {
          for (const sg of [-1, 1]) {
            const a2 = a + sg * 0.55
            leaf.put(new THREE.ConeGeometry(0.045 * k, len * 0.42, 4), col, dx * len * f + Math.sin(a2) * len * 0.1, 0.09 + dy * len * f, dz * len * f + Math.cos(a2) * len * 0.1, Math.PI / 2 - tilt, a2, 0, 1, 1, 0.8, true)
          }
        }
      }
      const cols = [theme.accent, theme.bulbs[0], theme.bulbs[1], theme.accentSoft, theme.bulbs[3]]
      for (let i = 0; i < balls; i++) {
        const a = -1.0 + r() * 2.0
        const d = (0.25 + r() * 0.55) * k
        const rad = (0.075 + r() * 0.05) * k
        const bx = Math.sin(a) * d, bz = Math.cos(a) * d
        ball.sphere(rad, cols[i % cols.length], bx, 0.1 + rad * 0.9, bz, 14, 10)
        ball.cyl(rad * 0.28, rad * 0.28, rad * 0.3, '#d9ab55', bx, 0.1 + rad * 1.9, bz, 6)
      }
      for (let i = 0; i < 2; i++) {
        const a = -0.6 + i * 1.1, d = (0.3 + r() * 0.25) * k
        misc.sphere(0.06 * k, mix(theme.wood, theme.nightDeep, 0.2), Math.sin(a) * d, 0.1 + 0.05 * k, Math.cos(a) * d, 7, 5, 1, 1.5, 1)
      }
      // một ít tuyết rắc
      for (let i = 0; i < 4; i++) {
        const a = -0.9 + r() * 1.8, d = (0.2 + r() * 0.5) * k
        misc.sphere(0.035 * k, mix(theme.snow, theme.snowShade, 0.2), Math.sin(a) * d, 0.12 + r() * 0.04, Math.cos(a) * d, 5, 3, 1, 0.5, 1)
      }
      leaf.pop(); ball.pop(); misc.pop()
    }
    sprig(-1.65, 2.15, 0.75, 1.0, 5)
    sprig(3.0, -0.9, -2.35, 1.1, 5)
    sprig(-3.9, 0.9, 1.7, 1.0, 4)
    // tấm lót nỉ dưới đế
    misc.put(new THREE.CircleGeometry(2.3, 64), mix(theme.accent, theme.nightDeep, 0.4), 0, TABLE_Y + 0.004, 0, -Math.PI / 2, 0, 0, 1, 1, 1, false, false)
    misc.put(new THREE.RingGeometry(2.14, 2.2, 64), theme.accentSoft, 0, TABLE_Y + 0.007, 0, -Math.PI / 2, 0, 0, 1, 1, 1, false, false)
    // nến: bệ đồng, thân sáp
    const candle = (x: number, z: number, h: number) => {
      misc.cyl(0.22, 0.25, 0.04, '#b8793e', x, TABLE_Y + 0.02, z, 16)
      misc.cyl(0.17, 0.2, 0.03, '#c98b4a', x, TABLE_Y + 0.055, z, 16)
      misc.cyl(0.095, 0.1, h, '#efe2c4', x, TABLE_Y + 0.07 + h / 2, z, 14)
      misc.cyl(0.098, 0.098, 0.03, '#fff6e0', x, TABLE_Y + 0.07 + h - 0.01, z, 14)
      misc.sphere(0.024, '#efe2c4', x + 0.09, TABLE_Y + 0.07 + h * 0.7, z + 0.03, 6, 4, 1, 1.6, 1)
      misc.cyl(0.006, 0.006, 0.05, '#2a1c12', x, TABLE_Y + 0.07 + h + 0.02, z, 4)
      misc.torus(0.16, 0.012, '#b8793e', x + 0.28, TABLE_Y + 0.07, z, Math.PI / 2, 0, 0, 12, 5)
    }
    candle(-2.15, 1.2, 0.55)
    candle(-2.8, 0.35, 0.36)
    // kẹo gậy và bánh quy trên bàn
    for (let i = 0; i < 3; i++) {
      const x = 0.4 + i * 0.28, z = 3.1 - i * 0.08
      misc.cyl(0.014, 0.014, 0.4, '#f6efe3', x, TABLE_Y + 0.014, z, 6, 0, 0, Math.PI / 2 + 0.2 * i)
      misc.torus(0.05, 0.014, i % 2 ? theme.accent : '#f6efe3', x - 0.2, TABLE_Y + 0.05, z - 0.01, Math.PI / 2, 0, 0, 8, 5)
    }
    return { leaf: leaf.build().geometry, ball: ball.build().geometry, misc: misc.build().geometry }
  }, [theme, detail])
  useEffect(() => () => { geo.leaf.dispose(); geo.ball.dispose(); geo.misc.dispose() }, [geo])

  const flames = useRef<THREE.InstancedMesh>(null!)
  const glows = useRef<THREE.Points>(null!)
  const reduced = useApp((s) => s.reducedMotion)
  const FL: [number, number, number, number][] = [
    [-2.15, TABLE_Y + 0.07 + 0.55 + 0.09, 1.2, 1],
    [-2.8, TABLE_Y + 0.07 + 0.36 + 0.09, 0.35, 0.85],
  ]
  const glowPos = useMemo(() => new Float32Array([-2.15, FL[0][1] + 0.02, 1.2, -2.8, FL[1][1] + 0.02, 0.35]), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    const k = reduced ? 0 : 1
    for (let i = 0; i < 2; i++) {
      const a = 1 + k * (Math.sin(t * (11.3 - i * 1.6) + i * 2) * 0.08 + Math.sin(t * (7.1 - i * 0.8) + i) * 0.06)
      const [x, y, z, sc] = FL[i]
      _o.position.set(x, y, z)
      _o.scale.set(sc / Math.sqrt(a), sc * a, sc / Math.sqrt(a))
      _o.updateMatrix()
      flames.current.setMatrixAt(i, _o.matrix)
    }
    flames.current.instanceMatrix.needsUpdate = true
    ;(glows.current.material as THREE.PointsMaterial).size = 1.35 * (1 + k * Math.sin(t * 8.3) * 0.05)
  })

  return (
    <group>
      <mesh geometry={geo.leaf} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      <mesh geometry={geo.ball} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.18} metalness={0.55} envMapIntensity={1.4} />
      </mesh>
      <mesh geometry={geo.misc} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <instancedMesh ref={flames} args={[undefined, undefined, 2]} frustumCulled={false}>
        <sphereGeometry args={[0.05, 8, 6]} />
        <meshBasicMaterial color={[4, 2.2, 0.7]} toneMapped={false} />
      </instancedMesh>
      <points ref={glows} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[glowPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={glowTex} size={1.35} sizeAttenuation color={[0.9, 0.5, 0.18]} transparent
          blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}
        />
      </points>
    </group>
  )
}

export function Room() {
  const theme = useTheme()
  return (
    <group>
      <Table theme={theme} />
      <Backdrop theme={theme} />
      <FairyLights theme={theme} />
      <Props theme={theme} />
    </group>
  )
}
