import * as THREE from 'three'
import { GROUND_RADIUS, GROUND_Y } from '../core/layout'
import type { Theme } from '../core/palette'
import { Builder, mix, rng, shade, smoothstep, tierGeo } from './geo'
import { HOUSE_BUILDERS, makePalette, type Hit, type Kit, type Sil } from './houses'
import {
  HOUSE_SPOTS, ICE_Y, LAKE, SNOW_XZ, TREE_XZ, faceCenter, groundH, lakeEdge, lakeMask, pathDist,
} from './terrain'

export interface HouseInfo { x: number; y: number; z: number; rot: number; hit: Hit; sil: Sil | null }

/** Một tầng thông có tuyết phủ trên đỉnh, thêm vào builder `s` (lá) và `snow` (tuyết). */
export function pineTier(
  leaf: Builder, snow: Builder, x: number, y: number, z: number, r: number, h: number, n: number,
  leafCol: THREE.ColorRepresentation, snowCol: THREE.ColorRepresentation, yaw = 0,
) {
  leaf.put(tierGeo(r, h, n, 0.8), leafCol, x, y, z, 0, yaw, 0, 1, 1, 1, true)
  const hc = h * 0.5
  const rc = r * (hc / h) * 1.08
  snow.put(tierGeo(rc, hc, n, 0.76), snowCol, x, y + h + 0.012 - hc, z, 0, yaw, 0, 1, 1, 1, true)
}

