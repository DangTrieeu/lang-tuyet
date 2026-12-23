import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GROUND_Y, TREE_POSITION } from '../core/layout'
import { live } from '../core/live'
import type { Theme } from '../core/palette'
import { QUALITY } from '../core/quality'
import { useApp, useTheme } from '../core/store'
import { acquireGlow, Builder, clamp01, mix, releaseGlow, rng, shade, starGeo } from './geo'
import { canTouch, pointerOut, pointerOver } from './interact'
import { pineTier } from './villageBuild'

/** Các tầng lá từ dưới lên: y đáy, cao, bán kính. Đỉnh tầng cuối ≈ 1.4 (y thế giới ≈ 0.7). */
const TIERS = [
  { y: 0.12, h: 0.46, r: 0.56 },
  { y: 0.4, h: 0.42, r: 0.46 },
  { y: 0.66, h: 0.38, r: 0.37 },
  { y: 0.9, h: 0.34, r: 0.28 },
  { y: 1.1, h: 0.3, r: 0.19 },
]
const TOP = 1.4
const STAR_Y = TOP + 0.06

function buildTree(t: Theme, detail: number) {
  const n = detail > 0.6 ? 9 : 7
  const leaf = new Builder(41, 0.04)
  const solid = new Builder(42, 0.03)
  const snow = shade(t.snow, 0.92)
  const pine = new THREE.Color(t.pine)
  TIERS.forEach((ti, i) => {
    const col = mix(pine, t.night, 0.1 - i * 0.02).multiplyScalar(0.95 + i * 0.05)
    pineTier(leaf, solid, 0, ti.y, 0, ti.r, ti.h, n, col, snow, i * 0.37)
  })
  // lõi tối lấp khe giữa các tầng
  leaf.cone(0.26, 1.2, mix(pine, t.nightDeep, 0.5), 0, 0.72, 0, 7)
  // thân và rễ
  solid.cyl(0.05, 0.075, 0.26, t.wood, 0, 0.1, 0, 7)
  solid.sphere(0.12, snow, 0, -0.01, 0, 8, 4, 1.9, 0.5, 1.9)
  // cục tuyết ở đầu cành
  const r = rng(43)
  TIERS.forEach((ti) => {
    for (let k = 0; k < 4; k++) {
      const a = r() * Math.PI * 2
      solid.sphere(0.022 + r() * 0.012, snow, Math.cos(a) * ti.r * 0.9, ti.y + 0.012, Math.sin(a) * ti.r * 0.9, 6, 4, 1, 0.65, 1)
    }
  })
  // quà dưới gốc
  const gifts: [number, number, number, number, THREE.ColorRepresentation][] = [
    [-0.44, 0.34, 0.13, 0.4, t.accent],
    [-0.22, 0.52, 0.09, 1.1, t.bulbs[0]],
    [0.26, 0.5, 0.1, 0.2, t.bulbs[2]],
    [0.46, 0.27, 0.13, 0.9, mix(t.pine, '#ffffff', 0.25)],
    [0.06, 0.6, 0.07, 0.5, t.accentSoft],
  ]
  for (const [gx, gz, sz, yaw, c] of gifts) {
    solid.boxB(sz, sz * 0.8, sz, c, gx, 0, gz, yaw)
    const rib = mix(t.accentSoft, '#ffffff', 0.2)
    solid.boxB(sz * 0.2, sz * 0.8 + 0.004, sz * 1.02, rib, gx, 0, gz, yaw)
    solid.boxB(sz * 1.02, sz * 0.8 + 0.004, sz * 0.2, rib, gx, 0, gz, yaw)
    solid.sphere(sz * 0.17, rib, gx, sz * 0.84, gz, 5, 4, 1.3, 0.8, 1)
  }

  // bóng đèn: xoắn ốc quanh các tầng
  const bulbs: { p: THREE.Vector3; hn: number; c: number }[] = []
  let ci = 0
  TIERS.forEach((ti) => {
    const count = Math.round(5 + (ti.r / 0.56) * 5 * (0.7 + detail * 0.3))
    for (let k = 0; k < count; k++) {
      const f = 0.3 + 0.62 * ((k * 0.618) % 1) // vị trí dọc theo sườn: 0 đỉnh → 1 đáy
      const a = (k / count) * Math.PI * 2 * 1.0 + ti.y * 7
      const rad = ti.r * f * 0.96 + 0.012
      const y = ti.y + ti.h * (1 - f) + 0.01
      bulbs.push({ p: new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad), hn: y / TOP, c: ci++ })
    }
  })
  return { leaf: leaf.build().geometry, solid: solid.build().geometry, bulbs }
}

const BASE_COLORS_TMP = new THREE.Color()
const _c = new THREE.Color()

/** Kiểu nhấp nháy: 0 lung linh, 1 đuổi nhau, 2 so le, 3 sóng dâng lên. */
function pattern(p: number, t: number, i: number, hn: number, still: boolean) {
  switch (p) {
    case 1: return 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 6 - i * 0.6), 2)
    case 2: return (i + Math.floor(t * 2.6)) % 2 === 0 ? 1 : 0.18
    case 3: return 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.2 - hn * 7), 2)
    default: return still ? 1 : 0.84 + 0.16 * Math.sin(t * 1.7 + i * 1.9)
  }
}

