import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Col = THREE.Color | string | number

/** Bộ sinh số ngẫu nhiên có hạt giống (mulberry32): cùng seed cho cùng kết quả. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/**
 * Giải phóng chậm: sau khi đổi theme, vẫn có một khung hình dùng texture cũ; dispose ngay sẽ khiến nó bị tải lại và rò rỉ.
 */
export function disposeSoon(x: { dispose(): void }) {
  setTimeout(() => x.dispose(), 1000)
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const _mat = new THREE.Matrix4()
const _loc = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _col = new THREE.Color()

export interface Range { group: number; start: number; count: number }

/**
 * Gom nhiều hình khối thành một BufferGeometry duy nhất với màu theo đỉnh.
 * Có ngăn xếp biến đổi (push/pop) để dựng cả ngôi nhà trong hệ toạ độ cục bộ.
 */
export class Builder {
  private parts: THREE.BufferGeometry[] = []
  private groups: number[] = []
  private stack: THREE.Matrix4[] = []
  private rand: () => number
  base = new THREE.Matrix4()
  group = 0

  constructor(seed = 1, private jitter = 0.05, private keepUV = false) {
    this.rand = rng(seed)
  }

  push(x = 0, y = 0, z = 0, ry = 0) {
    this.stack.push(this.base.clone())
    _e.set(0, ry, 0)
    _q.setFromEuler(_e)
    this.base.multiply(_loc.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1)))
  }
  pop() {
    this.base.copy(this.stack.pop()!)
  }
  /** Vị trí thế giới của điểm cục bộ. */
  world(x: number, y: number, z: number, out = new THREE.Vector3()) {
    return out.set(x, y, z).applyMatrix4(this.base)
  }
  /** Góc xoay quanh Y của hệ cục bộ hiện tại. */
  get yaw() {
    _e.setFromRotationMatrix(this.base, 'YXZ')
    return _e.y
  }

  put(
    geo: THREE.BufferGeometry, color: Col,
    x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0,
    sx = 1, sy = 1, sz = 1, flat = false, tint = true,
  ) {
    _e.set(rx, ry, rz, 'YXZ')
    _q.setFromEuler(_e)
    _loc.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz))
    _mat.multiplyMatrices(this.base, _loc)
    geo.applyMatrix4(_mat)
    let g = geo.index ? geo.toNonIndexed() : geo
    if (g !== geo) geo.dispose()
    if (flat) g.computeVertexNormals()
    for (const name of Object.keys(g.attributes)) {
      if (name === 'position' || name === 'normal') continue
      if (name === 'uv' && this.keepUV) continue
      g.deleteAttribute(name)
    }
    const n = g.attributes.position.count
    const arr = new Float32Array(n * 3)
    _col.set(color as THREE.ColorRepresentation)
    if (tint) {
      const k = 1 + (this.rand() - 0.5) * 2 * this.jitter
      _col.multiplyScalar(k)
    }
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r
      arr[i * 3 + 1] = _col.g
      arr[i * 3 + 2] = _col.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    this.parts.push(g)
    this.groups.push(this.group)
    return this
  }

  /** Hộp, toạ độ (x,y,z) là tâm. */
  box(w: number, h: number, d: number, color: Col, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) {
    return this.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz)
  }
  /** Hộp đặt theo đáy: y là mặt đáy. */
  boxB(w: number, h: number, d: number, color: Col, x = 0, y = 0, z = 0, ry = 0) {
    return this.put(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, 0, ry, 0)
  }
  cyl(rTop: number, rBot: number, h: number, color: Col, x = 0, y = 0, z = 0, seg = 8, rx = 0, ry = 0, rz = 0, flat = false) {
    return this.put(new THREE.CylinderGeometry(rTop, rBot, h, seg), color, x, y, z, rx, ry, rz, 1, 1, 1, flat)
  }
  cone(r: number, h: number, color: Col, x = 0, y = 0, z = 0, seg = 8, rx = 0, ry = 0, rz = 0) {
    return this.put(new THREE.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz, 1, 1, 1, true)
  }
  sphere(r: number, color: Col, x = 0, y = 0, z = 0, ws = 8, hs = 6, sx = 1, sy = 1, sz = 1) {
    return this.put(new THREE.SphereGeometry(r, ws, hs), color, x, y, z, 0, 0, 0, sx, sy, sz)
  }
  torus(R: number, r: number, color: Col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 8, tub = 6) {
    return this.put(new THREE.TorusGeometry(R, r, tub, seg), color, x, y, z, rx, ry, rz)
  }

  get empty() { return this.parts.length === 0 }

  /** Gộp. Trả về geometry và danh sách đoạn đỉnh theo nhóm. */
  build(): { geometry: THREE.BufferGeometry; ranges: Range[] } {
    const ranges: Range[] = []
    let start = 0
    this.parts.forEach((g, i) => {
      const count = g.attributes.position.count
      const last = ranges[ranges.length - 1]
      if (last && last.group === this.groups[i] && last.start + last.count === start) last.count += count
      else ranges.push({ group: this.groups[i], start, count })
      start += count
    })
    const geometry = mergeGeometries(this.parts, false)
    for (const g of this.parts) g.dispose()
    this.parts = []
    return { geometry, ranges }
  }
}

