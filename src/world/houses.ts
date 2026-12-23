import * as THREE from 'three'
import type { Theme } from '../core/palette'
import { Builder, gableGeo, mix, paneShape, rng, shade, type Col } from './geo'
import type { HouseKind } from './terrain'

export function makePalette(t: Theme) {
  const c = (v: Col) => new THREE.Color(v as THREE.ColorRepresentation)
  return {
    snow: shade(t.snow, 0.9),
    snowShade: c(t.snowShade),
    trim: shade(mix(t.accentSoft, t.snowShade, 0.5), 0.95),
    wood: c(t.wood),
    woodD: mix(t.wood, t.nightDeep, 0.35),
    woodL: mix(t.wood, t.accentSoft, 0.3),
    stone: mix(t.snowShade, t.night, 0.5),
    brick: mix(t.accent, t.wood, 0.5),
    accent: c(t.accent),
    accentSoft: c(t.accentSoft),
    pine: c(t.pine),
    night: c(t.night),
    nightDeep: c(t.nightDeep),
    glow: c(t.glow),
    gold: c('#e0b04a'),
  }
}
export type Pal = ReturnType<typeof makePalette>

export interface Sil { pos: THREE.Vector3; yaw: number; w: number; h: number }
export interface Hit { w: number; h: number; d: number }

export interface Kit {
  s: Builder
  p: Builder
  g: Builder
  idx: number
  C: Pal
  smoke: THREE.Vector3[]
  sil: Sil | null
  hit: Hit
}

function push(k: Kit, x: number, y: number, z: number, ry: number) {
  k.s.push(x, y, z, ry); k.p.push(x, y, z, ry); k.g.push(x, y, z, ry)
}
function pop(k: Kit) {
  k.s.pop(); k.p.pop(); k.g.pop()
}

/** Cửa sổ: khung, ô kính phát sáng (nhóm panes), quầng sáng (nhóm glows). */
export function win(
  k: Kit, x: number, y: number, z: number, w: number, h: number,
  o: { yaw?: number; arch?: boolean; mull?: boolean; shutters?: Col; main?: boolean; glow?: number } = {},
) {
  const { s, p, C } = k
  push(k, x, y, z, o.yaw ?? 0)
  s.put(paneShape(w + 0.04, h + 0.04, o.arch), C.trim, 0, 0, 0.001, 0, 0, 0, 1, 1, 1, false, false)
  p.put(paneShape(w, h, o.arch), '#ffffff', 0, 0, 0.0045, 0, 0, 0, 1, 1, 1, false, false)
  if (o.mull !== false) {
    s.box(0.008, h, 0.008, C.trim, 0, 0, 0.007)
    s.box(w, 0.008, 0.008, C.trim, 0, o.arch ? -h * 0.1 : 0, 0.007)
  }
  s.box(w + 0.07, 0.018, 0.04, C.snow, 0, -h / 2 - 0.012, 0.016)
  if (o.shutters) {
    for (const sg of [-1, 1]) s.box(w * 0.42, h + 0.02, 0.012, o.shutters, sg * (w / 2 + w * 0.26), 0, 0.008)
  }
  const gs = o.glow ?? 1
  k.g.put(new THREE.PlaneGeometry(w * 3.4 * gs, h * 2.8 * gs), '#ffffff', 0, 0, 0.07, 0, 0, 0, 1, 1, 1, false, false)
  if (o.main) k.sil = { pos: s.world(0, 0, 0.012), yaw: s.yaw, w, h }
  pop(k)
}

export function roundWin(k: Kit, x: number, y: number, z: number, r: number, yaw = 0) {
  const { s, p, C } = k
  push(k, x, y, z, yaw)
  s.put(new THREE.CircleGeometry(r + 0.02, 14), C.trim, 0, 0, 0.001, 0, 0, 0, 1, 1, 1, false, false)
  p.put(new THREE.CircleGeometry(r, 14), '#ffffff', 0, 0, 0.0045, 0, 0, 0, 1, 1, 1, false, false)
  s.box(0.008, r * 2, 0.008, C.trim, 0, 0, 0.007)
  s.box(r * 2, 0.008, 0.008, C.trim, 0, 0, 0.007)
  k.g.put(new THREE.PlaneGeometry(r * 7, r * 7), '#ffffff', 0, 0, 0.07, 0, 0, 0, 1, 1, 1, false, false)
  pop(k)
}

