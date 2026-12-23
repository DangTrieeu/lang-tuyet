import { live } from './live'
import { guessQuality } from './quality'
import { useApp, type Phase, type Quality } from './store'
import { readCardFromUrl } from '../ui/share'

/** Chạy một lần trước khi render React. */
export function boot() {
  const s = useApp.getState()
  s.setQuality(guessQuality())

  const mq = matchMedia('(prefers-reduced-motion: reduce)')
  s.setReducedMotion(mq.matches)
  mq.addEventListener('change', (e) => useApp.getState().setReducedMotion(e.matches))

  // Dán link quà khác vào thanh địa chỉ của tab đang mở chỉ đổi phần sau dấu #, trình duyệt không tải lại:
  // tải lại để đọc đúng thiệp mới.
  addEventListener('hashchange', () => location.reload())

  const card = readCardFromUrl()
  if (card) useApp.setState({ received: card, theme: card.theme })

  // Tham số gỡ lỗi: ?debug&phase=explore&wake=1&q=low&form=1&text=Lan&energy=0.8
  const q = new URLSearchParams(location.search)
  if (q.has('debug')) {
    const quality = q.get('q') as Quality | null
    if (quality) s.setQuality(quality, true)
    const phase = q.get('phase') as Phase | null
    if (phase) debugPhase.value = phase
    for (const [param, key] of [['wake', 'wake'], ['form', 'nameForm'], ['energy', 'energy'], ['gift', 'giftOpen'], ['santa', 'santa'], ['focus', 'focus']] as const) {
      const v = q.get(param)
      if (v !== null) { live[key] = Number(v); debugPins[key] = Number(v) }
    }
    if (q.get('text')) s.writeInSnow(q.get('text')!)
    Object.assign(window, { __xmas: { store: useApp, live } })
  }
}
/** Pha cần nhảy tới sau khi cảnh sẵn sàng (chỉ khi ?debug). */
export const debugPhase: { value: Phase | null } = { value: null }
/** Các giá trị live bị ghim khi ?debug; Director phải tôn trọng. */
export const debugPins: Partial<Record<'wake' | 'nameForm' | 'energy' | 'giftOpen' | 'santa' | 'focus', number>> = {}
