import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { PerspectiveCamera } from 'three'
import { debugPhase } from '../core/boot'
import { useApp, type Quality } from '../core/store'
import { AutoQuality } from './autoQuality'
import { CameraRig } from './cameraRig'
import { LOADING_MIN_MS } from './config'
import { attachKeyboardShake, attachPointerControls } from './input'
import { requestMotion } from './motion'
import { Story } from './story'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Chạm bỏ qua intro chỉ có tác dụng sau khoảng này, để cú chạm bắt đầu không bị tính nhầm. */
const SKIP_GUARD_MS = 700

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
  return /swiftshader|llvmpipe|software/i.test(name)
}

/**
 * Đạo diễn: nơi duy nhất ghi `live`. Biên dịch shader rồi mới sang `ready`, điều khiển camera,
 * nhận thao tác lắc, chạy máy trạng thái câu chuyện và tự chỉnh chất lượng theo FPS.
 */
export function Director() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const rig = useMemo(() => new CameraRig(), [])
  const story = useMemo(() => new Story(), [])
  const auto = useRef<AutoQuality | null>(null)
  const introStart = useRef(0)

  // loading → ready: biên dịch trước shader để lần lắc đầu tiên không khựng
  useEffect(() => {
    let dead = false
    ;(async () => {
      await sleep(80)
      try {
        await Promise.race([gl.compileAsync(scene, camera), sleep(10000)])
      } catch {
        /* biên dịch thất bại thì để lần render đầu tự báo lỗi */
      }
      await sleep(60)
      // giữ màn tải đủ lâu để dây đèn thắp hết (không áp dụng khi gỡ lỗi hoặc giảm chuyển động)
      const skipWait = debugPhase.value !== null || new URLSearchParams(location.search).has('debug') || useApp.getState().reducedMotion
      if (!skipWait) await sleep(LOADING_MIN_MS - performance.now())
      if (!dead && useApp.getState().phase === 'loading') useApp.getState().setPhase(debugPhase.value ?? 'ready')
    })()
    return () => {
      dead = true
    }
  }, [gl, scene, camera])

  // khởi tạo trạng thái camera cho ?debug&phase=...
  useEffect(() => {
    const dbg = (window as unknown as { __xmas?: object }).__xmas
    if (dbg) Object.assign(dbg, { rig, camera, scene })
    const p = debugPhase.value
    if (p === 'explore' || p === 'gift' || p === 'create') rig.intro = 1
  }, [rig, camera, scene])

  // chuột/chạm/bàn phím/cảm biến
  useEffect(() => {
    const enabled = () => {
      const p = useApp.getState().phase
      return p === 'explore' || p === 'gift' || p === 'create'
    }
    const offPointer = attachPointerControls(gl.domElement, rig, {
      enabled,
      introActive: () => useApp.getState().phase === 'intro',
      onTapDuringIntro: () => {
        if (performance.now() - introStart.current > SKIP_GUARD_MS) useApp.getState().setPhase('explore')
      },
    })
    const offKey = attachKeyboardShake(enabled)

    // iOS chỉ cho xin quyền cảm biến trong cú chạm: gọi đồng bộ ở đây
    const onTap = () => requestMotion(enabled)
    window.addEventListener('click', onTap, true)
    window.addEventListener('touchend', onTap, true)
    // và ngay khi bấm "Mở quà" (openGift chạy đồng bộ trong trình xử lý click)
    const offStore = useApp.subscribe((s, prev) => {
      if (s.phase === 'intro' && prev.phase !== 'intro') introStart.current = performance.now()
      if (s.phase === 'gift' && prev.phase !== 'gift') requestMotion(enabled)
    })
    return () => {
      offPointer()
      offKey()
      offStore()
      window.removeEventListener('click', onTap, true)
      window.removeEventListener('touchend', onTap, true)
    }
  }, [gl, rig])

  // chất lượng tự động (bỏ qua với bộ kết xuất phần mềm: FPS ở đó không nói lên gì)
  useEffect(() => {
    const coarse = matchMedia('(pointer: coarse)').matches
    const forced = new URLSearchParams(location.search).has('autoq')
    if (!forced && isSoftwareRenderer(gl.getContext())) return
    auto.current = new AutoQuality(coarse ? 'medium' : 'high')
    return () => {
      auto.current = null
    }
  }, [gl])

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const app = useApp.getState()

    // máy trạng thái
    story.update(dt)
    if (story.takeSantaCue() && !app.reducedMotion) rig.guideToRest(3.5)
    if (app.phase === 'intro' && (app.reducedMotion || rig.intro >= 1)) app.setPhase('explore')

    // camera
    rig.update(state.camera as PerspectiveCamera, dt, {
      width: state.size.width,
      height: state.size.height,
      phase: app.phase,
      reducedMotion: app.reducedMotion,
      time: state.clock.elapsedTime,
    })

    // chất lượng
    const aq = auto.current
    if (aq && !app.qualityLocked) {
      const next: Quality | null = aq.tick(rawDelta, app.quality, app.phase !== 'loading' && !document.hidden)
      if (next) app.setQuality(next)
    }
  })

  return null
}
