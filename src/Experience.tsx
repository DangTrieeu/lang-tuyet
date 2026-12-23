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
