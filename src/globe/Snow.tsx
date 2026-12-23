import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GROUND_Y, NAME_CENTER } from '../core/layout'
import { live } from '../core/live'
import { THEMES } from '../core/palette'
import { QUALITY } from '../core/quality'
import { useApp } from '../core/store'
import { sampleText, waitForFont } from './snowText'

/** Số hạt tối thiểu để chữ đủ nét (kể cả dấu tiếng Việt); hạt thêm chỉ hiện khi xếp chữ. */
const TEXT_POINTS = 3600
/** Bán kính tối đa của hạt (kính cầu là 2, chừa mép). */
const SNOW_RADIUS = 1.86
const SNOW_TOP = 1.7

const VERT = /* glsl */ `
attribute vec4 aRand;
attribute vec3 aTargetA;
attribute vec3 aTargetB;
attribute float aExtra;

uniform float uFall;
uniform float uSwirl;
uniform float uTurb;
uniform float uEnergy;
uniform float uForm;
uniform float uMorph;
uniform float uHasText;
uniform mat3 uBill;
uniform vec3 uCenter;
uniform float uScale;
uniform float uDpr;
uniform float uGround;
uniform float uTop;
uniform float uRadius;
uniform float uSizeBoost;
uniform vec3 uColor;
uniform vec3 uShade;

varying vec3 vCol;
varying float vAlpha;
varying float vSoft;

void main() {
  float H = uTop - uGround;
  float e = uEnergy;

  // rơi nhẹ, lặp liền mạch: y01 chạy vòng 0..1, mờ dần ở hai đầu nên chỗ nối không thấy
  float vel = mix(0.05, 0.13, aRand.w);
  float y01 = fract(position.y - uFall * vel / H);
  // khi cuộn mạnh, hạt dồn xuống thấp hơn để che cả ngôi làng
  float yb = pow(y01, 1.0 + 0.9 * e);
  float y = uGround + 0.03 + yb * (H - 0.03);

  // xoáy: góc tích lũy trên CPU, mỗi hạt một hệ số riêng; phần giữa quay nhanh hơn
  float rho01 = sqrt(position.z);
  float ang = position.x * 6.2831853
    + uSwirl * (0.45 + aRand.w * 0.85) * (1.25 - 0.7 * rho01)
    + sin(uFall * 0.35 + aRand.x * 40.0) * 0.12 * (1.0 - e);
  y += e * 0.55 * sin(uTurb * 0.9 + aRand.x * 31.0);

  float rhoMax = sqrt(max(0.0, uRadius * uRadius - y * y));
  vec3 freePos = vec3(cos(ang) * rho01 * rhoMax, y, sin(ang) * rho01 * rhoMax);
  freePos += e * 0.28 * vec3(
    sin(uTurb * 1.3 + aRand.x * 40.0),
    sin(uTurb * 1.1 + aRand.y * 37.0) * 0.8,
    cos(uTurb * 1.7 + aRand.z * 31.0));
  // nhẹ nhàng đung đưa ngay cả khi lặng
  freePos.x += sin(uFall * 0.6 + aRand.y * 50.0) * 0.03 * (1.0 - e);

  // tuyết xếp chữ
  float tf = clamp(uForm * 1.7 - aRand.x * 0.5, 0.0, 1.0);
  float p = (1.0 - (1.0 - tf) * (1.0 - tf)) * uHasText;
  vec3 tgt = mix(aTargetA, aTargetB, uMorph);
  vec3 formPos = uCenter + uBill * tgt;
  formPos += uBill * vec3(
    sin(uFall * 1.7 + aRand.y * 60.0),
    sin(uFall * 1.3 + aRand.z * 55.0), 0.0) * 0.004;
  // đường bay cong để chữ hiện ra như cuộn vào, không kéo thẳng
  vec3 arc = vec3(sin(aRand.y * 40.0), cos(aRand.z * 40.0), sin(aRand.w * 40.0)) * sin(p * 3.14159) * 0.4;
  vec3 pos = mix(freePos, formPos, p) + arc;

  // giữ trong bán kính an toàn và trên mặt tuyết
  float len = length(pos);
  if (len > uRadius) pos *= uRadius / len;
  pos.y = max(pos.y, uGround + 0.02);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  float depth = max(0.1, -mv.z);
  float flake = mix(0.022, 0.05, aRand.z * aRand.z);
  float textSize = 0.026;
  float worldSize = mix(flake * (1.0 + e * uSizeBoost), textSize, p);
  float px = worldSize * uScale / depth;
  float minPx = 1.7 * uDpr;
  float dim = clamp(px / minPx, 0.0, 1.0);
  gl_PointSize = max(px, minPx);

  float edge = smoothstep(0.0, 0.07, y01) * smoothstep(1.0, 0.88, y01);
  float fall = mix(edge, 1.0, p);
  // hạt thêm chỉ hiện khi xếp chữ
  float vis = mix(1.0 - aExtra, 1.0, smoothstep(0.0, 0.35, p));
  vAlpha = mix(0.8 + 0.18 * e, 0.95, p) * fall * vis * (0.55 + 0.45 * dim);
  vCol = mix(uShade, uColor, 0.4 + 0.6 * aRand.w);
  vCol = mix(vCol, uColor, p);
  vSoft = mix(0.3, 0.0, e * (1.0 - p));
}
`

const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vAlpha;
varying float vSoft;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, vSoft, d);
  if (a * vAlpha < 0.01) discard;
  gl_FragColor = vec4(vCol, a * vAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const damp = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt))

