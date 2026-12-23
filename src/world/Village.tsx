import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { debugPins } from '../core/boot'
import { live, wakeOf } from '../core/live'
import { QUALITY } from '../core/quality'
import { useApp, useTheme } from '../core/store'
import { acquireGlow, Builder, mix, releaseGlow, type Range } from './geo'
import { canTouch, debugWorld, pointerOut, pointerOver } from './interact'
import { Snowman } from './Snowman'
import { BigTree } from './Tree'
import { HOUSE_SPOTS } from './terrain'
import { buildGround, buildIce, buildVillage } from './villageBuild'

const N = HOUSE_SPOTS.length
const SMOKE_PER = 5
const SIL_TIME = 1.9

const _o = new THREE.Object3D()
const _col = new THREE.Color()
const _on = new THREE.Color()
const _off = new THREE.Color()
const _gl = new THREE.Color()

function groupRanges(ranges: Range[]) {
  const by: Range[][] = Array.from({ length: N }, () => [])
  for (const r of ranges) by[r.group]?.push(r)
  return by
}

/** Người đi ngang cửa sổ: đầu và thân, cao 1 đơn vị, chân ở y=0. */
function silhouetteGeo() {
  const b = new Builder(5, 0)
  b.cyl(0.13, 0.2, 0.55, '#1a0f0a', 0, 0.3, 0, 7)
  b.sphere(0.13, '#1a0f0a', 0, 0.74, 0, 8, 6)
  b.sphere(0.2, '#1a0f0a', 0, 0.12, 0, 8, 5, 1, 0.7, 0.5)
  return b.build().geometry
}