/** Cửa ra vào ở mặt trước (z là mặt tường). Có bậc thềm, vòng hoa, đèn lồng và quầng sáng trên tuyết. */
function door(k: Kit, x: number, z: number, w: number, h: number, col: Col, o: { arch?: boolean; wreath?: boolean; lantern?: boolean; patch?: number } = {}) {
  const { s, p, C } = k
  push(k, x, 0, z, 0)
  s.put(paneShape(w + 0.05, h + 0.03 + (o.arch ? 0.0 : 0), o.arch), C.trim, 0, (h + 0.03) / 2, 0.001, 0, 0, 0, 1, 1, 1, false, false)
  s.put(paneShape(w, h, o.arch), col, 0, h / 2, 0.006, 0, 0, 0, 1, 1, 1, false, false)
  s.box(0.006, h * 0.95, 0.006, C.woodD, 0, h * 0.47, 0.01)
  s.sphere(0.009, C.gold, w * 0.3, h * 0.45, 0.014, 6, 4)
  s.boxB(w + 0.12, 0.022, 0.07, C.stone, 0, 0, 0.035)
  s.boxB(w + 0.1, 0.012, 0.05, C.snow, 0, 0.022, 0.035)
  if (o.wreath !== false) {
    s.torus(0.026, 0.008, C.pine, 0, h * 0.62, 0.016, 0, 0, 0, 10, 5)
    s.box(0.016, 0.01, 0.006, C.accent, 0, h * 0.62 - 0.026, 0.022)
  }
  if (o.lantern !== false) {
    const lx = w / 2 + 0.07
    s.box(0.01, 0.05, 0.01, C.woodD, lx, h * 0.8, 0.02)
    p.put(new THREE.BoxGeometry(0.026, 0.034, 0.026), '#ffffff', lx, h * 0.8 + 0.03, 0.026, 0, 0, 0, 1, 1, 1, false, false)
    s.box(0.034, 0.008, 0.034, C.woodD, lx, h * 0.8 + 0.055, 0.026)
    k.g.put(new THREE.PlaneGeometry(0.22, 0.22), '#ffffff', lx, h * 0.8 + 0.03, 0.09, 0, 0, 0, 1, 1, 1, false, false)
  }
  k.g.put(new THREE.PlaneGeometry(w * 5.5, 0.42), '#ffffff', 0, 0.02, 0.26, -Math.PI / 2, 0, 0, 1, 1, 1, false, false)
  pop(k)
}

function foundation(k: Kit, W: number, L: number) {
  k.s.boxB(W + 0.03, 0.1, L + 0.03, k.C.stone, 0, -0.065, 0)
}

function chimney(k: Kit, x: number, z: number, y0: number, y1: number, w = 0.075) {
  const { s, C } = k
  s.boxB(w, y1 - y0, w, C.brick, x, y0, z)
  s.boxB(w + 0.025, 0.014, w + 0.025, C.stone, x, y1 - 0.01, z)
  s.boxB(w + 0.02, 0.022, w + 0.02, C.snow, x, y1 + 0.003, z)
  k.smoke.push(s.world(x, y1 + 0.03, z))
}

