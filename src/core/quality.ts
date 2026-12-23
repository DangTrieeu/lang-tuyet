import type { Quality } from './store'

export interface QualityPreset {
  dpr: [number, number]
  snowCount: number
  /** kính khúc xạ thật (transmission) — chỉ mức cao */
  glassTransmission: boolean
  shadows: boolean
  shadowMapSize: number
  bloom: boolean
  /** khử răng cưa trong pass hậu kỳ */
  multisampling: number
  /** hệ số chi tiết hình khối 0.5..1 */
  detail: number
}
export const QUALITY: Record<Quality, QualityPreset> = {
  low: { dpr: [1, 1.25], snowCount: 1200, glassTransmission: false, shadows: false, shadowMapSize: 512, bloom: false, multisampling: 0, detail: 0.5 },
  medium: { dpr: [1, 1.5], snowCount: 2500, glassTransmission: false, shadows: true, shadowMapSize: 1024, bloom: true, multisampling: 0, detail: 0.75 },
  high: { dpr: [1, 2], snowCount: 5000, glassTransmission: true, shadows: true, shadowMapSize: 2048, bloom: true, multisampling: 4, detail: 1 },
}

/** Đoán mức khởi đầu, thận trọng: thà nâng lên sau còn hơn giật ngay từ đầu. */
export function guessQuality(): Quality {
  const coarse = matchMedia('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency ?? 4
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4
  if (coarse) return cores <= 4 || mem <= 3 ? 'low' : 'medium'
  return cores >= 8 && mem >= 8 ? 'high' : 'medium'
}