export function Village() {
  const theme = useTheme()
  const quality = useApp((s) => s.quality)
  const detail = QUALITY[quality].detail
  const gl = useThree((s) => s.gl)

  const built = useMemo(() => buildVillage(theme, detail), [theme, detail])
  const ground = useMemo(() => buildGround(theme, detail), [theme, detail])
  const ice = useMemo(() => buildIce(theme), [theme])
  const silGeo = useMemo(silhouetteGeo, [])
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])
  useEffect(() => () => built.solid.dispose(), [built])
  useEffect(() => () => built.panes.dispose(), [built])
  useEffect(() => () => built.glows.dispose(), [built])
  useEffect(() => () => built.pineGeo.dispose(), [built])
  useEffect(() => () => ground.dispose(), [ground])
  useEffect(() => () => ice.dispose(), [ice])
  useEffect(() => () => silGeo.dispose(), [silGeo])

  const paneBy = useMemo(() => groupRanges(built.paneRanges), [built])
  const glowBy = useMemo(() => groupRanges(built.glowRanges), [built])
  const pineMesh = useRef<THREE.InstancedMesh>(null!)
  const smokeMesh = useRef<THREE.InstancedMesh>(null!)
  const root = useRef<THREE.Group>(null!)
  const silMesh = useRef<THREE.Mesh>(null!)
  const state = useRef({
    played: new Array<boolean>(N).fill(false),
    sil: { house: -1, t: 0 },
    lastSum: -1,
  })

  useLayoutEffect(() => {
    for (const a of [built.panes.attributes.color, built.glows.attributes.color]) (a as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
    state.current.lastSum = -1
    // thông nhỏ
    const m = pineMesh.current
    built.pines.forEach((p, i) => {
      _o.position.set(p.x, p.y, p.z)
      _o.rotation.set(0, p.yaw, 0)
      _o.scale.setScalar(p.s)
      _o.updateMatrix()
      m.setMatrixAt(i, _o.matrix)
      m.setColorAt(i, _col.setRGB(p.tint, p.tint, p.tint))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [built])

  // công cụ gỡ lỗi: lộ renderer/scene khi ?debug
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    debugWorld({ gl, scene, camera, THREE, frames: 0 })
  }, [gl, scene, camera])

  useEffect(() => debugWorld({ village: root.current, vstate: state.current, silMesh: silMesh.current }), [])

  const smokeCount = built.smoke.length * SMOKE_PER

  useFrame((fs, dt) => {
    const S = state.current
    const d = Math.min(dt, 0.05)
    const dbg = (window as unknown as { __world?: { frames: number } }).__world
    if (dbg) dbg.frames++
    const t = fs.clock.elapsedTime
    const pinned = debugPins.wake !== undefined

    // ---- thức dậy ----
    let sum = 0
    const lit: number[] = _lit
    for (let i = 0; i < N; i++) {
      lit[i] = wakeOf(i, N)
      sum += lit[i]
      if (lit[i] > 0.02 && !S.played[i]) {
        S.played[i] = true
        if (!pinned) useApp.getState().playSfx('light')
      }
    }
    if (live.wake < 0.01) S.played.fill(false)

    // ---- bóng người đi qua cửa sổ ----
    const sil = S.sil
    if (sil.house >= 0) {
      sil.t += d
      const h = built.houses[sil.house]
      const info = h.sil
      const u = sil.t / SIL_TIME
      if (u >= 1 || !info) {
        sil.house = -1
        silMesh.current.visible = false
        S.lastSum = -1
      } else {
        const sh = info.h * 0.94
        const figW = sh * 0.4
        const amp = Math.max(0, info.w / 2 - figW / 2 - 0.004)
        const e = u * u * (3 - 2 * u)
        const off = (e * 2 - 1) * amp
        const cs = Math.cos(info.yaw), sn = Math.sin(info.yaw)
        silMesh.current.visible = true
        silMesh.current.position.set(
          info.pos.x + cs * off + sn * 0.006,
          info.pos.y - info.h / 2 + 0.006 + Math.abs(Math.sin(u * Math.PI * 4)) * 0.006,
          info.pos.z - sn * off + cs * 0.006,
        )
        silMesh.current.rotation.y = info.yaw
        silMesh.current.scale.set(sh * 1.05, sh, sh * 0.5)
      }
    }
    const act = sil.house

    // ---- màu cửa sổ và quầng sáng (chỉ ghi khi có thay đổi) ----
    const flicker = sum > 0 ? Math.sin(t * 7.1) * 0.02 + Math.sin(t * 3.3 + 1) * 0.02 : 0
    const key = sum + (act >= 0 ? 10 + Math.sin(t * 20) : 0) + flicker
    if (key !== S.lastSum) {
      S.lastSum = key
      _off.set(theme.snowShade).multiplyScalar(0.2)
      _on.set(theme.glow).multiplyScalar(2.0)
      const pc = built.panes.attributes.color as THREE.BufferAttribute
      const gc = built.glows.attributes.color as THREE.BufferAttribute
      for (let i = 0; i < N; i++) {
        const f = lit[i]
        const boost = act === i ? 1.6 : 1
        const fl = 1 + flicker * (0.6 + (i % 3) * 0.3)
        _col.copy(_off).lerp(_on, f).multiplyScalar(f > 0 ? fl * boost : 1)
        for (const r of paneBy[i]) for (let v = r.start; v < r.start + r.count; v++) pc.setXYZ(v, _col.r, _col.g, _col.b)
        _gl.set(theme.glow).multiplyScalar(0.5 * f * boost)
        for (const r of glowBy[i]) for (let v = r.start; v < r.start + r.count; v++) gc.setXYZ(v, _gl.r, _gl.g, _gl.b)
      }
      pc.needsUpdate = true
      gc.needsUpdate = true
    }

    // ---- khói ----
    const sm = smokeMesh.current
    for (let j = 0; j < built.smoke.length; j++) {
      const src = built.smoke[j]
      const house = built.smokeHouse[j]
      const f = lit[house]
      for (let p = 0; p < SMOKE_PER; p++) {
        const ph = (t * 0.1 + p / SMOKE_PER + j * 0.31) % 1
        const sc = (0.016 + 0.05 * ph) * (1 - Math.pow(ph, 4)) * (0.15 + 0.85 * f)
        _o.position.set(
          src.x + Math.sin(ph * 5 + j * 2) * 0.02 * ph + ph * 0.07,
          src.y + ph * 0.3,
          src.z + Math.cos(ph * 4 + j) * 0.015 * ph,
        )
        _o.scale.setScalar(Math.max(0.0001, sc))
        _o.updateMatrix()
        sm.setMatrixAt(j * SMOKE_PER + p, _o.matrix)
      }
    }
    sm.instanceMatrix.needsUpdate = true
  })

  const smokeCol = useMemo(() => mix(theme.snowShade, theme.snow, 0.5), [theme])

  return (
    <group ref={root}>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      <mesh geometry={ice} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.14} metalness={0.05} envMapIntensity={1.3} />
      </mesh>
      <mesh geometry={built.solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.92} />
      </mesh>
      <mesh geometry={built.panes}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <instancedMesh ref={pineMesh} args={[built.pineGeo, undefined, built.pines.length]} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </instancedMesh>
      <mesh geometry={built.glows} renderOrder={3}>
        <meshBasicMaterial
          vertexColors map={glowTex} transparent blending={THREE.AdditiveBlending}
          depthWrite={false} toneMapped={false}
        />
      </mesh>
      <instancedMesh ref={smokeMesh} args={[undefined, undefined, smokeCount]} frustumCulled={false} renderOrder={2}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={smokeCol} roughness={1} transparent opacity={0.5} depthWrite={false} />
      </instancedMesh>
      <mesh ref={silMesh} geometry={silGeo} visible={false}>
        <meshBasicMaterial vertexColors />
      </mesh>

      {built.houses.map((h, i) => (
        <mesh
          key={i}
          position={[h.x, h.y + h.hit.h / 2, h.z]}
          rotation={[0, h.rot, 0]}
          onClick={(e) => {
            if (!canTouch(e)) return
            e.stopPropagation()
            if (state.current.sil.house >= 0) return
            state.current.sil.house = i
            state.current.sil.t = 0
            const s = useApp.getState()
            s.playSfx('light')
            s.findSecret('house')
          }}
          onPointerOver={pointerOver}
          onPointerOut={pointerOut}
        >
          <boxGeometry args={[h.hit.w, h.hit.h, h.hit.d]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}

      <Snowman />
      <BigTree />
    </group>
  )
}

const _lit: number[] = new Array(N).fill(0)
