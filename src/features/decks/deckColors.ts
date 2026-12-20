export const DECK_COLORS = ['indigo', 'sun', 'mint', 'rose', 'sky', 'violet'] as const

export type DeckColor = (typeof DECK_COLORS)[number]

export const deckColorLabel: Record<DeckColor, string> = {
  indigo: 'คราม',
  sun: 'เหลือง',
  mint: 'เขียวมิ้นต์',
  rose: 'ชมพู',
  sky: 'ฟ้า',
  violet: 'ม่วง',
}

export function toDeckColor(value: unknown): DeckColor {
  return DECK_COLORS.includes(value as DeckColor) ? (value as DeckColor) : 'indigo'
}
