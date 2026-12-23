import { useFrame } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import type { Group } from 'three'
import { live } from '../core/live'
import { TABLE_Y } from '../core/layout'
import { useApp } from '../core/store'

/** Nghiêng tối đa (rad) và nảy lên tối đa (đơn vị 3D): đế phải luôn chạm bàn. */
const MAX_TILT = 0.055
const MAX_HOP = 0.03
const STIFFNESS = 62
const DAMPING = 6.6

/**
 * Mọi thứ trong quả cầu nằm trong này (tâm 0,0,0). Khi lắc, cả khối nghiêng và rung,
 * rồi nảy về mềm. Trục xoay nằm ở điểm đế chạm bàn nên đế không trượt hay tách khỏi mặt bàn quá đà.
 */
export function GlobeGroup({ children }: { children: ReactNode }) {
  const pivot = useRef<Group>(null)
  const s = useRef({ rx: 0, rz: 0, vx: 0, vz: 0, y: 0, vy: 0, prevE: 0 })

  useFrame((state, rawDelta) => {
    const g = pivot.current
    if (!g) return
    const dt = Math.min(rawDelta, 0.05)
    const p = s.current
    const reduced = useApp.getState().reducedMotion
    const e = live.energy

    if (reduced) {
      p.rx = p.rz = p.vx = p.vz = p.y = p.vy = 0
      g.rotation.set(0, 0, 0)
      g.position.y = TABLE_Y
      p.prevE = e
      return
    }

    // cú lắc = energy tăng đột ngột: đá vào lò xo theo hướng lắc
    const dE = Math.max(0, e - p.prevE)
    p.prevE = e
    if (dE > 0) {
      const kick = dE * 0.7
      p.vz -= live.shakeX * kick
      p.vx += live.shakeY * kick * 0.6
      p.vy += kick * 0.35
    }

    // lò xo giảm chấn: nảy về mềm
    p.vz += (-STIFFNESS * p.rz - DAMPING * p.vz) * dt
    p.vx += (-STIFFNESS * p.rx - DAMPING * p.vx) * dt
    p.vy += (-STIFFNESS * p.y - DAMPING * p.vy) * dt
    p.rz += p.vz * dt
    p.rx += p.vx * dt
    p.y += p.vy * dt
    if (p.y < 0) {
      p.y = 0
      p.vy = Math.max(0, p.vy) * 0.3
    }

    // rung nhẹ khi tuyết còn cuộn
    const t = state.clock.elapsedTime
    const tremble = e * e
    const tz = p.rz + Math.sin(t * 41) * 0.004 * tremble
    const tx = p.rx + Math.sin(t * 37 + 1.3) * 0.003 * tremble
    g.rotation.z = Math.max(-MAX_TILT, Math.min(MAX_TILT, tz))
    g.rotation.x = Math.max(-MAX_TILT, Math.min(MAX_TILT, tx))
    g.position.y = TABLE_Y + Math.min(MAX_HOP, p.y)
  })

  return (
    <group ref={pivot} position={[0, TABLE_Y, 0]}>
      <group position={[0, -TABLE_Y, 0]}>{children}</group>
    </group>
  )
}