/** Mái hai dốc, sống mái dọc theo z. y0 = đỉnh tường. Trả về độ cao mép mái. */
function gableRoof(k: Kit, W: number, L: number, y0: number, Hr: number, roof: Col, wall: Col, o: { ov?: number; ovz?: number; seed?: number; icicles?: boolean } = {}) {
  const { s, C } = k
  const ov = o.ov ?? 0.05, ovz = o.ovz ?? 0.04
  const r = rng(o.seed ?? 3)
  s.put(gableGeo(W, Hr, L), wall, 0, y0, 0, 0, 0, 0, 1, 1, 1, true)
  const hw = W / 2 + ov
  const a = Math.atan2(Hr, W / 2)
  const slope = hw / Math.cos(a) + 0.01
  const Lr = L + 2 * ovz
  const t = 0.035
  const eaveY = y0 + Hr - hw * Math.tan(a)
  for (const sg of [-1, 1]) {
    const cx = (sg * hw) / 2, cy = y0 + Hr - (hw / 2) * Math.tan(a)
    const nx = sg * Math.sin(a), ny = Math.cos(a)
    s.box(slope, t, Lr, roof, cx + nx * (t / 2), cy + ny * (t / 2), 0, 0, -sg * a)
    const sl = slope - 0.035, sh = 0.048
    const dx = -sg * Math.cos(a) * 0.012, dy = Math.sin(a) * 0.012
    s.box(sl, sh, Lr + 0.02, C.snow, cx + nx * (t + sh / 2 - 0.004) + dx, cy + ny * (t + sh / 2 - 0.004) + dy, 0, 0, -sg * a)
    for (let z = -Lr / 2 + 0.05; z < Lr / 2 - 0.03; z += 0.095) {
      const sz = 0.026 + r() * 0.012
      s.sphere(sz, C.snow, sg * (hw - 0.028), eaveY + t + 0.022, z + (r() - 0.5) * 0.02, 6, 4, 1, 0.62, 1.2)
    }
    if (o.icicles !== false) {
      for (let z = -Lr / 2 + 0.06; z < Lr / 2 - 0.05; z += 0.085) {
        if (r() < 0.45) continue
        const len = 0.02 + r() * 0.04
        s.put(new THREE.ConeGeometry(0.007, len, 4), '#cfe4ff', sg * (hw - 0.012), eaveY - len / 2 + 0.002, z, Math.PI, 0, 0, 1, 1, 1, true, false)
      }
    }
  }
  s.cyl(0.032, 0.036, Lr + 0.02, C.snow, 0, y0 + Hr + t * 0.75, 0, 7, Math.PI / 2, 0, 0)
  return eaveY
}

function roofX(k: Kit, W: number, L: number, y0: number, Hr: number, roof: Col, wall: Col, o: Parameters<typeof gableRoof>[7] = {}) {
  k.s.push(0, 0, 0, Math.PI / 2)
  const e = gableRoof(k, L, W, y0, Hr, roof, wall, o)
  k.s.pop()
  return e
}

function walls(k: Kit, W: number, Hw: number, L: number, col: Col) {
  k.s.boxB(W, Hw, L, col, 0, 0, 0)
}

function wp(k: Kit, x: number, z: number) {
  // củi: các khúc nằm dọc z, xếp tháp 3 tầng, có tuyết phủ trên
  const { s, C } = k
  const cols = [C.woodL, C.wood, C.woodD]
  for (let row = 0; row < 3; row++) {
    const n = 3 - row
    for (let i = 0; i < n; i++) {
      s.put(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 6), cols[(i + row) % 3], x + (i - (n - 1) / 2) * 0.046, 0.022 + row * 0.04, z, Math.PI / 2, 0, 0)
    }
  }
  s.box(0.06, 0.016, 0.14, C.snow, x, 0.128, z)
}

function barrel(k: Kit, x: number, z: number, col: Col) {
  const { s, C } = k
  s.cyl(0.04, 0.034, 0.08, col, x, 0.04, z, 9)
  s.cyl(0.042, 0.042, 0.008, C.woodD, x, 0.03, z, 9)
  s.cyl(0.042, 0.042, 0.008, C.woodD, x, 0.06, z, 9)
  s.cyl(0.036, 0.036, 0.008, C.snow, x, 0.082, z, 9)
}

function crate(k: Kit, x: number, z: number, ry = 0, sz = 0.06) {
  const { s, C } = k
  s.boxB(sz, sz, sz, C.woodL, x, 0, z, ry)
  s.boxB(sz * 0.98, 0.01, sz * 0.98, C.snow, x, sz, z, ry)
}

/* ------------------------------------------------------------------ */

function cottage(k: Kit) {
  const { s, C } = k
  const W = 0.4, L = 0.42, Hw = 0.23, Hr = 0.27
  const wall = mix(C.accentSoft, C.wood, 0.38)
  foundation(k, W, L)
  walls(k, W, Hw, L, wall)
  gableRoof(k, W, L, Hw, Hr, mix(C.pine, C.night, 0.25), wall, { seed: 4 })
  chimney(k, 0.1, -0.08, Hw + 0.02, Hw + 0.17)
  door(k, -0.08, L / 2, 0.095, 0.16, C.accent)
  win(k, 0.11, 0.135, L / 2, 0.1, 0.1, { main: true, shutters: C.pine })
  win(k, W / 2, 0.13, 0.02, 0.09, 0.09, { yaw: Math.PI / 2 })
  win(k, -W / 2, 0.13, -0.05, 0.09, 0.09, { yaw: -Math.PI / 2 })
  roundWin(k, 0, Hw + 0.12, L / 2 + 0.001, 0.034)
  // mái hiên nhỏ che cửa
  const px = -0.08
  for (const sg of [-1, 1]) s.box(0.012, 0.19, 0.012, C.woodD, px + sg * 0.072, 0.095, L / 2 + 0.085)
  s.box(0.2, 0.014, 0.12, C.woodD, px, 0.2, L / 2 + 0.05, 0, 0, -0.18 * 0)
  s.box(0.21, 0.02, 0.12, C.snow, px, 0.218, L / 2 + 0.05)
  wp(k, -W / 2 - 0.09, 0.02)
  barrel(k, 0.2, L / 2 + 0.07, C.woodL)
  k.hit = { w: 0.55, h: 0.58, d: 0.56 }
}

