import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { GLOBE_RADIUS, STAND_TOP } from '../core/layout'
import { THEMES } from '../core/palette'
import { useApp } from '../core/store'

/** Hướng ô cửa sổ phản chiếu: cao và lệch trái để vệt sáng nằm trên dòng chữ tuyết. */
const WINDOW_DIRECTION: [number, number, number] = [-6, 11, 2.5]

const VERT = /* glsl */ `
varying vec3 vWN;
varying vec3 vWP;
varying float vLocalY;
void main() {
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vLocalY = position.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const FRAG = /* glsl */ `
uniform vec3 uMoon;
uniform vec3 uWindowDir;
uniform float uStandTop;
varying vec3 vWN;
varying vec3 vWP;
varying float vLocalY;

// ô cửa sổ 2x2 ô kính: mặt nạ 0..1 theo hướng phản chiếu
float windowMask(vec3 r, vec3 w) {
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), w));
  vec3 up = cross(w, right);
  float d = dot(r, w);
  if (d < 0.2) return 0.0;
  vec2 q = vec2(dot(r, right), dot(r, up)) / d;
  vec2 a = abs(q);
  float rect = smoothstep(0.34, 0.2, a.x) * smoothstep(0.44, 0.3, a.y);
  float mull = smoothstep(0.022, 0.012, a.x) + smoothstep(0.022, 0.012, abs(q.y + 0.02));
  return rect * (1.0 - clamp(mull, 0.0, 1.0) * 0.85);
}

void main() {
  vec3 N = normalize(vWN);
  vec3 V = normalize(cameraPosition - vWP);
  bool front = gl_FrontFacing;
  if (!front) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.2);

  vec3 R = reflect(-V, N);
  float win = windowMask(R, normalize(uWindowDir));
  // vệt mảnh cong sát mép dưới bên phải cho kính có độ cong
  float strip = smoothstep(0.05, 0.0, abs(ndv - 0.3))
    * smoothstep(0.35, 0.85, dot(normalize(N.xy + 1e-4), normalize(vec2(0.65, -0.55)))) * 0.28;

  float k = front ? 1.0 : 0.3;
  vec3 col = uMoon * (fres * 0.55 + 0.012);
  col += mix(uMoon, vec3(1.0), 0.5) * (win * 0.26 * (front ? 1.0 : 0.15) + strip);
  float baseFade = smoothstep(uStandTop - 0.12, uStandTop + 0.3, vLocalY);
  gl_FragColor = vec4(col * k * baseFade, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/**
 * Kính Fresnel dùng cho mọi mức chất lượng. Đã thử transmission (preset high): làng bị mờ,
 * kính phủ một lớp xám đục và tốn thêm một lượt vẽ cảnh, nên bỏ qua `glassTransmission`.
 */
export function Glass() {
  const themeId = useApp((s) => s.theme)

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uMoon: { value: new THREE.Color() },
          uWindowDir: { value: new THREE.Vector3(...WINDOW_DIRECTION) },
          uStandTop: { value: STAND_TOP },
        },
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    material.uniforms.uMoon.value.set(THEMES[themeId].moon)
  }, [material, themeId])

  const geometry = useMemo(() => new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <>
      <mesh geometry={geometry} material={material} renderOrder={10} raycast={() => null} />
    </>
  )
}
