import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { AudioEngine } from './audio/AudioEngine'
import { Overlay } from './ui/Overlay'
import { Fallback } from './ui/Fallback'

const Experience = lazy(() => import('./Experience'))

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) {
      console.warn('[Làng Tuyết] Không tạo được ngữ cảnh WebGL2 → dùng trang dự phòng. Kiểm tra chrome://gpu.')
      return false
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch (err) {
    console.warn('[Làng Tuyết] Lỗi khi kiểm tra WebGL2 → dùng trang dự phòng.', err)
    return false
  }
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown, info: { componentStack?: string | null }) {
    console.error('[Làng Tuyết] Cảnh 3D bị lỗi lúc chạy → dùng trang dự phòng.', error, info.componentStack)
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children
  }
}

export function App() {
  const [ok] = useState(hasWebGL)
  if (!ok) return <Fallback />
  return (
    <Boundary>
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
      <Overlay />
      <AudioEngine />
    </Boundary>
  )
}
