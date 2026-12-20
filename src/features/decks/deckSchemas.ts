import { z } from 'zod'
import { DECK_COLORS } from './deckColors'

export const DECK_TITLE_MAX = 120
export const DECK_SUBJECT_MAX = 40
export const CARD_TEXT_MAX = 1000
export const DECK_DESCRIPTION_MAX = 300

export const deckDetailsSchema = z.object({
  title: z.string().trim().min(1, 'ตั้งชื่อชุดการ์ดก่อน').max(DECK_TITLE_MAX, `ชื่อชุดยาวได้ไม่เกิน ${DECK_TITLE_MAX} ตัว`),
  subject: z.string().trim().max(DECK_SUBJECT_MAX, `ชื่อวิชายาวได้ไม่เกิน ${DECK_SUBJECT_MAX} ตัว`),
})

export const deckSettingsSchema = deckDetailsSchema.extend({
  description: z.string().trim().max(DECK_DESCRIPTION_MAX, `คำอธิบายยาวได้ไม่เกิน ${DECK_DESCRIPTION_MAX} ตัว`),
  color: z.enum(DECK_COLORS, 'เลือกสีปกจากรายการ'),
})

export type DeckSettings = z.infer<typeof deckSettingsSchema>

export const cardSchema = z.object({
  front: z.string().trim().min(1, 'ด้านหน้าการ์ดว่างอยู่').max(CARD_TEXT_MAX, 'ข้อความยาวเกิน 1,000 ตัว'),
  back: z.string().trim().min(1, 'ด้านหลังการ์ดว่างอยู่').max(CARD_TEXT_MAX, 'ข้อความยาวเกิน 1,000 ตัว'),
})

export const newDeckSchema = deckDetailsSchema.extend({
  cards: z.array(cardSchema).min(1, 'ต้องมีการ์ดอย่างน้อย 1 ใบ').max(500, 'สร้างได้ครั้งละไม่เกิน 500 ใบ'),
})

export type NewDeck = z.infer<typeof newDeckSchema>
export type CardInput = z.infer<typeof cardSchema>
