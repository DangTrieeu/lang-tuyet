import type { Card } from '../core/store'
export function readCardFromUrl(): Card | null { return null }
export function cardUrl(_card: Card): string { return location.origin }
