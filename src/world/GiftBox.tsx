import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GIFT_POSITION } from '../core/layout'
import { live } from '../core/live'
import { useApp, useTheme } from '../core/store'
import { Builder, clamp01, disposeSoon, mix, rng } from './geo'
import { canTouch, pointerOut, pointerOver } from './interact'

const W = 0.74
const BH = 0.46
const LH = 0.15
const LW = 0.8
const SPARKS = 16
const GOLD = new THREE.Color('#ffc65a')
const BEAM_VERT = /* glsl */ `
attribute vec3 color;
varying vec3 vN;
varying vec3 vV;
varying float vK;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vK = color.r;
  gl_Position = projectionMatrix * mv;
}
`
const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
varying vec3 vN;
varying vec3 vV;
varying float vK;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  float a = pow(f, 1.6) * vK;
  gl_FragColor = vec4(uColor * a, 1.0);
}
`
const _o = new THREE.Object3D()
const _c = new THREE.Color()

export function GiftBox() {
  const theme = useTheme()
  const paper = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    g.fillStyle = '#' + new THREE.Color(theme.accent).getHexString(THREE.SRGBColorSpace)
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = 'rgba(255,240,215,0.85)'
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const cx = 16 + x * 32 + (y % 2) * 16, cy = 16 + y * 32
        g.beginPath(); g.arc(cx, cy, 3.2, 0, Math.PI * 2); g.fill()
        g.fillRect(cx - 0.8 + 16, cy - 7 + 16, 1.6, 6)
        g.fillRect(cx - 3.5 + 16, cy - 0.8 + 16, 6, 1.6)
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(2, 2)
    t.anisotropy = 4
    return t
  }, [theme])
  const ribbons = useMemo(() => {
    const rib = mix(theme.accentSoft, '#ffe7b0', 0.3)
    const base = new Builder(81, 0.02)
    const lid = new Builder(82, 0.02)
    const rw = 0.11
    base.box(rw, BH + 0.004, W + 0.012, rib, 0, BH / 2, 0)
    base.box(W + 0.012, BH + 0.004, rw, rib, 0, BH / 2, 0)
    // lid group origin = bản lề (mép sau), mặt nắp ở trong hệ cục bộ của nắp
    lid.box(rw, LH + 0.004, LW + 0.012, rib, 0, LH / 2, LW / 2)
    lid.box(LW + 0.012, LH + 0.004, rw, rib, 0, LH / 2, LW / 2)
    // nơ
    for (const sg of [-1, 1]) {
      lid.put(new THREE.TorusGeometry(0.1, 0.028, 6, 14), rib, sg * 0.1, LH + 0.08, LW / 2, 0, sg * 0.5, sg * -0.35 + Math.PI / 2 * 0, 1, 1.3, 0.8)
    }
    lid.sphere(0.052, rib, 0, LH + 0.035, LW / 2, 8, 6)
    for (const sg of [-1, 1]) lid.put(new THREE.BoxGeometry(0.06, 0.012, 0.2), rib, sg * 0.05, LH + 0.02, LW / 2 + 0.14, 0.5, sg * 0.35, 0)
    return { base: base.build().geometry, lid: lid.build().geometry }
  }, [theme])
  const beam = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.62, 0.3, 1.6, 20, 1, true)
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const k = clamp01(1 - (p.getY(i) + 0.8) / 1.6) // 1 ở đáy → 0 ở đỉnh
      col[i * 3] = k * k; col[i * 3 + 1] = k * k; col[i * 3 + 2] = k * k
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  useEffect(() => () => disposeSoon(paper), [paper])
  useEffect(() => () => { ribbons.base.dispose(); ribbons.lid.dispose(); beam.dispose() }, [ribbons, beam])

  const hop = useRef<THREE.Group>(null!)
  const lid = useRef<THREE.Group>(null!)
  const beamMat = useRef<THREE.ShaderMaterial>(null!)
  const beamUniforms = useMemo(() => ({ uColor: { value: new THREE.Color() } }), [])
  const beamMesh = useRef<THREE.Mesh>(null!)
  const inside = useRef<THREE.MeshBasicMaterial>(null!)
  const insideMesh = useRef<THREE.Mesh>(null!)
  const light = useRef<THREE.PointLight>(null!)
  const sparks = useRef<THREE.InstancedMesh>(null!)
  const spk = useMemo(() => {
    const r = rng(5)
    return Array.from({ length: SPARKS }, () => ({ a: r() * 6.28, d: r() * 0.25, s: 0.6 + r() * 0.8, p: r() }))
  }, [])
  const st = useRef({ hopT: 0, amp: 0 })

  useLayoutEffect(() => {
    sparks.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  }, [])

  useFrame((s, dt) => {
    const d = Math.min(dt, 0.05)
    const t = s.clock.elapsedTime
    const app = useApp.getState()
    const open = live.giftOpen
    const e = open * open * (3 - 2 * open)
    lid.current.rotation.x = -e * 2.0

    // nhún mời gọi
    const invite = app.awakened && !app.giftOpened && app.phase === 'explore'
    st.current.amp += ((invite ? 1 : 0) - st.current.amp) * (1 - Math.exp(-6 * d))
    const a = st.current.amp
    const cyc = (t % 2.6) / 0.75
    let y = 0, sy = 1, sxz = 1, wob = 0
    if (a > 0.001 && cyc < 1) {
      const k = cyc
      y = 0.13 * 4 * k * (1 - k) * a
      const sq = k < 0.12 ? -k / 0.12 : k > 0.88 ? -(1 - k) / 0.12 : 0.5 * Math.sin(k * Math.PI)
      sy = 1 + 0.09 * sq * a
      sxz = 1 - 0.05 * sq * a
      wob = Math.sin(k * Math.PI * 3) * 0.1 * (1 - k) * a
    }
    hop.current.position.y = y
    hop.current.scale.set(sxz, sy, sxz)
    lid.current.rotation.x += wob

    // ánh vàng
    const glow = clamp01(open * 1.4)
    insideMesh.current.visible = glow > 0.01
    _c.copy(GOLD).multiplyScalar(2.2 * glow)
    inside.current.color.copy(_c)
    beamMesh.current.visible = glow > 0.01
    beamUniforms.uColor.value.copy(GOLD).multiplyScalar(0.9 * glow)
    beamMesh.current.scale.set(1, 0.6 + 0.4 * glow, 1)
    light.current.intensity = 5 * glow * (1 + 0.05 * Math.sin(t * 8))
    sparks.current.visible = glow > 0.05
    if (glow > 0.05) {
      for (let i = 0; i < SPARKS; i++) {
        const q = spk[i]
        const ph = (t * 0.35 * q.s + q.p) % 1
        const rr = q.d + ph * 0.18
        _o.position.set(Math.cos(q.a + t * 0.5 * q.s) * rr, BH + 0.1 + ph * 1.0, Math.sin(q.a + t * 0.5 * q.s) * rr)
        _o.scale.setScalar(Math.sin(ph * Math.PI) * 0.9 * glow + 0.001)
        _o.updateMatrix()
        sparks.current.setMatrixAt(i, _o.matrix)
      }
      sparks.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group position={GIFT_POSITION} rotation={[0, -0.32, 0]}>
      <group ref={hop}>
        <mesh position={[0, BH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W, BH, W]} />
          <meshStandardMaterial map={paper} roughness={0.55} envMapIntensity={0.6} />
        </mesh>
        <mesh geometry={ribbons.base}>
          <meshStandardMaterial vertexColors roughness={0.4} metalness={0.15} envMapIntensity={1} />
        </mesh>
        <group ref={lid} position={[0, BH, -LW / 2]}>
          <mesh position={[0, LH / 2, LW / 2]} castShadow receiveShadow>
            <boxGeometry args={[LW, LH, LW]} />
            <meshStandardMaterial map={paper} roughness={0.55} envMapIntensity={0.6} />
          </mesh>
          <mesh geometry={ribbons.lid}>
            <meshStandardMaterial vertexColors roughness={0.4} metalness={0.15} envMapIntensity={1} />
          </mesh>
        </group>
        {/* lòng hộp phát sáng, tia sáng và đốm lấp lánh */}
        <mesh ref={insideMesh} position={[0, BH + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <planeGeometry args={[W - 0.08, W - 0.08]} />
          <meshBasicMaterial ref={inside} color="#000" toneMapped={false} />
        </mesh>
        <mesh ref={beamMesh} geometry={beam} position={[0, BH + 0.8, 0]} visible={false} renderOrder={2}>
          <shaderMaterial
            ref={beamMat} uniforms={beamUniforms} vertexShader={BEAM_VERT} fragmentShader={BEAM_FRAG}
            transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide}
          />
        </mesh>
        <instancedMesh ref={sparks} args={[undefined, undefined, SPARKS]} frustumCulled={false} visible={false}>
          <octahedronGeometry args={[0.035, 0]} />
          <meshBasicMaterial color={[3, 2.2, 0.8]} toneMapped={false} />
        </instancedMesh>
        <pointLight ref={light} position={[0, BH + 0.35, 0]} color="#ffc65a" intensity={0} distance={3.4} decay={2} />
      </group>
      {/* vùng chạm rộng */}
      <mesh
        position={[0, 0.5, 0]}
        onClick={(e) => {
          if (!canTouch(e)) return
          e.stopPropagation()
          useApp.getState().openGift()
        }}
        onPointerOver={pointerOver}
        onPointerOut={pointerOut}
      >
        <boxGeometry args={[1.15, 1.1, 1.15]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}