/** Hình chữ nhật cửa sổ (có thể vòm). Nằm trong mặt phẳng XY, nhìn về +z, tâm ở gốc. */
export function paneShape(w: number, h: number, arch = false) {
  const s = new THREE.Shape()
  const x = w / 2, y = h / 2
  if (!arch) {
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath()
  } else {
    const r = x
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y - r)
    s.absarc(0, y - r, r, 0, Math.PI, false)
    s.lineTo(-x, -y)
  }
  return new THREE.ShapeGeometry(s, 6)
}

/** Lăng trụ tam giác (đầu hồi): đáy rộng w, cao h, dài d theo z. Đáy ở y=0, tâm theo x,z. */
export function gableGeo(w: number, h: number, d: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
  g.translate(0, 0, -d / 2)
  return g
}

/** Một tầng lá thông có viền răng cưa: đỉnh ở y=h, đáy ở y=0. */
export function tierGeo(r: number, h: number, n = 8, notch = 0.8, drop = 0.04) {
  const pos: number[] = []
  const apex = [0, h, 0]
  const ring: number[][] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2
    const tip = i % 2 === 0
    const rr = tip ? r : r * notch
    ring.push([Math.cos(a) * rr, tip ? 0 : h * drop * 1.6, Math.sin(a) * rr])
  }
  const bottom = [0, h * 0.02, 0]
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    pos.push(...apex, ...b, ...a)
    pos.push(...bottom, ...a, ...b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

export function starGeo(rOuter: number, rInner: number, depth: number) {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2
    const r = i % 2 === 0 ? rOuter : rInner
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y)
  }
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: rOuter * 0.06, bevelSegments: 1,
  })
  g.translate(0, 0, -depth / 2)
  return g
}

/** Texture phát sáng tròn mềm, dùng chung (đếm tham chiếu). */
let glowTex: THREE.CanvasTexture | null = null
let glowRefs = 0
export function acquireGlow() {
  if (!glowTex) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')!
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
    g.addColorStop(0.6, 'rgba(255,255,255,0.14)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
    glowTex = new THREE.CanvasTexture(c)
    glowTex.colorSpace = THREE.SRGBColorSpace
  }
  glowRefs++
  return glowTex
}
export function releaseGlow() {
  if (--glowRefs <= 0 && glowTex) {
    glowTex.dispose()
    glowTex = null
    glowRefs = 0
  }
}

/** Texture bokeh: đĩa sáng có viền. */
export function makeBokehTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 31)
  g.addColorStop(0, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.75, 'rgba(255,255,255,0.7)')
  g.addColorStop(0.92, 'rgba(255,255,255,0.95)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function mix(a: Col, b: Col, t: number) {
  return new THREE.Color(a as THREE.ColorRepresentation).lerp(new THREE.Color(b as THREE.ColorRepresentation), t)
}
export function shade(a: Col, k: number) {
  return new THREE.Color(a as THREE.ColorRepresentation).multiplyScalar(k)
}