export function Snow() {
  const quality = useApp((s) => s.quality)
  const themeId = useApp((s) => s.theme)
  const snowText = useApp((s) => s.snowText)
  const count = QUALITY[quality].snowCount
  const total = Math.max(count, TEXT_POINTS)

  const pointsRef = useRef<THREE.Points>(null)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uFall: { value: 0 },
          uSwirl: { value: 0 },
          uTurb: { value: 0 },
          uEnergy: { value: 0 },
          uForm: { value: 0 },
          uMorph: { value: 1 },
          uHasText: { value: 0 },
          uBill: { value: new THREE.Matrix3() },
          uCenter: { value: new THREE.Vector3(...NAME_CENTER) },
          uScale: { value: 600 },
          uDpr: { value: 1 },
          uGround: { value: GROUND_Y },
          uTop: { value: SNOW_TOP },
          uRadius: { value: SNOW_RADIUS },
          uSizeBoost: { value: 1 },
          uColor: { value: new THREE.Color() },
          uShade: { value: new THREE.Color() },
        },
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const rnd = mulberry32(20251224)
    const pos = new Float32Array(total * 3)
    const rand = new Float32Array(total * 4)
    const extra = new Float32Array(total)
    for (let i = 0; i < total; i++) {
      pos[i * 3] = rnd()
      pos[i * 3 + 1] = rnd()
      pos[i * 3 + 2] = rnd()
      for (let k = 0; k < 4; k++) rand[i * 4 + k] = rnd()
      extra[i] = i >= count ? 1 : 0
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4))
    g.setAttribute('aExtra', new THREE.BufferAttribute(extra, 1))
    g.setAttribute('aTargetA', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    g.setAttribute('aTargetB', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    return g
  }, [total, count])
  useEffect(() => () => geometry.dispose(), [geometry])

  // tạo lại hình học thì phải lấy chữ lại
  const textState = useRef({ morph: 1, has: 0 })
  const lastGeometry = useRef<THREE.BufferGeometry | null>(null)

  useEffect(() => {
    const t = THEMES[themeId]
    material.uniforms.uColor.value.set(t.snow)
    material.uniforms.uShade.value.set(t.snowShade)
  }, [material, themeId])

  // lấy mẫu chữ → điểm đích. Đổi chuỗi hoặc nonce thì hạt chuyển sang chữ mới, không nhảy.
  useEffect(() => {
    let cancelled = false
    const text = snowText.text
    if (lastGeometry.current !== geometry) {
      lastGeometry.current = geometry
      textState.current.has = 0
    }
    if (!text.trim()) {
      textState.current.has = 0
      return
    }
    waitForFont(text).then(() => {
      if (cancelled) return
      const A = geometry.getAttribute('aTargetA') as THREE.BufferAttribute
      const B = geometry.getAttribute('aTargetB') as THREE.BufferAttribute
      const a = A.array as Float32Array
      const b = B.array as Float32Array
      const st = textState.current
      // vị trí đích đang hiển thị trở thành điểm xuất phát của lần chuyển này
      if (st.has) {
        const m = st.morph
        for (let i = 0; i < a.length; i++) a[i] = a[i] + (b[i] - a[i]) * m
      }
      const ok = sampleText(text, total, b)
      if (!ok) {
        st.has = 0
        return
      }
      if (!st.has) a.set(b)
      A.needsUpdate = true
      B.needsUpdate = true
      st.has = 1
      st.morph = 0
    })
    return () => {
      cancelled = true
    }
  }, [snowText, geometry, total])

  const sim = useRef({ fall: 0, swirl: 0, turb: 0, energy: 0, form: 0, dir: 1 })
  const tmp = useMemo(
    () => ({ qParent: new THREE.Quaternion(), qRel: new THREE.Quaternion(), m4: new THREE.Matrix4() }),
    [],
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const s = sim.current
    const u = material.uniforms
    const reduced = useApp.getState().reducedMotion
    const calm = reduced ? 0.45 : 1

    s.energy = damp(s.energy, live.energy, 5, dt)
    s.form = damp(s.form, live.nameForm, 9, dt)
    const wantDir = live.shakeX < -0.05 ? -1 : 1
    s.dir = damp(s.dir, live.shakeX > 0.05 || live.shakeX < -0.05 ? wantDir : s.dir, 2, dt)
    const e = s.energy
    s.fall += dt * calm * (1 - 0.5 * e)
    s.swirl += dt * calm * s.dir * (0.25 + 3.4 * e * e)
    s.turb += dt * calm * (0.5 + 3.8 * e)
    const ts = textState.current
    ts.morph = Math.min(1, ts.morph + dt / 1.3)

    u.uFall.value = s.fall
    u.uSwirl.value = s.swirl
    u.uTurb.value = s.turb
    u.uEnergy.value = e
    u.uForm.value = s.form
    u.uMorph.value = ts.morph * ts.morph * (3 - 2 * ts.morph)
    u.uHasText.value = ts.has
    // thưa hạt (low) thì hạt to hơn để vẫn che được làng khi cuộn mạnh
    u.uSizeBoost.value = 3.0 * Math.sqrt(5000 / count)

    const dpr = gl.getPixelRatio()
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 32
    u.uDpr.value = dpr
    u.uScale.value = (gl.domElement.height || 600) / (2 * Math.tan((fov * Math.PI) / 360))

    // chữ luôn hướng về camera, dù quả cầu đang nghiêng
    const pts = pointsRef.current
    if (pts?.parent) {
      pts.parent.getWorldQuaternion(tmp.qParent)
      tmp.qRel.copy(tmp.qParent).invert().multiply(camera.quaternion)
      tmp.m4.makeRotationFromQuaternion(tmp.qRel)
      u.uBill.value.setFromMatrix4(tmp.m4)
    }
  })

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} renderOrder={12} raycast={() => null} />
}