function bakery(k: Kit) {
  const { s, C } = k
  const W = 0.64, L = 0.42, Hw = 0.26, Hr = 0.14
  const wall = mix(C.accentSoft, '#e8d2b0', 0.6)
  foundation(k, W, L)
  walls(k, W, Hw, L, wall)
  roofX(k, W, L, Hw, Hr, mix(C.accent, C.night, 0.18), wall, { seed: 7, ov: 0.06 })
  chimney(k, -0.2, -0.1, Hw + 0.03, Hw + 0.2, 0.09)
  // cửa hàng
  win(k, -0.1, 0.135, L / 2, 0.26, 0.15, { main: true, mull: true, glow: 1.15 })
  door(k, 0.2, L / 2, 0.1, 0.17, C.woodL)
  // mái hiên sọc
  for (let i = 0; i < 8; i++) {
    const col = i % 2 === 0 ? C.accent : C.accentSoft
    s.put(new THREE.BoxGeometry(0.036, 0.012, 0.1), col, -0.1 - 0.14 + 0.018 + i * 0.0365, 0.255 - 0.0, L / 2 + 0.05, 0.38, 0, 0)
  }
  s.put(new THREE.BoxGeometry(0.3, 0.02, 0.1), C.snow, -0.1, 0.275 - 0.0, L / 2 + 0.045, 0.38, 0, 0)
  // biển hiệu: bánh mì vàng trên bảng gỗ
  s.box(0.012, 0.012, 0.09, C.woodD, 0.33, 0.22, L / 2 + 0.045)
  s.box(0.095, 0.075, 0.012, C.woodL, 0.36, 0.19, L / 2 + 0.085, 0.0)
  s.sphere(0.03, '#d49a4a', 0.36, 0.19, L / 2 + 0.095, 8, 6, 1.1, 0.7, 0.4)
  s.sphere(0.008, '#fff2d0', 0.35, 0.195, L / 2 + 0.108, 4, 3)
  // bánh quy / thùng
  barrel(k, -0.3, L / 2 + 0.07, C.woodL)
  crate(k, 0.31, L / 2 + 0.08, 0.2, 0.06)
  s.boxB(0.17, 0.02, 0.07, C.woodL, -0.1, 0.07, L / 2 + 0.011)
  for (let i = 0; i < 3; i++) s.sphere(0.014, '#d49a4a', -0.15 + i * 0.05, 0.1, L / 2 + 0.014, 6, 4, 1.3, 0.8, 0.9)
  win(k, W / 2, 0.14, 0, 0.09, 0.1, { yaw: Math.PI / 2 })
  k.hit = { w: 0.74, h: 0.5, d: 0.52 }
}

