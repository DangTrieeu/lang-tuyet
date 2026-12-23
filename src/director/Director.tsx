import { useEffect } from 'react'
import { debugPhase } from '../core/boot'
import { useApp } from '../core/store'
export function Director() {
  useEffect(() => useApp.getState().setPhase(debugPhase.value ?? 'ready'), [])
  return null
}
