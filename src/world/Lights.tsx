import { Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { MOON_DIRECTION } from '../core/layout'
import { live, ROOM_LEFT_AT_FOCUS } from '../core/live'
import { QUALITY } from '../core/quality'
import { useApp, useTheme } from '../core/store'
import { clamp01, mix } from './geo'
import { debugWorld } from './interact'

/** Vị trí ngọn nến trên bàn (dùng chung với Room). */
export const CANDLE_LIGHT_POS: [number, number, number] = [-2.15, -2.0, 1.2]

export function Lights() {
  const theme = useTheme()
  const preset = QUALITY[useApp((s) => s.quality)]
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => debugWorld({ gl, scene, camera, THREE }), [gl, scene, camera])
  const village = useRef<THREE.PointLight>(null!)
  const candle = useRef<THREE.PointLight>(null!)
  const moon = useRef<THREE.DirectionalLight>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)

  useFrame((s) => {
    const w = clamp01(live.wake / 0.7)
    village.current.intensity = 0.15 + 3.2 * w
    // Khi lắc, đèn phòng (trăng, bầu trời, nến) tối đi; đèn của làng và vật tự phát sáng giữ nguyên.
    const room = 1 - live.focus * (1 - ROOM_LEFT_AT_FOCUS)
    moon.current.intensity = 2.4 * room
    hemi.current.intensity = 0.6 * room
    scene.environmentIntensity = 0.5 * room
    const t = s.clock.elapsedTime
    candle.current.intensity = (1.5 + Math.sin(t * 9.1) * 0.06 + Math.sin(t * 5.3 + 1) * 0.06) * room
  })

  const sky = mix(theme.moon, '#ffffff', 0.15)
  const gnd = mix(theme.night, theme.nightDeep, 0.3)
  return (
    <>
      <directionalLight
        ref={moon}
        position={MOON_DIRECTION}
        color={theme.moon}
        intensity={2.4}
        castShadow={preset.shadows}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-camera-near={2}
        shadow-camera-far={16}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />
      <hemisphereLight ref={hemi} args={[sky, gnd, 0.6]} />
      <pointLight ref={village} position={[0, -0.25, 0.9]} color={theme.glow} intensity={0.2} distance={3.6} decay={2} />
      <pointLight ref={candle} position={CANDLE_LIGHT_POS} color={mix(theme.glow, '#ff9a4a', 0.4)} intensity={1.5} distance={6} decay={2} />
      <Environment frames={1} resolution={64} environmentIntensity={0.5}>
        <Lightformer form="rect" intensity={2.2} color="#b9cdff" position={[-4, 5, 3]} scale={[6, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.0} color="#ffcf94" position={[4, 0, 4]} scale={[3, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={0.8} color="#ffffff" position={[0, 3, -5]} scale={4} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.5} color="#1c2a55" position={[0, -4, 2]} scale={[8, 2, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  )
}
