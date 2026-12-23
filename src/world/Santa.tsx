import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { live } from '../core/live'
import type { Theme } from '../core/palette'
import { acquireGlow, Builder, mix, releaseGlow } from './geo'

const Z = -12.6
const X_FROM = 6.2
const X_TO = -5.6
const SPARKS = 14

/** Một con tuần lộc hướng về -x, đang phi nước đại. Mũi ở x = 0. */
function reindeer(b: Builder, x: number, y: number, k: number, col: string, phase: number) {
  b.push(x, y, 0, 0)
  const s = k
  b.sphere(0.2 * s, col, 0.38 * s, 0, 0, 10, 8, 1.7, 0.8, 0.75)
  b.sphere(0.11 * s, col, 0.05 * s, 0.03 * s, 0, 8, 6, 1, 1, 0.9)
  // cổ và đầu
  b.put(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.3 * s, 6), col, 0.1 * s, 0.14 * s, 0, 0, 0, Math.PI / 2 + 0.7)
  b.sphere(0.075 * s, col, -0.05 * s, 0.22 * s, 0, 8, 6, 1.3, 1, 0.9)
  b.put(new THREE.ConeGeometry(0.035 * s, 0.12 * s, 6), col, -0.14 * s, 0.2 * s, 0, 0, 0, Math.PI / 2 + 0.2)
  // gạc
  for (const z of [-0.035 * s, 0.035 * s]) {
    b.put(new THREE.CylinderGeometry(0.008 * s, 0.01 * s, 0.26 * s, 4), col, -0.02 * s, 0.37 * s, z, 0, 0, -0.35)
    for (const [ox, oy, len, rot] of [[-0.06, 0.4, 0.13, 0.9], [-0.01, 0.46, 0.12, -0.4], [0.03, 0.34, 0.1, -0.9]] as const) {
      b.put(new THREE.CylinderGeometry(0.006 * s, 0.008 * s, len * s, 4), col, ox * s, oy * s, z, 0, 0, rot)
    }
  }
  // chân: hai chân trước vươn ra, hai chân sau đạp
  const legs: [number, number][] = [[0.12, -0.9 + phase], [0.2, -0.5 + phase], [0.55, 0.5 - phase], [0.63, 0.9 - phase]]
  for (const [lx, rot] of legs) {
    for (const z of [-0.06, 0.06]) {
      b.put(new THREE.CylinderGeometry(0.018 * s, 0.026 * s, 0.34 * s, 5), col, lx * s + Math.sin(rot) * 0.15 * s, -0.2 * s - Math.cos(rot) * 0.08 * s, z * s, 0, 0, rot * 0.7)
    }
  }
  b.sphere(0.04 * s, col, 0.62 * s, 0.02 * s, 0, 5, 4, 1.4, 0.7, 0.6)
  b.pop()
}

