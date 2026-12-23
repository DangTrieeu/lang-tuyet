import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { AudioEngine } from './audio/AudioEngine'
import { Overlay } from './ui/Overlay'
import { Fallback } from './ui/Fallback'

const Experience = lazy(() => import('./Experience'))

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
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