export function buildGround(t: Theme, detail: number) {
  const R = GROUND_RADIUS
  const segs = Math.max(36, Math.round(84 * detail / 2) * 2)
  const top = Math.max(16, Math.round(36 * detail))
  const side = 7
  const yBot = -1.66
  const count = 1 + top * segs + side * segs
  const pos = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const snow = shade(t.snow, 0.93)
  const shadeC = new THREE.Color(t.snowShade)
  const trodden = mix(t.snowShade, t.accentSoft, 0.35).multiplyScalar(0.95)
  const night = new THREE.Color(t.night)
  const c = new THREE.Color()
  const tmp = new THREE.Color()
  let vi = 0
  const put = (x: number, y: number, z: number, color: THREE.Color) => {
    pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = z
    col[vi * 3] = color.r; col[vi * 3 + 1] = color.g; col[vi * 3 + 2] = color.b
    vi++
  }
  const topColor = (x: number, z: number, y: number) => {
    const n = y - GROUND_Y
    c.copy(snow)
    c.lerp(shadeC, 0.38 * smoothstep(0.0, -0.03, n) + 0.06)
    const p = 1 - smoothstep(0.035, 0.11, pathDist(x, z))
    c.lerp(tmp.copy(trodden), 0.6 * p)
    c.lerp(shadeC, 0.5 * lakeMask(x, z))
    c.lerp(shadeC, 0.22 * smoothstep(1.55, R, Math.hypot(x, z)))
    return c
  }
  // tâm
  put(0, groundH(0, 0), 0, topColor(0, 0, groundH(0, 0)))
  for (let k = 1; k <= top; k++) {
    const r = (R * k) / top
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      const y = groundH(x, z)
      put(x, y, z, topColor(x, z, y))
    }
  }
  const edgeStart = 1 + (top - 1) * segs
  for (let j = 1; j <= side; j++) {
    const f = j / side
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const ye = pos[(edgeStart + i) * 3 + 1]
      const y = ye + (yBot - ye) * (f * (2 - f) * 0.5 + f * 0.5 * f) // dốc nhanh rồi thoải
      const r = Math.min(R, 0.972 * Math.sqrt(Math.max(0.01, 4 - y * y)))
      c.copy(snow).lerp(shadeC, Math.min(1, f * 2.2)).lerp(night, smoothstep(0.15, 0.9, f) * 0.85).multiplyScalar(1 - 0.35 * f)
      put(Math.cos(a) * r, y, Math.sin(a) * r, c)
    }
  }
  const idx: number[] = []
  const ring = (k: number, i: number) => (k === 0 ? 0 : 1 + (k - 1) * segs + (i % segs))
  for (let i = 0; i < segs; i++) idx.push(0, ring(1, i + 1), ring(1, i))
  for (let k = 1; k < top + side; k++) {
    for (let i = 0; i < segs; i++) {
      const a = ring(k, i), b = ring(k, i + 1), cc = ring(k + 1, i), d = ring(k + 1, i + 1)
      idx.push(a, b, cc, b, d, cc)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function buildIce(t: Theme) {
  const segs = 40, rings = 4
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const centerC = mix(t.night, t.moon, 0.55).multiplyScalar(0.9)
  const edgeC = mix(t.snowShade, t.moon, 0.4).multiplyScalar(0.95)
  const c = new THREE.Color()
  pos.push(LAKE.cx, ICE_Y, LAKE.cz)
  c.copy(centerC); col.push(c.r, c.g, c.b)
  for (let k = 1; k <= rings; k++) {
    const f = k / rings
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const e = lakeEdge(a) * f
      pos.push(LAKE.cx + Math.cos(a) * LAKE.a * e, ICE_Y, LAKE.cz + Math.sin(a) * LAKE.b * e)
      c.copy(centerC).lerp(edgeC, f * f); col.push(c.r, c.g, c.b)
    }
  }
  const ring = (k: number, i: number) => (k === 0 ? 0 : 1 + (k - 1) * segs + (i % segs))
  for (let i = 0; i < segs; i++) idx.push(0, ring(1, i + 1), ring(1, i))
  for (let k = 1; k < rings; k++) {
    for (let i = 0; i < segs; i++) {
      const a = ring(k, i), b = ring(k, i + 1), cc = ring(k + 1, i), d = ring(k + 1, i + 1)
      idx.push(a, b, cc, b, d, cc)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Các đoạn hàng rào (toạ độ xz). */
const FENCES: [number, number][][] = [
  [[-0.72, 1.34], [-0.9, 1.12]],
  [[0.7, 0.28], [0.98, 0.36]],
]

interface Placed { x: number; z: number; r: number }

export function buildVillage(t: Theme, detail: number) {
  const C = makePalette(t)
  const solid = new Builder(1, 0.05)
  const panes = new Builder(2, 0, false)
  const glows = new Builder(3, 0, true)
  const houses: HouseInfo[] = []
  const smoke: THREE.Vector3[] = []
  const smokeHouse: number[] = []

  HOUSE_SPOTS.forEach((sp, i) => {
    const y = groundH(sp.x, sp.z)
    const rot = faceCenter(sp.x, sp.z)
    const kit: Kit = {
      s: solid, p: panes, g: glows, idx: i, C, smoke: [], sil: null,
      hit: { w: 0.6, h: 0.6, d: 0.6 },
    }
    solid.group = panes.group = glows.group = i
    for (const b of [solid, panes, glows]) b.push(sp.x, y, sp.z, rot)
    HOUSE_BUILDERS[sp.kind](kit)
    for (const b of [solid, panes, glows]) b.pop()
    for (const v of kit.smoke) { smoke.push(v.clone()); smokeHouse.push(i) }
    houses.push({ x: sp.x, y, z: sp.z, rot, hit: kit.hit, sil: kit.sil })
  })

  // ---- cột đèn ----
  const nearest = (x: number, z: number) => {
    let best = 0, bd = 9
    HOUSE_SPOTS.forEach((h, i) => {
      const d = Math.hypot(h.x - x, h.z - z)
      if (d < bd) { bd = d; best = i }
    })
    return best
  }
  const lamps: [number, number][] = [[-0.36, 1.36], [0.12, 0.8], [-0.6, 0.48], [0.62, 0.46], [-0.82, -0.3]]
  const placed: Placed[] = HOUSE_SPOTS.map((h) => ({ x: h.x, z: h.z, r: h.pad + 0.12 }))
  placed.push({ x: TREE_XZ.x, z: TREE_XZ.z, r: 0.7 }, { x: SNOW_XZ.x, z: SNOW_XZ.z, r: 0.34 })
  for (const [lx, lz] of lamps) {
    const hi = nearest(lx, lz)
    const y = groundH(lx, lz)
    solid.group = panes.group = glows.group = hi
    for (const b of [solid, panes, glows]) b.push(lx, y, lz, 0)
    solid.cyl(0.034, 0.04, 0.03, C.woodD, 0, 0.015, 0, 7)
    solid.cyl(0.011, 0.014, 0.26, C.woodD, 0, 0.15, 0, 6)
    solid.cyl(0.026, 0.01, 0.014, C.woodD, 0, 0.285, 0, 6)
    panes.put(new THREE.CylinderGeometry(0.022, 0.018, 0.04, 6), '#ffffff', 0, 0.312, 0, 0, 0, 0, 1, 1, 1, false, false)
    solid.cone(0.034, 0.03, C.woodD, 0, 0.347, 0, 6)
    solid.sphere(0.03, C.snow, 0, 0.36, 0, 6, 4, 1, 0.5, 1)
    glows.put(new THREE.PlaneGeometry(0.3, 0.3), '#ffffff', 0, 0.31, 0, 0, 0, 0, 1, 1, 1, false, false)
    glows.put(new THREE.PlaneGeometry(0.3, 0.3), '#ffffff', 0, 0.31, 0, 0, Math.PI / 2, 0, 1, 1, 1, false, false)
    glows.put(new THREE.PlaneGeometry(0.55, 0.55), '#ffffff', 0, 0.03, 0, -Math.PI / 2, 0, 0, 1, 1, 1, false, false)
    for (const b of [solid, panes, glows]) b.pop()
    placed.push({ x: lx, z: lz, r: 0.1 })
  }

  // ---- hàng rào ----
  const fence = (pts: [number, number][]) => {
    solid.group = 0
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1]
      const len = Math.hypot(bx - ax, bz - az)
      const steps = Math.max(1, Math.round(len / 0.07))
      const th = Math.atan2(-(bz - az), bx - ax)
      for (let i = 0; i <= steps; i++) {
        const f = i / steps
        const x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = groundH(x, z)
        const h = 0.075 + (((i * 7 + k * 3) % 5) - 2) * 0.004
        solid.boxB(0.018, h, 0.01, C.trim, x, y - 0.005, z, th)
        solid.put(new THREE.ConeGeometry(0.0128, 0.02, 4), C.trim, x, y + h + 0.005, z, 0, th + Math.PI / 4, 0, 1, 1, 1, true)
        if (i % 2 === 0) solid.sphere(0.012, C.snow, x, y + h + 0.018, z, 5, 3, 1, 0.55, 1)
        placed.push({ x, z, r: 0.04 })
      }
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = groundH(mx, mz)
      for (const hh of [0.03, 0.058]) solid.box(len + 0.01, 0.01, 0.008, C.woodL, mx, my + hh, mz, th)
    }
  }
  for (const run of FENCES) fence(run)

  // ---- tuyết đọng, đá, băng nứt ----
  const rr = rng(77)
  for (let i = 0; i < 6; i++) {
    const a = rr() * Math.PI * 2, f = 0.55 + rr() * 0.4
    const x = LAKE.cx + Math.cos(a) * LAKE.a * f, z = LAKE.cz + Math.sin(a) * LAKE.b * f
    solid.box(0.1 + rr() * 0.1, 0.002, 0.004, '#f2f8ff', x, ICE_Y + 0.003, z, rr() * 3.14)
  }
  // ghế dài và xe trượt bên người tuyết
  {
    const bx = -0.28, bz = 1.55
    const y = groundH(bx, bz)
    for (const b of [solid]) b.push(bx, y, bz, 0.5)
    solid.boxB(0.2, 0.014, 0.06, C.woodL, 0, 0.06, 0)
    solid.boxB(0.2, 0.05, 0.01, C.woodL, 0, 0.075, -0.026)
    for (const sx of [-0.08, 0.08]) solid.boxB(0.012, 0.06, 0.05, C.woodD, sx, 0, 0)
    solid.boxB(0.2, 0.012, 0.07, C.snow, 0, 0.075, 0.0)
    solid.pop()
    placed.push({ x: bx, z: bz, r: 0.16 })
  }

  // ---- thông nhỏ (instanced) ----
  const pr = rng(2024)
  const pines: { x: number; y: number; z: number; s: number; yaw: number; tint: number }[] = []
  const want = Math.round(30 * Math.min(1, 0.5 + detail))
  for (let tries = 0; tries < 800 && pines.length < want; tries++) {
    const a = pr() * Math.PI * 2
    const r = 0.5 + Math.sqrt(pr()) * 1.15
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    if (Math.hypot(x, z) > 1.6) continue
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.08)) continue
    if (pathDist(x, z) < 0.1) continue
    if (lakeMask(x, z) > 0.0 || Math.hypot((x - LAKE.cx) / LAKE.a, (z - LAKE.cz) / LAKE.b) < 1.35) continue
    if (pines.some((p) => Math.hypot(p.x - x, p.z - z) < 0.2)) continue
    const s = 0.65 + pr() * 0.8
    pines.push({ x, y: groundH(x, z) - 0.01, z, s, yaw: pr() * 6.28, tint: 0.85 + pr() * 0.3 })
    placed.push({ x, z, r: 0.1 * s })
  }
  const pineB = new Builder(9, 0.03)
  const pineLeaf = mix(t.pine, t.night, 0.12)
  pineB.cyl(0.018, 0.024, 0.07, C.woodD, 0, 0.03, 0, 5)
  const tiers: [number, number, number][] = [[0.125, 0.15, 0.04], [0.095, 0.13, 0.12], [0.066, 0.11, 0.2]]
  for (const [r, h, y] of tiers) pineTier(pineB, pineB, 0, y, 0, r, h, 6, pineLeaf, C.snow)

  // ---- gộp ----
  const s = solid.build()
  const p = panes.build()
  const g = glows.build()
  const pineGeo = pineB.build().geometry
  return { solid: s.geometry, panes: p.geometry, paneRanges: p.ranges, glows: g.geometry, glowRanges: g.ranges, smoke, smokeHouse, houses, pines, pineGeo, C }
}

