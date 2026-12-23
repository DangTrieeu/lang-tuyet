import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SNOWMAN_POSITION } from '../core/layout'
import { useApp, useTheme } from '../core/store'
import { Builder, mix, shade } from './geo'
import { canTouch, debugWorld, pointerOut, pointerOver } from './interact'
import { groundH } from './terrain'

const HEAD_Y = 0.485
const HOP = 1.5

export function Snowman() {
  const theme = useTheme()
  const body = useRef<THREE.Group>(null!)
  const hat = useRef<THREE.Group>(null!)
  const anim = useRef({ t: -1 })
  useEffect(() => {
    debugWorld({ snow: anim.current })
  }, [])

  const geo = useMemo(() => {
    const b = new Builder(31, 0.02)
    const snow = shade(theme.snow, 0.94)
    const coal = '#1c2130'
    b.sphere(0.155, snow, 0, 0.12, 0, 12, 9)
    b.sphere(0.115, snow, 0, 0.3, 0, 12, 9)
    b.sphere(0.085, snow, 0, 0.445, 0.005, 12, 9)
    // mặt
    b.sphere(0.011, coal, -0.03, 0.46, 0.078, 5, 4)
    b.sphere(0.011, coal, 0.03, 0.46, 0.078, 5, 4)
    b.put(new THREE.ConeGeometry(0.013, 0.07, 6), '#e98a3c', 0, 0.44, 0.115, Math.PI / 2, 0, 0, 1, 1, 1, true)
    for (let i = 0; i < 5; i++) {
      const a = -0.5 + i * 0.25
      b.sphere(0.006, coal, Math.sin(a) * 0.045, 0.41 - Math.abs(a) * 0.012 + 0.0, 0.074 + Math.cos(a) * 0.006, 4, 3)
    }
    // cúc áo
    for (const y of [0.34, 0.27, 0.2]) b.sphere(0.011, coal, 0, y, y > 0.3 ? 0.113 : 0.105, 5, 4)
    // khăn
    b.torus(0.083, 0.02, theme.accent, 0, 0.375, 0, Math.PI / 2, 0, 0, 12, 6)
    b.box(0.035, 0.1, 0.014, theme.accent, 0.06, 0.32, 0.075, 0, 0, 0.0)
    b.box(0.035, 0.012, 0.016, mix(theme.accent, theme.accentSoft, 0.5), 0.06, 0.285, 0.076)
    // tay cành cây
    for (const sg of [-1, 1]) {
      b.put(new THREE.CylinderGeometry(0.006, 0.008, 0.2, 5), theme.wood, sg * 0.16, 0.32, 0, 0, 0, sg * -1.0)
      b.put(new THREE.CylinderGeometry(0.004, 0.005, 0.06, 4), theme.wood, sg * 0.235, 0.375, 0, 0, 0, sg * -0.2)
      b.put(new THREE.CylinderGeometry(0.004, 0.005, 0.05, 4), theme.wood, sg * 0.215, 0.39, 0, 0, 0, sg * -1.6)
    }
    return b.build().geometry
  }, [theme])
  const hatGeo = useMemo(() => {
    const b = new Builder(32, 0.02)
    b.cyl(0.085, 0.09, 0.014, '#232838', 0, 0.007, 0, 12)
    b.cyl(0.052, 0.058, 0.085, '#2a3044', 0, 0.056, 0, 12)
    b.cyl(0.059, 0.059, 0.02, theme.accent, 0, 0.03, 0, 12)
    b.cyl(0.05, 0.05, 0.008, '#2a3044', 0, 0.1, 0, 12)
    b.sphere(0.018, theme.snow, 0.0, 0.112, 0, 6, 4, 1.2, 0.5, 1.2)
    return b.build().geometry
  }, [theme])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => () => hatGeo.dispose(), [hatGeo])

  const base = useMemo(() => [SNOWMAN_POSITION[0], groundH(SNOWMAN_POSITION[0], SNOWMAN_POSITION[2]) - 0.006, SNOWMAN_POSITION[2]] as const, [])

  useFrame((_, dt) => {
    const a = anim.current
    const d = Math.min(dt, 0.05)
    if (a.t < 0) return
    a.t += d
    const t = a.t
    // thân: ngồi xuống, bật lên, đáp xuống
    let y = 0, sy = 1, sxz = 1
    if (t < 0.14) { const k = t / 0.14; sy = 1 - 0.1 * k; sxz = 1 + 0.06 * k }
    else if (t < 0.7) {
      const k = (t - 0.14) / 0.56
      y = 0.2 * 4 * k * (1 - k)
      sy = 0.9 + 0.2 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5)
      sxz = 1.06 - 0.08 * k
    } else if (t < 1.0) { const k = (t - 0.7) / 0.3; const sq = Math.sin(k * Math.PI); sy = 1 - 0.1 * sq; sxz = 1 + 0.06 * sq }
    body.current.position.y = y
    body.current.scale.set(sxz, sy, sxz)
    // mũ: bay vòng trên cao rồi rơi lại đúng đầu
    const u = (t - 0.16) / 1.05
    const g = hat.current
    if (u > 0 && u < 1) {
      const e = 4 * u * (1 - u)
      g.position.set(Math.sin(u * Math.PI) * 0.09, HEAD_Y + 0.02 + 0.42 * e, 0.0)
      g.rotation.set(0, u * Math.PI * 4, Math.sin(u * Math.PI * 2) * 0.5)
    } else {
      g.position.set(0, HEAD_Y, 0)
      g.rotation.set(0, 0, 0)
    }
    if (t > HOP) { a.t = -1; body.current.position.y = 0; body.current.scale.set(1, 1, 1) }
  })

  return (
    <group position={base as unknown as [number, number, number]} rotation={[0, 0.35, 0]}>
      <group ref={body}>
        <mesh geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.95} />
        </mesh>
        <group ref={hat} position={[0, HEAD_Y, 0]}>
          <mesh geometry={hatGeo} castShadow>
            <meshStandardMaterial vertexColors roughness={0.8} />
          </mesh>
        </group>
      </group>
      {/* vùng chạm rộng cho ngón tay */}
      <mesh
        position={[0, 0.3, 0]}
        onClick={(e) => {
          if (!canTouch(e)) return
          e.stopPropagation()
          if (anim.current.t >= 0) return
          anim.current.t = 0
          const s = useApp.getState()
          s.playSfx('hop')
          s.findSecret('snowman')
        }}
        onPointerOver={pointerOver}
        onPointerOut={pointerOut}
      >
        <cylinderGeometry args={[0.3, 0.3, 0.75, 8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}