function buildSanta(theme: Theme) {
  const col = mix(theme.nightDeep, '#000000', 0.45).getStyle()
  const b = new Builder(91, 0)
  // đoàn tuần lộc phía trước (-x), xe và Ông già Noel ở x≈0..2
  reindeer(b, -2.3, 0.0, 0.95, col, 0.0)
  reindeer(b, -3.4, 0.05, 0.9, col, 0.5)
  reindeer(b, -4.5, 0.08, 0.9, col, 0.0)
  // dây cương
  b.put(new THREE.CylinderGeometry(0.01, 0.01, 2.9, 4), col, -0.95, 0.14, 0, 0, 0, Math.PI / 2 + 0.05)
  b.put(new THREE.CylinderGeometry(0.01, 0.01, 2.9, 4), col, -0.95, 0.1, 0, 0, 0, Math.PI / 2 - 0.05)
  // xe trượt
  b.box(1.2, 0.34, 0.5, col, 0.55, 0.1, 0)
  b.put(new THREE.CylinderGeometry(0.25, 0.28, 0.5, 10, 1, false, 0, Math.PI), col, 0.0, 0.18, 0, Math.PI / 2, 0, 0, 1, 1, 1)
  b.box(0.12, 0.5, 0.5, col, 1.2, 0.3, 0)
  b.put(new THREE.TorusGeometry(0.35, 0.03, 5, 14, Math.PI * 1.1), col, -0.0, -0.1, 0.22, 0, 0, Math.PI * 0.95)
  b.put(new THREE.TorusGeometry(0.35, 0.03, 5, 14, Math.PI * 1.1), col, -0.0, -0.1, -0.22, 0, 0, Math.PI * 0.95)
  b.box(1.5, 0.04, 0.04, col, 0.5, -0.32, 0.22)
  b.box(1.5, 0.04, 0.04, col, 0.5, -0.32, -0.22)
  // Ông già Noel
  b.sphere(0.27, col, 0.7, 0.55, 0, 10, 8, 1, 1.15, 1)
  b.sphere(0.14, col, 0.65, 0.92, 0, 8, 6)
  b.put(new THREE.ConeGeometry(0.15, 0.36, 7), col, 0.72, 1.14, 0, 0, 0, 0.7)
  b.sphere(0.055, col, 0.9, 1.26, 0, 6, 4)
  b.put(new THREE.CylinderGeometry(0.045, 0.05, 0.5, 5), col, 0.35, 0.65, 0.0, 0, 0, Math.PI / 2 + 0.6)
  // bao quà
  b.sphere(0.38, col, 1.15, 0.5, 0, 10, 8, 1, 1.15, 1)
  b.sphere(0.12, col, 1.15, 0.92, 0, 6, 4, 1, 0.6, 1)
  return b.build().geometry
}

export function Santa({ theme }: { theme: Theme }) {
  const geo = useMemo(() => buildSanta(theme), [theme])
  const glowTex = useMemo(() => acquireGlow(), [])
  useEffect(() => () => releaseGlow(), [])
  useEffect(() => () => geo.dispose(), [geo])
  const group = useRef<THREE.Group>(null!)
  const sparks = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])

  useLayoutEffect(() => {
    for (let i = 0; i < SPARKS; i++) sparks.current.setColorAt(i, new THREE.Color(theme.moon).lerp(new THREE.Color('#fff2c9'), (i % 3) / 3).multiplyScalar(1.8))
    sparks.current.instanceColor!.needsUpdate = true
  }, [theme])

  useFrame((s) => {
    const p = live.santa
    const g = group.current
    const show = p > 0.001 && p < 0.999
    g.visible = show
    sparks.current.visible = show
    if (!show) return
    const t = s.clock.elapsedTime
    const e = p * p * (3 - 2 * p) * 0.35 + p * 0.65
    const x = X_FROM + (X_TO - X_FROM) * e
    const y = 3.4 + Math.sin(p * Math.PI * 3.2) * 0.3 + (0.5 - p) * 0.4
    g.position.set(x, y, Z)
    // chúi mũi theo độ dốc của quỹ đạo, lắc nhẹ như đang phi
    const slope = Math.cos(p * Math.PI * 3.2) * 0.35 * Math.PI * 3.2 / (X_FROM - X_TO) * 1.0
    g.rotation.z = -Math.atan(slope) * 0.8 + Math.sin(t * 6) * 0.025
    for (let i = 0; i < SPARKS; i++) {
      const f = i / SPARKS
      o.position.set(x + 2.2 + f * 3.2 + Math.sin(t * 3 + i) * 0.1, y - 0.25 + Math.sin(t * 5 + i * 1.7) * 0.12 - f * 0.1, Z + 0.1)
      o.scale.setScalar(0.4 * (1 - f) * (0.8 + 0.2 * Math.sin(t * 9 + i * 2)))
      o.updateMatrix()
      sparks.current.setMatrixAt(i, o.matrix)
    }
    sparks.current.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <group ref={group} visible={false}>
        <mesh geometry={geo}>
          <meshBasicMaterial vertexColors />
        </mesh>
      </group>
      <instancedMesh ref={sparks} args={[undefined, undefined, SPARKS]} frustumCulled={false} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glowTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </>
  )
}
