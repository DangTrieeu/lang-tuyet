import { GROUND_RADIUS, GROUND_Y, SNOWMAN_POSITION, TREE_POSITION } from '../core/layout'
import { smoothstep } from './geo'

export type HouseKind = 'cottage' | 'bakery' | 'church' | 'cabin' | 'inn' | 'manor' | 'tower'

export interface HouseSpot {
  kind: HouseKind
  x: number
  z: number
  /** bán kính nền phẳng quanh nhà */
  pad: number
}

/** Thứ tự = thứ tự thức dậy (wakeOf(i, n)). */
export const HOUSE_SPOTS: HouseSpot[] = [
  { kind: 'cottage', x: -1.36, z: 0.14, pad: 0.42 },
  { kind: 'bakery', x: 1.2, z: -0.3, pad: 0.5 },
  { kind: 'church', x: -0.95, z: -0.88, pad: 0.5 },
  { kind: 'cabin', x: -1.05, z: 0.85, pad: 0.42 },
  { kind: 'inn', x: 1.16, z: 0.76, pad: 0.52 },
  { kind: 'manor', x: 0.72, z: -1.0, pad: 0.42 },
  { kind: 'tower', x: -0.3, z: -1.45, pad: 0.3 },
]

export const LAKE = { cx: 0.4, cz: 1.12, a: 0.44, b: 0.26 }
export const TREE_XZ = { x: TREE_POSITION[0], z: TREE_POSITION[2] }
export const SNOW_XZ = { x: SNOWMAN_POSITION[0], z: SNOWMAN_POSITION[2] }

/** Đường mòn: các đoạn gấp khúc trong mặt phẳng xz. */
export const PATHS: [number, number][][] = [
  [[0.0, 1.82], [-0.12, 1.45], [-0.22, 1.0], [-0.2, 0.72], [-0.05, 0.5]],
  [[-0.05, 0.5], [-0.5, 0.4], [-0.85, 0.28], [-1.08, 0.2]],
  [[-0.05, 0.5], [0.35, 0.4], [0.7, 0.18], [0.95, -0.14]],
  [[-0.5, 0.4], [-0.78, -0.1], [-0.88, -0.45], [-0.9, -0.62]],
  [[-0.2, 0.72], [-0.7, 0.85], [-0.9, 0.9]],
  [[0.2, 0.45], [0.55, 0.55], [0.82, 0.62]],
]

/** Khoảng cách tới đường mòn gần nhất. */
export function pathDist(x: number, z: number) {
  let best = 9
  for (const p of PATHS) {
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1]
      const dx = bx - ax, dz = bz - az
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
      if (d < best) best = d
    }
  }
  return best
}

/** 0 ngoài hồ → 1 trong lòng hồ (đường bờ hơi méo cho tự nhiên). */
export function lakeMask(x: number, z: number) {
  const dx = (x - LAKE.cx) / LAKE.a, dz = (z - LAKE.cz) / LAKE.b
  const ang = Math.atan2(dz, dx)
  const wob = 1 + 0.08 * Math.sin(ang * 3 + 0.6) + 0.05 * Math.sin(ang * 5 + 2)
  const d = Math.hypot(dx, dz) / wob
  return 1 - smoothstep(0.8, 1.05, d)
}
/** Mép băng (bán kính chuẩn hoá) theo góc, dùng dựng tấm băng. */
export function lakeEdge(ang: number) {
  return 0.93 * (1 + 0.08 * Math.sin(ang * 3 + 0.6) + 0.05 * Math.sin(ang * 5 + 2))
}
export const ICE_Y = GROUND_Y - 0.032

function flatFactor(x: number, z: number) {
  let f = 1
  for (const h of HOUSE_SPOTS) f *= smoothstep(h.pad * 0.85, h.pad * 1.5, Math.hypot(x - h.x, z - h.z))
  f *= smoothstep(0.85, 1.2, Math.hypot(x - TREE_XZ.x, z - TREE_XZ.z))
  f *= smoothstep(0.26, 0.5, Math.hypot(x - SNOW_XZ.x, z - SNOW_XZ.z))
  return f
}

/** Chiều cao mặt tuyết tại (x, z). Phẳng đúng GROUND_Y quanh nhà, cây, người tuyết. */
export function groundH(x: number, z: number) {
  const r = Math.hypot(x, z)
  const und =
    0.04 * Math.sin(x * 2.1 + 0.7) * Math.cos(z * 1.7 - 0.3) +
    0.022 * Math.sin(x * 4.3 + z * 3.1 + 1.2) +
    0.014 * Math.sin(z * 5.7 - x * 2.3)
  const flat = flatFactor(x, z)
  const path = 1 - smoothstep(0.03, 0.12, pathDist(x, z))
  const lake = lakeMask(x, z)
  const ang = Math.atan2(z, x)
  const berm = 0.03 * smoothstep(1.3, GROUND_RADIUS, r) * (0.7 + 0.3 * Math.sin(ang * 5 + 1))
  let h = GROUND_Y + (und * (1 - path * 0.7) + berm) * flat - path * 0.012 * flat
  h = h * (1 - lake) + (ICE_Y - 0.03) * lake
  return h
}

/** Nền tuyết trên mặt đất cho phần chân nhà luôn chạm đất: lấy h tại tâm. */
export function baseY(x: number, z: number) {
  return groundH(x, z)
}

export function faceCenter(x: number, z: number) {
  return Math.atan2(0.0 - x, 0.35 - z)
}
