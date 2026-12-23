export type ThemeId = 'dem-xanh' | 'ruou-vang' | 'rung-thong'

export interface Theme {
  id: ThemeId
  label: string
  /** nền phòng / sương */
  night: string
  nightDeep: string
  /** tuyết: phần sáng và phần bóng */
  snow: string
  snowShade: string
  /** ánh đèn cửa sổ, dây đèn */
  glow: string
  moon: string
  /** điểm nhấn: ruy băng, mái nhà, nút chính */
  accent: string
  accentSoft: string
  pine: string
  wood: string
  /** màu bóng đèn trên cây */
  bulbs: string[]
}

export const THEMES: Record<ThemeId, Theme> = {
  'dem-xanh': {
    id: 'dem-xanh', label: 'Đêm xanh',
    night: '#13254d', nightDeep: '#070d20', snow: '#f1f6ff', snowShade: '#8ea9dc',
    glow: '#ffbf66', moon: '#a9c4ff', accent: '#d8433b', accentSoft: '#ffd9a8',
    pine: '#1f5a48', wood: '#6a3f28', bulbs: ['#ffcf6b', '#ff6a55', '#7fd6ff', '#fff1cf'],
  },
  'ruou-vang': {
    id: 'ruou-vang', label: 'Rượu vang',
    night: '#3a1730', nightDeep: '#160713', snow: '#fff4f1', snowShade: '#c79ab8',
    glow: '#ffb45c', moon: '#e3b8e6', accent: '#e0a03c', accentSoft: '#ffe3b8',
    pine: '#2c5a4a', wood: '#5a2f22', bulbs: ['#ffd27a', '#ff8fa3', '#ffe9c9', '#e86a5c'],
  },
  'rung-thong': {
    id: 'rung-thong', label: 'Rừng thông',
    night: '#12383a', nightDeep: '#061516', snow: '#f3fbf6', snowShade: '#86b8b1',
    glow: '#ffd07a', moon: '#a8e0d8', accent: '#e4573d', accentSoft: '#fff0c2',
    pine: '#17614a', wood: '#69452b', bulbs: ['#ffe08a', '#ff7d5c', '#a4f0d5', '#fff6dc'],
  },
}
export const THEME_IDS = Object.keys(THEMES) as ThemeId[]
