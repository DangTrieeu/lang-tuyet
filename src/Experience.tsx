import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useState } from 'react'
import * as THREE from 'three'
import { QUALITY } from './core/quality'
import { useApp } from './core/store'
import { Director } from './director/Director'
import { GlobeGroup } from './director/GlobeGroup'
import { Effects } from './globe/Effects'
import { Glass } from './globe/Glass'
import { Snow } from './globe/Snow'
import { Lights } from './world/Lights'
import { Room } from './world/Room'
import { Stand } from './world/Stand'
import { Village } from './world/Village'
import { GiftBox } from './world/GiftBox'

/**
 * Trình duyệt (nhất là iOS Safari khi ứng dụng chạy nền) có thể thu hồi ngữ cảnh WebGL: cảnh trống và không tự hồi phục.
 * Báo người dùng và cho tải lại; nếu ngữ cảnh được trả lại thì tự tải lại một lần (tránh vòng lặp bằng sessionStorage).
 */
function watchContext(canvas: HTMLCanvasElement) {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    console.warn('[Làng Tuyết] Mất ngữ cảnh WebGL.')
    useApp.getState().setContextLost(true)
  })
  canvas.addEventListener('webglcontextrestored', () => {
    const KEY = 'lt-ctx-reload'
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < 10000) return // vừa tải lại cách đây chưa lâu: để người dùng tự bấm
    sessionStorage.setItem(KEY, String(Date.now()))
    location.reload()
  })
}

export default function Experience() {
  const quality = useApp((s) => s.quality)
  const preset = QUALITY[quality]
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const on = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  return (
    <div className="stage">
      <Canvas
        dpr={preset.dpr}
        shadows={preset.shadows ? 'percentage' : false}
        frameloop={hidden ? 'never' : 'always'}
        gl={{ antialias: !preset.bloom, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
        camera={{ fov: 32, near: 0.1, far: 80, position: [0, 0.6, 13] }}
        onCreated={({ gl }) => watchContext(gl.domElement)}
      >
        <Suspense fallback={null}>
          <Lights />
          <Room />
          <GlobeGroup>
            <Stand />
            <Village />
            <Snow />
            <Glass />
          </GlobeGroup>
          <GiftBox />
          <Effects />
          <Director />
        </Suspense>
      </Canvas>
    </div>
  )
}
