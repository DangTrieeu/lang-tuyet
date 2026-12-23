import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { STAND_TOP, TABLE_Y } from '../core/layout'
import { QUALITY } from '../core/quality'
import { useApp, useTheme } from '../core/store'
import { Builder, disposeSoon, mix } from './geo'
import { makeWoodTexture } from './wood'

const H = STAND_TOP - TABLE_Y

/** Mặt cắt tiện gỗ (bán kính, độ cao so với mặt bàn). */
const PROFILE: [number, number][] = [
  [0.0, 0.0], [1.62, 0.0], [1.7, 0.015], [1.745, 0.055], [1.73, 0.1], [1.62, 0.128], [1.5, 0.145], [1.42, 0.165],
  [1.3, 0.185], [1.16, 0.24], [1.04, 0.31], [0.96, 0.38],
  [0.985, 0.415], [1.01, 0.45], [0.99, 0.485], [0.94, 0.51],
  [0.9, 0.56], [0.89, 0.62], [0.92, 0.68],
  [1.0, 0.74], [1.1, 0.8], [1.19, 0.86], [1.26, 0.915], [1.3, 0.96], [1.31, 0.995], [1.27, H],
  [1.2, H], [1.0, H - 0.02], [0, H - 0.03],
]

export function Stand() {
  const theme = useTheme()
  const detail = QUALITY[useApp((s) => s.quality)].detail

  const woodTex = useMemo(() => {
    const t = makeWoodTexture(mix(theme.wood, '#c88a50', 0.4).getStyle(), { seed: 11 })
    t.repeat.set(5, 1)
    return t
  }, [theme])
  const lathe = useMemo(() => {
    const pts = PROFILE.map(([r, y]) => new THREE.Vector2(r, y))
    const g = new THREE.LatheGeometry(pts, Math.max(40, Math.round(88 * detail)))
    // chuyển v theo chiều cao để vân chạy dọc
    return g
  }, [detail])
  const copper = useMemo(() => {
    const b = new Builder(3, 0.04)
    const cu = mix('#c4793f', theme.accentSoft, 0.08)
    const cuD = mix('#9a5a2c', theme.wood, 0.2)
    const seg = Math.max(40, Math.round(96 * detail))
    // vành miệng đế ôm sát mặt cầu (bán kính 1.265 ở y = STAND_TOP)
    b.torus(1.3, 0.05, cu, 0, H - 0.005, 0, Math.PI / 2, 0, 0, seg, 10)
    b.torus(1.285, 0.03, cuD, 0, H - 0.1, 0, Math.PI / 2, 0, 0, seg, 8)
    b.torus(1.5, 0.026, cu, 0, 0.165, 0, Math.PI / 2, 0, 0, seg, 8)
    b.torus(0.945, 0.022, cu, 0, 0.545, 0, Math.PI / 2, 0, 0, seg, 8)
    b.torus(1.0, 0.016, cuD, 0, 0.37, 0, Math.PI / 2, 0, 0, seg, 6)
    // đinh tán nhỏ quanh vành
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      b.sphere(0.017, cu, Math.cos(a) * 1.325, H - 0.05, Math.sin(a) * 1.325, 6, 4)
    }
    return b.build().geometry
  }, [theme, detail])
  useEffect(() => () => lathe.dispose(), [lathe])
  useEffect(() => () => copper.dispose(), [copper])
  useEffect(() => () => disposeSoon(woodTex), [woodTex])

  return (
    <group position={[0, TABLE_Y - 0.004, 0]}>
      <mesh geometry={lathe} castShadow receiveShadow>
        <meshStandardMaterial map={woodTex} color="#ffffff" roughness={0.55} metalness={0.0} envMapIntensity={0.8} />
      </mesh>
      <mesh geometry={copper} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.32} metalness={0.9} envMapIntensity={1.4} />
      </mesh>
    </group>
  )
}