function church(k: Kit) {
  const { s, p, C } = k
  const W = 0.4, L = 0.62, Hw = 0.28, Hr = 0.17
  const stone = mix(C.snow, C.snowShade, 0.45)
  const slate = mix(C.night, C.snowShade, 0.3)
  foundation(k, W, L)
  walls(k, W, Hw, L, stone)
  gableRoof(k, W, L, Hw, Hr, slate, stone, { seed: 11, ov: 0.04 })
  // tháp chuông phía trước
  const tw = 0.27, tz = L / 2 - 0.02, th = 0.5
  s.boxB(tw + 0.02, 0.06, tw + 0.02, C.stone, 0, -0.06, tz)
  s.boxB(tw, th, tw, stone, 0, 0, tz)
  s.boxB(tw + 0.03, 0.02, tw + 0.03, C.snow, 0, th, tz)
  // tầng chuông
  const bh = 0.15
  s.boxB(tw - 0.04, bh, tw - 0.04, stone, 0, th + 0.02, tz)
  for (const sg of [0, 1, 2, 3]) {
    const yaw = (sg * Math.PI) / 2
    push(k, 0, th + 0.02 + bh / 2, tz, yaw)
    const d = (tw - 0.04) / 2
    s.put(paneShape(0.085, 0.11, true), C.trim, 0, 0, d + 0.001, 0, 0, 0, 1, 1, 1, false, false)
    p.put(paneShape(0.07, 0.1, true), '#ffffff', 0, 0, d + 0.004, 0, 0, 0, 1, 1, 1, false, false)
    k.g.put(new THREE.PlaneGeometry(0.2, 0.22), '#ffffff', 0, 0, d + 0.06, 0, 0, 0, 1, 1, 1, false, false)
    pop(k)
  }
  const sy = th + 0.02 + bh
  s.boxB(tw - 0.01, 0.02, tw - 0.01, C.trim, 0, sy, tz)
  s.put(new THREE.ConeGeometry(0.2, 0.3, 4), slate, 0, sy + 0.17, tz, 0, Math.PI / 4, 0, 1, 1, 1, true)
  s.put(new THREE.ConeGeometry(0.152, 0.2, 4), C.snow, 0, sy + 0.2, tz, 0, Math.PI / 4, 0, 1, 1, 1, true)
  s.box(0.012, 0.075, 0.012, C.gold, 0, sy + 0.37, tz)
  s.box(0.044, 0.012, 0.012, C.gold, 0, sy + 0.39, tz)
  // cửa vòm, hoa hồng phát sáng
  door(k, 0, tz + tw / 2, 0.11, 0.2, C.woodL, { arch: true, lantern: false, wreath: false })
  roundWin(k, 0, 0.35, tz + tw / 2 + 0.001, 0.045)
  k.sil = null
  // cửa sổ vòm hai bên thân nhà
  for (const sg of [-1, 1]) {
    for (const z of [-0.2, -0.02, 0.16]) {
      if (z + 0.0 > L / 2 - tw - 0.04) continue
      win(k, (sg * W) / 2, 0.17, z, 0.075, 0.15, { yaw: (sg * Math.PI) / 2, arch: true, mull: false, main: sg === 1 && z === -0.2 })
    }
  }
  // cửa sổ vòm phía sau
  win(k, 0, 0.19, -L / 2, 0.09, 0.17, { yaw: Math.PI, arch: true, mull: false })
  k.hit = { w: 0.5, h: 1.1, d: 0.75 }
}

function cabin(k: Kit) {
  const { s, C } = k
  const W = 0.5, L = 0.38, Hw = 0.22, Hr = 0.14
  const logs = [C.wood, C.woodL, mix(C.wood, C.woodD, 0.5)]
  foundation(k, W, L)
  walls(k, W - 0.02, Hw, L - 0.02, C.woodD)
  // gỗ tròn xếp ngang
  for (let i = 0; i < 6; i++) {
    const y = 0.025 + i * 0.037
    const col = logs[i % 3]
    for (const sg of [-1, 1]) {
      s.cyl(0.021, 0.021, W + 0.045, col, 0, y, sg * (L / 2 - 0.004), 7, 0, 0, Math.PI / 2)
      s.cyl(0.021, 0.021, L + 0.045, logs[(i + 1) % 3], sg * (W / 2 - 0.004), y + 0.018, 0, 7, Math.PI / 2, 0, 0)
    }
  }
  roofX(k, W, L, Hw + 0.02, Hr, mix(C.wood, C.night, 0.45), C.woodD, { seed: 5, ov: 0.06 })
  chimney(k, 0.16, -0.05, Hw + 0.04, Hw + 0.2)
  door(k, 0.0, L / 2 + 0.012, 0.09, 0.15, C.woodL)
  win(k, -0.16, 0.12, L / 2 + 0.014, 0.09, 0.09, { main: true, shutters: C.accent })
  win(k, W / 2 + 0.012, 0.12, 0.02, 0.08, 0.08, { yaw: Math.PI / 2 })
  // hiên
  for (const sg of [-1, 1]) s.box(0.014, 0.2, 0.014, C.woodD, sg * 0.14, 0.1, L / 2 + 0.12)
  s.box(0.34, 0.014, 0.18, C.woodD, 0, 0.205, L / 2 + 0.07)
  s.box(0.35, 0.02, 0.18, C.snow, 0, 0.222, L / 2 + 0.07)
  wp(k, W / 2 + 0.1, -0.02)
  // xe trượt tuyết dựa tường
  s.put(new THREE.BoxGeometry(0.03, 0.2, 0.012), C.accent, -W / 2 - 0.03, 0.1, 0.12, 0, 0, 0.22)
  s.put(new THREE.BoxGeometry(0.03, 0.2, 0.012), C.accent, -W / 2 - 0.05, 0.1, 0.12, 0, 0, 0.22)
  k.hit = { w: 0.62, h: 0.5, d: 0.5 }
}

