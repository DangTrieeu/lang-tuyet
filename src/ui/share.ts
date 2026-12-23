import { CARD_LIMITS, type Card } from '../core/store'
import { THEMES, type ThemeId } from '../core/palette'

const DEFAULT_THEME: ThemeId = 'dem-xanh'
const KEY = 'q'

/** Cắt theo số đơn vị UTF-16 nhưng không bao giờ cắt đôi một cặp surrogate (emoji). */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s
  const cut = s.slice(0, max)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

/** Bỏ ký tự điều khiển (giữ xuống dòng nếu cho phép), chuẩn hóa NFC để dấu tiếng Việt luôn dựng sẵn. */
function clean(s: string, multiline: boolean): string {
  let t = s.normalize('NFC').replace(/\r\n?/g, '\n')
  // eslint-disable-next-line no-control-regex
  t = t.replace(multiline ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ')
  if (multiline) return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return t.replace(/\s+/g, ' ').trim()
}

function isTheme(v: unknown): v is ThemeId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(THEMES, v)
}

/** Chuẩn hóa mọi thứ về đúng giới hạn; dùng cho cả dữ liệu đọc từ link lẫn bản nháp. */
export function sanitizeCard(raw: unknown): Card | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const str = (v: unknown, max: number, multiline = false) =>
    typeof v === 'string' ? clip(clean(v, multiline), max).trim() : ''
  const card: Card = {
    to: str(r.to, CARD_LIMITS.to),
    from: str(r.from, CARD_LIMITS.from),
    message: str(r.message, CARD_LIMITS.message, true),
    theme: isTheme(r.theme) ? r.theme : DEFAULT_THEME,
  }
  return card.to || card.from || card.message ? card : null
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64: string): string {
  const std = b64.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(std + '='.repeat((4 - (std.length % 4)) % 4))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

/** Đọc thiệp từ `#q=...`. Link hỏng hoặc không phải thiệp thì trả null, không bao giờ ném lỗi. */
export function readCardFromUrl(): Card | null {
  try {
    const hash = location.hash.replace(/^#/, '')
    if (!hash) return null
    const value = new URLSearchParams(hash).get(KEY)
    if (!value || value.length > 8000 || !/^[A-Za-z0-9_-]+$/.test(value)) return null
    return sanitizeCard(JSON.parse(fromBase64Url(value)))
  } catch {
    return null
  }
}

/** Link chia sẻ. Nội dung nằm sau dấu # nên không bao giờ gửi lên server. */
export function cardUrl(card: Card): string {
  const clean_ = sanitizeCard(card)
  const base = `${location.origin}${location.pathname}`
  if (!clean_) return base
  return `${base}#${KEY}=${toBase64Url(JSON.stringify(clean_))}`
}
