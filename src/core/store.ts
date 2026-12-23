import { create } from 'zustand'
import { THEMES, type ThemeId } from './palette'

/**
 * loading → ready (chờ chạm) → intro (camera bay vào) → explore ⇄ gift (đọc lời chúc) / create (soạn quà)
 */
export type Phase = 'loading' | 'ready' | 'intro' | 'explore' | 'gift' | 'create'
export type Quality = 'low' | 'medium' | 'high'
export type SecretId = 'snowman' | 'house' | 'tree'
export const SECRET_IDS: SecretId[] = ['snowman', 'house', 'tree']

export interface Card {
  to: string
  from: string
  message: string
  theme: ThemeId
}
export const CARD_LIMITS = { to: 24, from: 24, message: 200 } as const

/** Âm thanh một lần. Module bất kỳ gọi playSfx(); module audio lắng nghe `sfx`. */
export type Sfx = 'shake' | 'light' | 'chime' | 'pop' | 'gift' | 'sleigh' | 'click' | 'hop'

export interface AppState {
  phase: Phase
  quality: Quality
  /** true khi người dùng tự chọn mức; Director không được tự đổi nữa */
  qualityLocked: boolean
  reducedMotion: boolean
  muted: boolean
  /** thiệp nhận được từ link (null = khách vào trang gốc) */
  received: Card | null
  /** theme đang hiển thị (khi soạn quà thì xem trước theo bản nháp) */
  theme: ThemeId
  awakened: boolean
  secrets: SecretId[]
  giftOpened: boolean
  /** ông già Noel đã bay xong ít nhất một chuyến (mở khóa việc chạm mặt trăng để gọi lại) */
  santaSeen: boolean
  /** tăng mỗi lần người dùng gọi ông già Noel bay lại; Director/Story lắng nghe */
  santaCall: number
  /** chữ tuyết sẽ xếp; đổi chuỗi hoặc nonce để xếp lại */
  snowText: { text: string; nonce: number }
  sfx: { name: Sfx; nonce: number }
  /** trình duyệt vừa thu hồi ngữ cảnh WebGL (vd. iOS khi chạy nền): cảnh trống, cần tải lại */
  contextLost: boolean

  setPhase: (p: Phase) => void
  setQuality: (q: Quality, byUser?: boolean) => void
  setReducedMotion: (v: boolean) => void
  toggleMuted: () => void
  setTheme: (t: ThemeId) => void
  awaken: () => void
  findSecret: (id: SecretId) => void
  openGift: () => void
  callSanta: () => void
  writeInSnow: (text: string) => void
  playSfx: (name: Sfx) => void
  setContextLost: (v: boolean) => void
}

export const useApp = create<AppState>((set, get) => ({
  phase: 'loading',
  quality: 'medium',
  qualityLocked: false,
  reducedMotion: false,
  muted: false,
  received: null,
  theme: 'dem-xanh',
  awakened: false,
  secrets: [],
  giftOpened: false,
  santaSeen: false,
  santaCall: 0,
  snowText: { text: '', nonce: 0 },
  sfx: { name: 'click', nonce: 0 },
  contextLost: false,

  setPhase: (phase) => set({ phase }),
  setQuality: (quality, byUser = false) => {
    if (get().qualityLocked && !byUser) return
    set({ quality, qualityLocked: byUser || get().qualityLocked })
  },
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  toggleMuted: () => set((s) => ({ muted: !s.muted })),
  setTheme: (theme) => set({ theme }),
  awaken: () => {
    if (!get().awakened) set({ awakened: true })
  },
  findSecret: (id) => {
    if (!get().secrets.includes(id)) set((s) => ({ secrets: [...s.secrets, id] }))
  },
  openGift: () => {
    if (get().phase !== 'explore') return
    set({ phase: 'gift', giftOpened: true })
    get().playSfx('gift')
  },
  callSanta: () => {
    const s = get()
    if (s.phase === 'explore' && s.santaSeen) set({ santaCall: s.santaCall + 1 })
  },
  writeInSnow: (text) => set((s) => ({ snowText: { text, nonce: s.snowText.nonce + 1 } })),
  playSfx: (name) => set((s) => ({ sfx: { name, nonce: s.sfx.nonce + 1 } })),
  setContextLost: (contextLost) => set({ contextLost }),
}))

export const useTheme = () => THEMES[useApp((s) => s.theme)]