function inn(k: Kit) {
  const { s, C } = k
  const W = 0.74, L = 0.36, Hw = 0.25, Hr = 0.17
  const plaster = mix(C.accentSoft, C.snowShade, 0.32)
  foundation(k, W, L)
  walls(k, W, Hw, L, plaster)
  // khung gỗ
  for (let i = 0; i <= 6; i++) s.box(0.016, Hw, 0.006, C.woodD, -W / 2 + 0.015 + (i * (W - 0.03)) / 6, Hw / 2, L / 2 + 0.002)
  s.box(W, 0.016, 0.006, C.woodD, 0, Hw - 0.01, L / 2 + 0.002)
  s.box(W, 0.016, 0.006, C.woodD, 0, 0.12, L / 2 + 0.002)
  roofX(k, W, L, Hw, Hr, mix(C.accent, C.night, 0.3), plaster, { seed: 13, ov: 0.06 })
  // hai cửa sổ mái
  for (const x of [-0.2, 0.22]) {
    s.boxB(0.1, 0.1, 0.08, plaster, x, Hw + 0.05, L / 2 - 0.05)
    s.put(new THREE.ConeGeometry(0.08, 0.075, 4), mix(C.accent, C.night, 0.3), x, Hw + 0.145, L / 2 - 0.045, 0, Math.PI / 4, 0, 1.05, 1, 0.7, true)
    s.put(new THREE.ConeGeometry(0.066, 0.05, 4), C.snow, x, Hw + 0.162, L / 2 - 0.045, 0, Math.PI / 4, 0, 1.05, 1, 0.7, true)
    win(k, x, Hw + 0.11, L / 2 - 0.009, 0.05, 0.06, { mull: false, glow: 0.9 })
  }
  chimney(k, 0.0, -0.06, Hw + 0.08, Hw + 0.26, 0.09)
  door(k, 0.0, L / 2, 0.1, 0.17, C.woodD, { arch: true })
  win(k, -0.22, 0.13, L / 2, 0.1, 0.1, { main: true, shutters: C.pine })
  win(k, 0.22, 0.13, L / 2, 0.1, 0.1, { shutters: C.pine })
  win(k, -W / 2, 0.13, 0, 0.09, 0.1, { yaw: -Math.PI / 2 })
  win(k, W / 2, 0.13, 0, 0.09, 0.1, { yaw: Math.PI / 2 })
  // biển hiệu treo: cốc bia
  s.box(0.1, 0.012, 0.012, C.woodD, 0.32, 0.215, L / 2 + 0.05)
  s.box(0.07, 0.06, 0.01, C.woodL, 0.35, 0.18, L / 2 + 0.065)
  s.cyl(0.014, 0.012, 0.03, C.gold, 0.35, 0.18, L / 2 + 0.075, 7)
  barrel(k, -0.33, L / 2 + 0.08, C.woodL)
  barrel(k, -0.4, L / 2 + 0.06, C.wood)
  crate(k, 0.32, L / 2 + 0.07, 0.15)
  k.hit = { w: 0.86, h: 0.6, d: 0.5 }
}

