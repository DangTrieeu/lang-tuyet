import { useEffect } from 'react'
import { Engine } from './engine'

/** Không render gì; chỉ giữ một Engine sống cùng trang. Xem engine.ts. */
export function AudioEngine() {
  useEffect(() => {
    const debug = new URLSearchParams(location.search).has('debug')
    const engine = new Engine(debug)
    if (debug) Object.assign(window, { __xmasAudio: engine })
    return () => engine.dispose()
  }, [])
  return null
}
