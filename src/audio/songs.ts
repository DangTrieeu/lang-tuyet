/**
 * Hai giai điệu thuộc phạm vi công cộng, soạn lại thành nốt cho hộp nhạc:
 * "Silent Night" (Franz Gruber, 1818) và "Jingle Bells" (James Lord Pierpont, 1857).
 * Mỗi ô là [tên nốt, độ dài tính theo đơn vị nhịp của bài]; "-" là nghỉ.
 */
export type Note = readonly [name: string, units: number]
export interface Song {
  id: 'silent' | 'jingle'
  /** số giây cho một đơn vị */
  unit: number
  bars: readonly (readonly Note[])[]
}

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "A#5" -> tần số Hz. */
export function freq(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) return 0
  const semis = NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12
  return 440 * Math.pow(2, (semis - 69) / 12)
}

const bar = (s: string): Note[] => s.split(' ').map((t) => {
  const [n, u] = t.split(':')
  return [n, Number(u)] as const
})

/** 6/8, mỗi ô 3 đơn vị (một đơn vị = nốt đen của nhịp 6/8). */
export const SILENT_NIGHT: Song = {
  id: 'silent',
  unit: 0.66,
  bars: [
    'G5:1.5 A5:.5 G5:1', 'E5:3',
    'G5:1.5 A5:.5 G5:1', 'E5:3',
    'D6:2 D6:1', 'B5:3',
    'C6:2 C6:1', 'G5:3',
    'A5:2 A5:1', 'C6:1.5 B5:.5 A5:1',
    'G5:1.5 A5:.5 G5:1', 'E5:3',
    'A5:2 A5:1', 'C6:1.5 B5:.5 A5:1',
    'G5:1.5 A5:.5 G5:1', 'E5:3',
    'D6:2 D6:1', 'F6:1.5 D6:.5 B5:1',
    'C6:3', 'E6:3',
    'C6:1 G5:1 E5:1', 'G5:1.5 F5:.5 D5:1',
    'C5:3',
  ].map(bar),
}

/** 4/4, mỗi ô 4 đơn vị. */
export const JINGLE_BELLS: Song = {
  id: 'jingle',
  unit: 0.3,
  bars: [
    // đoạn điệp khúc
    'E5:1 E5:1 E5:2', 'E5:1 E5:1 E5:2', 'E5:1 G5:1 C5:1.5 D5:.5', 'E5:4',
    'F5:1 F5:1 F5:1.5 F5:.5', 'F5:1 E5:1 E5:1 E5:.5 E5:.5', 'E5:1 D5:1 D5:1 E5:1', 'D5:2 G5:2',
    // lặp lại, kết bằng nốt chủ
    'E5:1 E5:1 E5:2', 'E5:1 E5:1 E5:2', 'E5:1 G5:1 C5:1.5 D5:.5', 'E5:4',
    'F5:1 F5:1 F5:1.5 F5:.5', 'F5:1 E5:1 E5:1 E5:.5 E5:.5', 'G5:1 G5:1 F5:1 D5:1', 'C5:4',
  ].map(bar),
}