function manor(k: Kit) {
  const { s, C } = k
  const W = 0.36, L = 0.34, Hw = 0.5, Hr = 0.2
  const wall = mix(C.pine, C.snowShade, 0.42)
  foundation(k, W, L)
  walls(k, W, Hw, L, wall)
  s.box(W + 0.02, 0.02, L + 0.02, C.trim, 0, 0.28, 0)
  gableRoof(k, W, L, Hw, Hr, mix(C.accent, C.night, 0.35), wall, { seed: 17, ov: 0.05 })
  chimney(k, -0.1, -0.06, Hw + 0.03, Hw + 0.22)
  door(k, 0, L / 2, 0.09, 0.17, C.accent)
  win(k, -0.105, 0.13, L / 2, 0.075, 0.1, { shutters: C.trim })
  win(k, 0.105, 0.13, L / 2, 0.075, 0.1, { shutters: C.trim })
  win(k, -0.095, 0.38, L / 2, 0.08, 0.11, { main: true, shutters: C.trim })
  win(k, 0.095, 0.38, L / 2, 0.08, 0.11, { shutters: C.trim })
  roundWin(k, 0, Hw + 0.1, L / 2 + 0.001, 0.03)
  win(k, W / 2, 0.38, 0, 0.08, 0.11, { yaw: Math.PI / 2 })
  win(k, -W / 2, 0.38, 0, 0.08, 0.11, { yaw: -Math.PI / 2 })
  win(k, W / 2, 0.13, 0, 0.08, 0.1, { yaw: Math.PI / 2 })
  // ban công nhỏ phía trên cửa ra vào
  s.box(0.2, 0.014, 0.07, C.woodD, 0, 0.265, L / 2 + 0.04)
  for (let i = 0; i < 7; i++) s.box(0.008, 0.05, 0.008, C.trim, -0.09 + i * 0.03, 0.29, L / 2 + 0.072)
  s.box(0.2, 0.008, 0.01, C.trim, 0, 0.318, L / 2 + 0.072)
  s.box(0.2, 0.012, 0.012, C.snow, 0, 0.326, L / 2 + 0.072)
  for (const sg of [-1, 1]) s.box(0.01, 0.2, 0.01, C.woodD, sg * 0.09, 0.15, L / 2 + 0.06)
  crate(k, 0.17, L / 2 + 0.06, 0.1, 0.05)
  k.hit = { w: 0.5, h: 0.78, d: 0.5 }
}

function tower(k: Kit) {
  const { s, p, C } = k
  const R = 0.17, H = 0.56, n = 10
  const stone = mix(C.snowShade, C.night, 0.28)
  const ap = R * Math.cos(Math.PI / n)
  s.cyl(R + 0.02, R + 0.025, 0.07, C.stone, 0, -0.03, 0, n)
  s.put(new THREE.CylinderGeometry(R, R * 1.03, H, n), stone, 0, H / 2, 0, 0, -Math.PI / n, 0, 1, 1, 1, true)
  s.cyl(R + 0.025, R + 0.02, 0.025, C.trim, 0, H, 0, n)
  s.cyl(R + 0.04, R + 0.04, 0.02, C.snow, 0, H + 0.02, 0, n)
  s.put(new THREE.ConeGeometry(R + 0.07, 0.34, n), mix(C.accent, C.night, 0.3), 0, H + 0.19, 0, 0, 0, 0, 1, 1, 1, true)
  s.put(new THREE.ConeGeometry(R + 0.06, 0.2, n), C.snow, 0, H + 0.265, 0, 0, 0, 0, 1, 1, 1, true)
  s.sphere(0.02, C.gold, 0, H + 0.37, 0, 6, 5)
  const dy = [0.36, 0.18, 0.42, 0.26]
  const faces = [0, 2, 4, 7, 9]
  faces.forEach((f, i) => {
    const th = (f * 2 * Math.PI) / n
    const h = f === 0 ? 0 : dy[i % dy.length]
    if (f === 0) return
    push(k, 0, h, 0, th)
    s.put(paneShape(0.06, 0.09, true), C.trim, 0, 0, ap + 0.001, 0, 0, 0, 1, 1, 1, false, false)
    p.put(paneShape(0.046, 0.08, true), '#ffffff', 0, 0, ap + 0.004, 0, 0, 0, 1, 1, 1, false, false)
    k.g.put(new THREE.PlaneGeometry(0.18, 0.22), '#ffffff', 0, 0, ap + 0.06, 0, 0, 0, 1, 1, 1, false, false)
    if (f === 2) k.sil = { pos: s.world(0, 0, ap + 0.008), yaw: s.yaw, w: 0.046, h: 0.08 }
    pop(k)
  })
  // cửa chân tháp (mặt hướng tâm: face 0)
  door(k, 0, ap, 0.08, 0.15, C.woodD, { arch: true, lantern: true })
  // thùng củi
  barrel(k, 0.14, 0.2, C.woodL)
  k.hit = { w: 0.5, h: 0.92, d: 0.5 }
}

export const HOUSE_BUILDERS: Record<HouseKind, (k: Kit) => void> = {
  cottage, bakery, church, cabin, inn, manor, tower,
}