export function BigTree() {
  const theme = useTheme()
  const quality = useApp((s) => s.quality)
  const detail = QUALITY[quality].detail
  const built = useMemo(() => buildTree(theme, detail), [theme, detail])
  const starGeoM = useMemo(() => starGeo(0.085, 0.038, 0.035), [])
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])
  useEffect(() => () => built.leaf.dispose(), [built])
  useEffect(() => () => built.solid.dispose(), [built])
  useEffect(() => () => starGeoM.dispose(), [starGeoM])

  const bulbMesh = useRef<THREE.InstancedMesh>(null!)
  const foliageMat = useRef<THREE.MeshStandardMaterial>(null!)
  const star = useRef<THREE.Mesh>(null!)
  const starMat = useRef<THREE.MeshBasicMaterial>(null!)
  const halo = useRef<THREE.Sprite>(null!)
  const ground = useRef<THREE.MeshBasicMaterial>(null!)
  const st = useRef({ pat: 0, pop: -1 })
  const bulbCols = useMemo(() => built.bulbs.map((b) => new THREE.Color(theme.bulbs[b.c % theme.bulbs.length])), [built, theme])

  useLayoutEffect(() => {
    const m = bulbMesh.current
    const d = new THREE.Object3D()
    built.bulbs.forEach((b, i) => {
      d.position.copy(b.p)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
      m.setColorAt(i, BASE_COLORS_TMP.copy(bulbCols[i]).multiplyScalar(0.1))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [built, bulbCols])

  const warm = useMemo(() => new THREE.Color(theme.glow), [theme])
  const gold = useMemo(() => new THREE.Color('#ffcf6b').lerp(new THREE.Color(theme.glow), 0.4), [theme])

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05)
    const tw = clamp01((live.wake - 0.75) / 0.25)
    const t = state.clock.elapsedTime
    const reduced = useApp.getState().reducedMotion
    const m = bulbMesh.current
    const arr = m.instanceColor!.array as Float32Array
    const p = st.current.pat
    for (let i = 0; i < built.bulbs.length; i++) {
      const b = built.bulbs[i]
      const lit = clamp01((tw * 1.0 - b.hn * 0.72) / 0.28)
      const k = 0.1 + lit * 2.5 * pattern(p, t, i, b.hn, reduced)
      const c = bulbCols[i]
      arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k
    }
    m.instanceColor!.needsUpdate = true

    const starLit = clamp01((tw - 0.86) / 0.14)
    let pop = 0
    if (st.current.pop >= 0) {
      st.current.pop += d
      const u = st.current.pop / 0.7
      if (u >= 1) st.current.pop = -1
      else pop = Math.sin(u * Math.PI) * 0.35
    }
    const ease = starLit < 1 ? 1 - Math.pow(1 - starLit, 3) * (1 + 1.2 * (1 - starLit)) : 1
    const sc = Math.max(0.0001, (0.25 + 0.75 * ease) * (1 + pop))
    star.current.scale.setScalar(sc)
    star.current.rotation.y = reduced ? 0 : Math.sin(t * 0.8) * 0.5
    _c.copy(gold).multiplyScalar(0.3 + 2.4 * starLit * (1 + pop))
    starMat.current.color.copy(_c)
    const hs = (0.12 + 0.55 * starLit) * (1 + pop * 1.5) * (reduced ? 1 : 1 + 0.06 * Math.sin(t * 2.4))
    halo.current.scale.set(hs, hs, 1)
    ;(halo.current.material as THREE.SpriteMaterial).opacity = 0.9 * starLit
    foliageMat.current.emissiveIntensity = 0.16 * tw
    ground.current.color.copy(warm).multiplyScalar(0.42 * tw)
  })

  return (
    <group position={[TREE_POSITION[0], GROUND_Y - 0.004, TREE_POSITION[2]]}>
      <mesh geometry={built.leaf} castShadow receiveShadow>
        <meshStandardMaterial
          ref={foliageMat} vertexColors roughness={0.95}
          emissive={mix(theme.pine, '#9be8b0', 0.45).lerp(new THREE.Color(theme.glow), 0.2)} emissiveIntensity={0}
        />
      </mesh>
      <mesh geometry={built.solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.92} />
      </mesh>
      <instancedMesh ref={bulbMesh} args={[undefined, undefined, built.bulbs.length]} frustumCulled={false}>
        <sphereGeometry args={[0.026, 6, 4]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={star} geometry={starGeoM} position={[0, STAR_Y + 0.03, 0.0]}>
        <meshBasicMaterial ref={starMat} toneMapped={false} />
      </mesh>
      <sprite ref={halo} position={[0, STAR_Y + 0.03, 0.05]}>
        <spriteMaterial map={glowTex} color={mix(theme.glow, '#ffffff', 0.3)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {/* quầng sáng trên tuyết dưới gốc cây */}
      <mesh position={[0, 0.03, 0.05]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[0.95, 24]} />
        <meshBasicMaterial ref={ground} map={glowTex} color="#000" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* vùng chạm: hình nón rộng */}
      <mesh
        position={[0, 0.72, 0]}
        onClick={(e) => {
          if (!canTouch(e)) return
          e.stopPropagation()
          const s = useApp.getState()
          st.current.pat = (st.current.pat + 1) % 4
          st.current.pop = 0
          s.playSfx('chime')
          s.findSecret('tree')
        }}
        onPointerOver={pointerOver}
        onPointerOut={pointerOut}
      >
        <cylinderGeometry args={[0.22, 0.66, 1.5, 10]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}

